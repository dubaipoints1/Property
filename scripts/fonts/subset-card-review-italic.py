#!/usr/bin/env python3
"""Review-only Newsreader italic, proved from actual built display text."""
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
PACKAGE = "node_modules/@fontsource-variable/newsreader"
INPUT = f"{PACKAGE}/files/newsreader-latin-wght-italic.woff2"
SOURCE_SHA = "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509"
OUTPUT = "newsreader-latin-wght-italic-card-review.woff2"
MANIFEST = "card-review-italic.manifest.json"
WEIGHTS = [200, 300, 400, 450, 500, 600, 700, 800]
VOID = set("area base br col embed hr img input link meta param source track wbr".split())


class ReviewText(HTMLParser):
    """Match the existing display-italic selectors and semantic emphasis.

    Include every responsive rendering, but not inert template text or the
    duplicated verdict explicitly suppressed by the card-summary CSS.
    """

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.routes, self.texts = [], [], []
        self.articles = 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.routes.append(attrs.get("href"))
        if tag in VOID:
            return
        classes = set((attrs.get("class") or "").split())
        inherited = self.stack[-1][1] if self.stack else set()
        if tag == "article" and "dp-cr-body" in classes:
            self.articles += 1
        blocked = tag in {"script", "style", "template", "noscript"} or "hidden" in attrs or (
            self.stack and self.stack[-1][2]
        ) or ("dp-editor-verdict" in classes and "dp-card-verdict-in-summary" in inherited)
        wanted = tag in {"em", "i"} or (
            tag == "dd" and "is-unverified" in classes and
            bool(inherited & {"dp-at-a-glance", "dp-eligibility-primary", "dp-cr-facts", "mini-stats"})
        ) or (
            {"v", "is-unverified"}.issubset(classes) and "dp-spec-row" in inherited
        ) or (
            "body" in classes and ("dp-editor-verdict" in inherited or
                                   ("dp-welcome-callout" in inherited and "is-headline" in classes))
        ) or (
            "deck" in classes and "dp-cr-body" in inherited
        ) or (
            "tagline" in classes and "dp-spec-card" in inherited
        ) or (
            tag == "blockquote" and "dp-pullquote" in inherited
        )
        self.stack.append((tag, inherited | classes, blocked, [] if not blocked and wanted else None))

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                for _, _, _, series in self.stack[index:]:
                    if series is not None:
                        text = " ".join("".join(series).split())
                        if text:
                            self.texts.append(text)
                self.stack = self.stack[:index]
                break

    def handle_data(self, data):
        if self.stack and not self.stack[-1][2]:
            for _, _, _, series in self.stack:
                if series is not None:
                    series.append(data)


def collect(dist):
    corpus = {}
    for index in sorted((dist / "cards").glob("*/index.html")):
        parser = ReviewText()
        parser.feed(index.read_text())
        if parser.articles == 0:  # non-review pages are not part of the proof
            continue
        slug = index.parent.name
        route = f"/cards/{slug}/"
        if (parser.articles != 1 or not re.fullmatch(r"[a-z0-9-]+", slug) or
                parser.routes != [f"https://dubaipoints.ae{route}"]):
            raise ValueError(f"Unexpected card review identity: {route}")
        corpus[slug] = sorted(set(parser.texts))
    if not corpus or not any(corpus.values()):
        raise ValueError("The complete built review corpus is required")
    return corpus


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--dist", type=pathlib.Path, default=ROOT / "dist")
    ap.add_argument("--hb-shape", required=True)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    hb = subprocess.run([args.hb_shape, "--version"], check=True, capture_output=True, text=True).stdout.splitlines()[0]
    if fontTools.version != "4.68.0" or brotli.__version__ != "1.2.1" or "14.2.1" not in hb:
        raise ValueError("Reviewed font toolchain required")
    assets = ROOT / "src/assets/fonts"
    source = ROOT / INPUT
    package = json.loads((ROOT / PACKAGE / "package.json").read_bytes())
    licence = (ROOT / PACKAGE / "LICENSE").read_bytes()
    if (package["version"] != "5.3.0" or package["license"] != "OFL-1.1" or PROOF.sha(source.read_bytes()) != SOURCE_SHA or
            licence != (assets / "newsreader-OFL.txt").read_bytes()):
        raise ValueError("The approved italic source or original OFL notice changed")
    corpus = collect(args.dist)
    proof_texts = sorted({text for rows in corpus.values() for text in rows} | {"000", "Pending", "Not yet verified", "Invitation only"})
    source_cmap = TTFont(source).getBestCmap()
    observed_points = {ord(ch) for text in proof_texts for ch in text}
    supported = sorted(observed_points & set(source_cmap))
    with tempfile.TemporaryDirectory(prefix="dp-review-italic-") as scratch:
        folder = pathlib.Path(scratch)
        unicodes = folder / "unicodes.txt"
        unicodes.write_text(",".join(f"{cp:X}" for cp in PROOF.canonical_closure(supported, source_cmap)) + "\n")
        target = folder / OUTPUT
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(source),
                        f"--unicodes-file={unicodes}", f"--output-file={target}", *PROOF.FLAGS],
                       check=True, capture_output=True, text=True)
        before, after, invariants = PROOF.inspect_tables(source, target, supported, WEIGHTS)
        shaping = PROOF.prove_shaping(args.hb_shape, before, after, folder, proof_texts, proof_texts, WEIGHTS)
        shaping["limits"] = "Observed card-review display-italic and semantic emphasis text; recorded glyphs, weights and features only."
        binary = target.read_bytes()
    if len(binary) >= 20_000:
        raise ValueError("Card-review italic compact font exceeds its asset budget")
    manifest = dict(version=1, family="Newsreader Variable", style="italic", file=OUTPUT, bytes=len(binary),
                    sha256=PROOF.sha(binary), source=INPUT, sourceSha256=SOURCE_SHA,
                    licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=PROOF.sha(licence)),
                    tools=dict(fontTools=fontTools.version, brotli=brotli.__version__, harfBuzz=hb),
                    reviewCount=len(corpus), reviews=corpus, proofTexts=proof_texts,
                    widthMetricCodepoint=0x0030, fallbackCodepoints=sorted(observed_points - set(source_cmap)),
                    invariants=invariants, shaping=shaping)
    for filename, data in [(OUTPUT, binary), (MANIFEST, PROOF.serialise(manifest))]:
        file = assets / filename
        if args.check:
            if file.read_bytes() != data:
                raise ValueError(f"Regeneration mismatch: {filename}")
        elif not file.is_file() or file.read_bytes() != data:
            file.write_bytes(data)
    print(json.dumps(dict(reviews=len(corpus), proofTexts=len(proof_texts), bytes=len(binary), sha256=manifest["sha256"],
                          compared=shaping["stringsCompared"], equal=shaping["allEqual"],
                          unicodeRange=invariants["unicodeRange"], fallback=manifest["fallbackCodepoints"])))


if __name__ == "__main__":
    main()
