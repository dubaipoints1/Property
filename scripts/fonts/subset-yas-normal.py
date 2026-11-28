#!/usr/bin/env python3
"""Proof for exact, measured Deal upright display font delivery."""
import argparse
import importlib.util
import json
import pathlib
import re
import subprocess
import sys
import tempfile
from html.parser import HTMLParser

import brotli
import fontTools
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("font_proof", pathlib.Path(__file__).with_name("subset-variable-fonts.py"))
PROOF = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PROOF)
POLICIES = {
    "yas": ("/deals/enbd-yas-island-parks-30pct/", "newsreader-latin-wght-normal-yas-deal.woff2", "yas-deal-normal.manifest.json"),
    "mann": ("/deals/dib-mann-marzi-15pct/", "newsreader-latin-wght-normal-mann-deal.woff2", "mann-deal-normal.manifest.json"),
}
PACKAGE = ROOT / "node_modules/@fontsource-variable/newsreader"
SOURCE = PACKAGE / "files/newsreader-latin-wght-normal.woff2"
WEIGHTS = [200, 300, 400, 450, 500, 600, 700, 800]
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
TAGS = set("h1 h2 h3 h4 h5 h6 blockquote".split())


class DisplayText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.routes, self.stack, self.display = [], [], []

    def handle_starttag(self, tag, pairs):
        attrs = dict(pairs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.routes.append(attrs.get("href"))
        if tag in VOID:
            return
        own = set((attrs.get("class") or "").split())
        classes = own | (self.stack[-1][1] if self.stack else set())
        blocked = tag in {"script", "style", "template", "noscript"} or "hidden" in attrs or bool(self.stack and self.stack[-1][2])
        wanted = tag in TAGS or "dp-footer-wordmark" in own or tag == "a" and "intel-trending" in classes or (
            "n" in own and "dp-guide-cards" in classes
        )
        self.stack.append((tag, classes, blocked, [] if wanted and not blocked else None))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] != tag:
                continue
            for _, _, _, parts in self.stack[i:]:
                if parts is not None:
                    text = re.sub(r"[\t\r\n\f]+", " ", "".join(parts)).strip(" ")
                    if text:
                        self.display.append(text)
            self.stack = self.stack[:i]
            break

    def handle_data(self, data):
        if self.stack and not self.stack[-1][2]:
            for _, _, _, parts in self.stack:
                if parts is not None:
                    parts.append(data)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--dist", type=pathlib.Path, default=ROOT / "dist")
    ap.add_argument("--hb-shape", required=True)
    ap.add_argument("--deal", choices=POLICIES, default="yas")
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    route, filename, manifest_name = POLICIES[args.deal]
    hb = subprocess.run([args.hb_shape, "--version"], check=True, capture_output=True, text=True).stdout.splitlines()[0]
    if (fontTools.version, brotli.__version__, hb) != ("4.68.0", "1.2.1", "hb-shape (HarfBuzz) 14.2.1"):
        raise ValueError("Reviewed font toolchain required")
    assets = ROOT / "src/assets/fonts"
    shared = json.loads((assets / "font-subsets.manifest.json").read_bytes())
    owner = next(f for f in shared["faces"] if f["family"] == "Newsreader Variable" and f["style"] == "normal")
    sha = PROOF.sha(SOURCE.read_bytes())
    licence = (PACKAGE / "LICENSE").read_bytes()
    package = json.loads((PACKAGE / "package.json").read_bytes())
    if (package["version"], package["license"], sha) != ("5.3.0", "OFL-1.1", owner["sourceSha256"]) or licence != (assets / "newsreader-OFL.txt").read_bytes():
        raise ValueError("Approved source or licence changed")
    html = (args.dist / route.strip("/") / "index.html").read_bytes()
    parser = DisplayText()
    parser.feed(html.decode("utf8"))
    display = sorted(set(parser.display))
    if parser.routes != [f"https://dubaipoints.ae{route}"] or len(display) < 4 or "DubaiPoints" not in display:
        raise ValueError("Expected Deal canonical and complete normal display corpus")
    texts = sorted(set(display + ["000", "0123456789", "—"]))
    observed = {ord(ch) for text in texts for ch in text}
    cmap = TTFont(SOURCE).getBestCmap()
    supported = sorted(observed & set(cmap))
    with tempfile.TemporaryDirectory(prefix="dp-deal-normal-") as scratch:
        folder = pathlib.Path(scratch)
        recipe = folder / "unicodes.txt"
        recipe.write_text(",".join(f"{cp:X}" for cp in PROOF.canonical_closure(supported, cmap)) + "\n")
        output = folder / filename
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(SOURCE), f"--unicodes-file={recipe}",
                        f"--output-file={output}", *PROOF.FLAGS], check=True, capture_output=True, text=True)
        before, after, invariants = PROOF.inspect_tables(SOURCE, output, supported, WEIGHTS)
        shaping = PROOF.prove_shaping(args.hb_shape, before, after, folder, texts, texts, WEIGHTS)
        shape_label = {"yas": "Yas", "mann": "Mann Marzi"}[args.deal]
        shaping["limits"] = f"Actual {shape_label} Deal normal display strings and metric fixtures; shared/original fonts remain for unobserved glyphs."
        binary = output.read_bytes()
    if len(binary) >= 32_000:
        raise ValueError("Exact Deal font would not offer the required saving")
    manifest = dict(version=1, route=route, file=filename, bytes=len(binary), sha256=PROOF.sha(binary),
                    family="Newsreader Variable", style="normal", sourceSha256=sha, htmlSha256=PROOF.sha(html),
                    licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=PROOF.sha(licence)),
                    tools=dict(fontTools=fontTools.version, brotli=brotli.__version__, harfBuzz=hb),
                    displayTexts=display, proofTexts=texts, widthMetricCodepoint=0x0030,
                    fallbackCodepoints=sorted(observed - set(cmap)), invariants=invariants, shaping=shaping)
    for file, data in [(assets / filename, binary), (assets / manifest_name, PROOF.serialise(manifest))]:
        if args.check:
            if file.read_bytes() != data:
                raise ValueError(f"Regeneration mismatch: {file.name}")
        elif not file.exists() or file.read_bytes() != data:
            file.write_bytes(data)
    print(json.dumps(dict(strings=display, bytes=len(binary), sha256=manifest["sha256"], unicodeRange=invariants["unicodeRange"],
                          compared=shaping["stringsCompared"], equal=shaping["allEqual"])))


if __name__ == "__main__":
    main()
