#!/usr/bin/env python3
"""Prove compact Newsreader delivery for the five existing salary bands."""
import argparse
from html.parser import HTMLParser
import importlib.util
import json
import pathlib
import re
import subprocess
import sys
import tempfile

import brotli
import fontTools
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("font_proof", pathlib.Path(__file__).with_name("subset-variable-fonts.py"))
PROOF = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PROOF)
PACKAGE = "node_modules/@fontsource-variable/newsreader"
SOURCE_SHA = {
    "italic": "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509",
    "normal": "62981321d9a3cc7a61a73792729043703fd6112da86e8ec848bb57f088578757",
}
WEIGHTS = [200, 300, 400, 450, 500, 600, 700, 800]
ITALIC = "newsreader-latin-wght-italic-salary-bands.woff2"
NORMAL = "newsreader-latin-wght-normal-salary-calculator.woff2"
VOID = set("area base br col embed hr img input link meta param source track wbr".split())


def prose(value):
    return " ".join(value.split())


class BandText(HTMLParser):
    """Collect fixed intro/H1 italics and initial display-face text, not arbitrary UI."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.canonicals, self.labels, self.decks, self.normal = [], [], [], [], []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.canonicals.append(attrs.get("href"))
        if tag in VOID:
            return
        classes = set((attrs.get("class") or "").split())
        inherited = self.stack[-1] if self.stack else ("", False, None)
        parent, excluded, role = inherited
        if tag == "em" and parent == "h1":
            role = "label"
        elif tag == "p" and "deck" in classes:
            role = "deck"
        elif tag in {"h1", "h2", "h3", "h4"} or classes & {"dpst-value", "title"}:
            role = "normal"
        if classes & {"cur", "sr-only"}:
            role = None
        self.stack.append((tag, excluded or tag in {"script", "style", "noscript", "template"}, role))

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                self.stack = self.stack[:index]
                break

    def handle_data(self, data):
        if not self.stack or self.stack[-1][1]:
            return
        text = prose(data)
        if text:
            role = self.stack[-1][2]
            rows = {"label": self.labels, "deck": self.decks, "normal": self.normal}.get(role)
            if rows is not None:
                rows.append(text)


def band_sources(dist):
    source = (ROOT / "src/lib/salaryTransferTrackerBands.ts").read_text()
    table = re.findall(r"^export const TRACKER_SALARY_BANDS = \[([\s\S]*?)^\] as const", source, re.M)
    if len(table) != 1:
        raise ValueError("Expected one canonical band list")
    rows = [re.fullmatch(r'\s*\{ slug: "(aed-[0-9a-z-]+)", label: "([^"\\]+)", shortLabel: .+\},\s*', line)
            for line in table[0].splitlines() if line.strip()]
    if len(rows) != 5 or not all(rows) or len({row[1] for row in rows}) != 5:
        raise ValueError("Canonical five-band source drift")
    layout = (ROOT / "src/layouts/SalaryTransferTrackerLayout.astro").read_text()
    decks = re.findall(r'<p class="deck">\s*([^<>]+?)\s*</p>', layout)
    if len(decks) != 1:
        raise ValueError("Expected one plain-text salary-band intro")
    deck, routes, normal = prose(decks[0]), {}, set()
    for row in rows:
        slug, label = row.groups()
        route = f"/salary-transfer/{slug}/"
        page = BandText()
        page.feed((dist / "salary-transfer" / slug / "index.html").read_text())
        if page.canonicals != [f"https://dubaipoints.ae{route}"] or page.labels != [label] or page.decks != [deck]:
            raise ValueError(f"Canonical, label, or intro mismatch: {route}")
        if not {"Salary transfer offers:", "Browse by salary band"} <= set(page.normal):
            raise ValueError(f"Expected rendered display-face text is missing: {route}")
        routes[route] = label
        normal.update(page.normal)
    return deck, routes, sorted(normal)


def font_source(style):
    leaf = f"{PACKAGE}/files/newsreader-latin-wght-{style}.woff2"
    source = ROOT / leaf
    if PROOF.sha(source.read_bytes()) != SOURCE_SHA[style]:
        raise ValueError("Approved Newsreader binary drift")
    return leaf, source


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=pathlib.Path, default=ROOT / "dist")
    parser.add_argument("--hb-shape", required=True)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    hb = subprocess.run([args.hb_shape, "--version"], check=True, capture_output=True, text=True).stdout.splitlines()[0]
    if fontTools.version != "4.68.0" or brotli.__version__ != "1.2.1" or "14.2.1" not in hb:
        raise ValueError("Reviewed font toolchain required")
    assets = ROOT / "src/assets/fonts"
    package = json.loads((ROOT / PACKAGE / "package.json").read_bytes())
    licence = (ROOT / PACKAGE / "LICENSE").read_bytes()
    if package["version"] != "5.3.0" or package["license"] != "OFL-1.1" or licence != (assets / "newsreader-OFL.txt").read_bytes():
        raise ValueError("Approved font package or original OFL notice drift")
    deck, routes, normal_texts = band_sources(args.dist)
    italic_texts = [deck, *routes.values(), "000"]
    italic_points = sorted({ord(ch) for text in italic_texts for ch in text})
    normal_texts = sorted(set([*normal_texts, "0", "AED 1,234.50", "October–March", "Reference — conditions"]))
    normal_points = sorted({ord(ch) for text in normal_texts for ch in text})
    italic_leaf, italic_source = font_source("italic")
    normal_leaf, normal_source = font_source("normal")
    italic_cmap = TTFont(italic_source).getBestCmap()
    if not set(italic_points) <= set(italic_cmap):
        raise ValueError("Salary-band italic text requires a glyph outside the source cmap")

    normal = assets / NORMAL
    normal_manifest = json.loads((assets / "salary-calculator-normal.manifest.json").read_bytes())
    normal_cmap = set(TTFont(normal).getBestCmap())
    if normal_manifest["file"] != NORMAL or normal_manifest["sha256"] != PROOF.sha(normal.read_bytes()) or \
       normal_manifest["sourceSha256"] != SOURCE_SHA["normal"] or not set(normal_points) <= normal_cmap:
        raise ValueError("Default band display text or pinned compact normal changed; recheck repertoire")

    def manifest(style, filename, source, alias, binary, texts, invariants, shaping):
        for case in shaping["cases"]:
            case["corpus"] = "salary-band-italic-heading-deck-and-width" if style == "italic" else "salary-band-default-display-headings-and-figures"
        shaping["limits"] = "Current built band headings/figures or pinned italic intro/labels, recorded glyphs, weights and features only."
        return dict(version=1, routes=routes, family="Newsreader Variable", style=style, cssAlias=alias,
                    source=source, sourceSha256=SOURCE_SHA[style], file=filename, bytes=len(binary),
                    sha256=PROOF.sha(binary), proofTexts=texts, widthMetricCodepoint=0x0030,
                    licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=PROOF.sha(licence)),
                    tools=dict(fontTools=fontTools.version, brotli=brotli.__version__, harfBuzz=hb),
                    invariants=invariants, shaping=shaping)

    with tempfile.TemporaryDirectory(prefix="dp-salary-bands-font-") as scratch:
        scratch = pathlib.Path(scratch)
        italic_dir, normal_dir = scratch / "italic", scratch / "normal"
        italic_dir.mkdir()
        normal_dir.mkdir()
        unicodes = italic_dir / "unicodes.txt"
        unicodes.write_text(",".join(f"{cp:X}" for cp in PROOF.canonical_closure(italic_points, italic_cmap)) + "\n")
        subset = italic_dir / ITALIC
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(italic_source),
                        f"--unicodes-file={unicodes}", f"--output-file={subset}", *PROOF.FLAGS],
                       check=True, capture_output=True, text=True)
        before, after, invariants = PROOF.inspect_tables(italic_source, subset, italic_points, WEIGHTS)
        italic_shape = PROOF.prove_shaping(args.hb_shape, before, after, italic_dir, italic_texts, italic_texts, WEIGHTS)
        italic = subset.read_bytes()
        i = manifest("italic", ITALIC, italic_leaf, "Newsreader Salary Band", italic, italic_texts, invariants, italic_shape)
        i["deck"] = deck
        before, after, invariants = PROOF.inspect_tables(normal_source, normal, normal_points, WEIGHTS)
        normal_shape = PROOF.prove_shaping(args.hb_shape, before, after, normal_dir, normal_texts, normal_texts, WEIGHTS)
        n = manifest("normal", NORMAL, normal_leaf, "Newsreader Variable", normal.read_bytes(), normal_texts, invariants, normal_shape)
        n["reusesCalculatorNormal"] = True
    artifacts = [(ITALIC, italic), ("salary-bands-italic.manifest.json", PROOF.serialise(i)),
                 ("salary-bands-normal-proof.manifest.json", PROOF.serialise(n))]
    for name, data in artifacts:
        if args.check:
            if (assets / name).read_bytes() != data:
                raise ValueError(f"Regeneration mismatch: {name}")
        else:
            (assets / name).write_bytes(data)
    print(json.dumps([{key: value for key, value in item.items() if key in {"style", "file", "bytes", "sha256"}} |
                      dict(unicodeRange=item["invariants"]["unicodeRange"], compared=item["shaping"]["stringsCompared"],
                           allEqual=item["shaping"]["allEqual"]) for item in (i, n)]))


if __name__ == "__main__":
    main()
