#!/usr/bin/env python3
"""Keep the original Newsreader italic on the seven measured comparison guides."""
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
SOURCE = f"{PACKAGE}/files/newsreader-latin-wght-italic.woff2"
SOURCE_SHA = "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509"
OUTPUT = "newsreader-latin-wght-italic-guide-comparisons.woff2"
WEIGHTS = [200, 300, 400, 450, 500, 600, 700, 800]
INERT = {"script", "style", "template", "noscript"}
VOID = set("area base br col embed hr img input link meta param source track wbr".split())


class GuideText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.canonicals, self.text, self.deck = [], [], [], []
        self.shells, self.tables = 0, 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.canonicals.append(attrs.get("href"))
        if tag in VOID:
            return
        cls = set((attrs.get("class") or "").split())
        if tag == "article" and "dp-reading-shell" in cls:
            self.shells += 1
        if tag == "table" and "dp-card-comparison" in cls:
            self.tables += 1
        blocked = tag in INERT or bool(self.stack and self.stack[-1][1])
        deck = tag == "p" and "deck" in cls
        target = [] if not blocked and (deck or tag in {"em", "i", "blockquote", "figcaption"}) else None
        self.stack.append((tag, blocked, deck, target))

    def handle_endtag(self, tag):
        for index in range(len(self.stack) - 1, -1, -1):
            if self.stack[index][0] == tag:
                for _, _, deck, target in self.stack[index:]:
                    value = " ".join("".join(target or []).split())
                    if value:
                        (self.deck if deck else self.text).append(value)
                self.stack = self.stack[:index]
                break

    def handle_data(self, data):
        if self.stack and not self.stack[-1][1]:
            for _, _, _, target in self.stack:
                if target is not None:
                    target.append(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=pathlib.Path, default=ROOT / "dist")
    parser.add_argument("--hb-shape", required=True)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    hb = subprocess.run([args.hb_shape, "--version"], check=True, capture_output=True, text=True).stdout.splitlines()[0]
    if fontTools.version != "4.68.0" or brotli.__version__ != "1.2.1" or "14.2.1" not in hb:
        raise ValueError("Use the reviewed same-source font toolchain")
    assets = ROOT / "src/assets/fonts"
    licence = (ROOT / PACKAGE / "LICENSE").read_bytes()
    pkg = json.loads((ROOT / PACKAGE / "package.json").read_bytes())
    source = ROOT / SOURCE
    if (pkg["version"] != "5.3.0" or pkg["license"] != "OFL-1.1"
            or licence != (assets / "newsreader-OFL.txt").read_bytes()
            or PROOF.sha(source.read_bytes()) != SOURCE_SHA):
        raise ValueError("Fontsource version, binary, or OFL notice has drifted")
    scope = (ROOT / "src/lib/guideComparisonArtwork.mjs").read_text()
    routes = re.findall(r'^\s*"(/guides/[a-z0-9-]+/)",$', scope, re.M)
    if len(routes) != 7 or len(set(routes)) != 7:
        raise ValueError("Expected exactly seven measured guide routes")
    corpus = {}
    for route in routes:
        doc = GuideText()
        doc.feed((args.dist / route.strip("/") / "index.html").read_text())
        if doc.canonicals != ["https://dubaipoints.ae" + route] or len(doc.deck) != 1 or doc.shells != 1 or doc.tables != 2:
            raise ValueError(f"Canonical/guide/table identity drift: {route}")
        corpus[route] = {"deck": doc.deck[0], "emphasis": sorted(set(doc.text))}
    texts = sorted({"000", *(value for row in corpus.values() for value in [row["deck"], *row["emphasis"]])})
    points = {ord(c) for text in texts for c in text}
    source_cmap = TTFont(source).getBestCmap()
    selected = sorted(points & set(source_cmap))
    with tempfile.TemporaryDirectory(prefix="dp-guide-comparison-font-") as directory:
        d = pathlib.Path(directory)
        chars = d / "unicodes.txt"
        chars.write_text(",".join(f"{cp:X}" for cp in PROOF.canonical_closure(selected, source_cmap)) + "\n")
        subset = d / OUTPUT
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(source),
                        f"--unicodes-file={chars}", f"--output-file={subset}", *PROOF.FLAGS],
                       check=True, capture_output=True, text=True)
        before, after, invariants = PROOF.inspect_tables(source, subset, selected, WEIGHTS)
        shaping = PROOF.prove_shaping(args.hb_shape, before, after, d, texts, texts, WEIGHTS)
        binary = subset.read_bytes()
    if len(binary) >= 25_000:
        raise ValueError("Exact italic exceeded its 25,000-byte delivery budget")
    manifest = dict(version=1, family="Newsreader Variable", style="italic", file=OUTPUT, source=SOURCE,
                    sourceSha256=SOURCE_SHA, bytes=len(binary), sha256=PROOF.sha(binary), guides=corpus,
                    widthMetricCodepoint=0x30, fallbackCodepoints=sorted(points - set(source_cmap)),
                    licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=PROOF.sha(licence)),
                    tools=dict(fontTools=fontTools.version, brotli=brotli.__version__, harfBuzz=hb),
                    invariants=invariants, shaping=shaping)
    for name, data in [(OUTPUT, binary), ("guide-comparison-italic.manifest.json", PROOF.serialise(manifest))]:
        out = assets / name
        if args.check:
            if out.read_bytes() != data:
                raise ValueError(f"Cannot reproduce {name}")
        else:
            out.write_bytes(data)
    print(json.dumps(dict(bytes=len(binary), sha256=manifest["sha256"], guides=len(corpus), strings=len(texts),
                          shapingRuns=shaping["stringsCompared"], unchanged=shaping["allEqual"])))


if __name__ == "__main__":
    main()
