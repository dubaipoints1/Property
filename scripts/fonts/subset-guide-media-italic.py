#!/usr/bin/env python3
"""Verify the existing variable italic for the 14 measured guide media leaves."""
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
PACKAGE = ROOT / "node_modules/@fontsource-variable/newsreader"
SOURCE = PACKAGE / "files/newsreader-latin-wght-italic.woff2"
SOURCE_SHA = "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509"
FILE = "newsreader-latin-wght-italic-guide-media.woff2"
MANIFEST = "guide-media-italic.manifest.json"
WEIGHTS = [200, 300, 400, 450, 500, 600, 700, 800]
VOID = set("area base br col embed hr img input link meta param source track wbr".split())


class Rendered(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.canonicals, self.decks, self.extra = [], [], [], []
        self.shells = 0

    def handle_starttag(self, tag, pairs):
        attrs = dict(pairs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.canonicals.append(attrs.get("href"))
        if tag in VOID:
            return
        own = set((attrs.get("class") or "").split())
        parents = self.stack[-1][1] if self.stack else set()
        blocked = tag in {"script", "style", "template", "noscript"} or "hidden" in attrs or bool(self.stack and self.stack[-1][2])
        if tag == "article" and "dp-reading-shell" in own:
            self.shells += 1
        deck = tag == "p" and "deck" in own and "dp-reading-head" in parents
        wanted = deck or (tag in {"em", "i", "blockquote", "figcaption"} and "dp-reading-shell" in parents)
        self.stack.append((tag, own | parents, blocked, deck, [] if wanted and not blocked else None))

    def handle_endtag(self, tag):
        for i in range(len(self.stack)-1,-1,-1):
            if self.stack[i][0] != tag:
                continue
            for _, _, _, deck, parts in self.stack[i:]:
                if parts is not None:
                    value = re.sub(r"[ \r\n\t\f]+", " ", "".join(parts)).strip(" ")
                    if value:
                        (self.decks if deck else self.extra).append(value)
            self.stack = self.stack[:i]
            break

    def handle_data(self, part):
        if self.stack and not self.stack[-1][2]:
            for _, _, _, _, parts in self.stack:
                if parts is not None:
                    parts.append(part)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--dist", type=pathlib.Path, default=ROOT / "dist")
    ap.add_argument("--hb-shape", required=True)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    hb = subprocess.run([args.hb_shape, "--version"], check=True, capture_output=True, text=True).stdout.splitlines()[0]
    if (fontTools.version, brotli.__version__, hb) != ("4.68.0", "1.2.1", "hb-shape (HarfBuzz) 14.2.1"):
        raise ValueError("Reviewed shaping toolchain required")
    assets = ROOT / "src/assets/fonts"
    licence = (PACKAGE / "LICENSE").read_bytes()
    pkg = json.loads((PACKAGE / "package.json").read_bytes())
    if (pkg["version"], pkg["license"], PROOF.sha(SOURCE.read_bytes())) != ("5.3.0", "OFL-1.1", SOURCE_SHA) or licence != (assets / "newsreader-OFL.txt").read_bytes():
        raise ValueError("Reviewed Newsreader source or OFL notice drift")
    routes = json.loads((ROOT / "scripts/build/guide-viewport-media-routes.json").read_bytes())["routes"]
    routes = {route: spec for route, spec in routes.items()
              if spec.get("comparisonCohort") is not True and spec.get("typographyUnchanged") is not True}
    if len(routes) != 14 or not all(re.fullmatch(r"/guides/[a-z0-9-]+/", r) for r in routes):
        raise ValueError("Reviewed fourteen-route media scope drift")
    guides = {}
    for route in routes:
        doc = Rendered()
        doc.feed((args.dist / route.strip("/") / "index.html").read_text())
        if doc.canonicals != [f"https://dubaipoints.ae{route}"] or doc.shells != 1 or len(doc.decks) != 1:
            raise ValueError(f"Expected guide identity missing: {route}")
        guides[route] = dict(deck=doc.decks[0], emphasis=sorted(set(doc.extra)))
    texts = sorted({"000", *(value for row in guides.values() for value in (row["deck"], *row["emphasis"]))})
    points = {ord(char) for text in texts for char in text}
    cmap = TTFont(SOURCE).getBestCmap()
    selected = sorted(points & set(cmap))
    with tempfile.TemporaryDirectory(prefix="dp-guide-media-font-") as temp:
        folder = pathlib.Path(temp)
        recipe = folder / "unicodes.txt"
        recipe.write_text(",".join(f"{cp:X}" for cp in PROOF.canonical_closure(selected, cmap)) + "\n")
        asset = folder / FILE
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(SOURCE), f"--unicodes-file={recipe}",
                        f"--output-file={asset}", *PROOF.FLAGS], check=True, capture_output=True, text=True)
        before, after, invariants = PROOF.inspect_tables(SOURCE, asset, selected, WEIGHTS)
        shaping = PROOF.prove_shaping(args.hb_shape, before, after, folder, texts, texts, WEIGHTS)
        shaping["limits"] = "Observed guide intros/emphasis and width fixture; not a promise about unobserved fonts or glyphs."
        binary = asset.read_bytes()
    if len(binary) >= 32_000:
        raise ValueError("Guide media italic delivery savings too small")
    manifest = dict(version=1, family="Newsreader Variable", style="italic", file=FILE, bytes=len(binary),
                    sha256=PROOF.sha(binary), sourceSha256=SOURCE_SHA, guides=guides, widthMetricCodepoint=0x30,
                    proofTexts=texts, fallbackCodepoints=sorted(points - set(cmap)),
                    licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=PROOF.sha(licence)),
                    tools=dict(fontTools=fontTools.version, brotli=brotli.__version__, harfBuzz=hb),
                    shaping=shaping, invariants=invariants)
    for name, data in [(FILE, binary), (MANIFEST, PROOF.serialise(manifest))]:
        out = assets / name
        if args.check:
            if out.read_bytes() != data:
                raise ValueError(f"Guide media font regeneration mismatch: {name}")
        elif not out.exists() or data != out.read_bytes():
            out.write_bytes(data)
    print(json.dumps(dict(bytes=len(binary), sha256=manifest["sha256"], routes=len(guides),
                          strings=len(texts), shapingRuns=shaping["stringsCompared"], passed=shaping["allEqual"],
                          fallback=manifest["fallbackCodepoints"])))


if __name__ == "__main__":
    main()
