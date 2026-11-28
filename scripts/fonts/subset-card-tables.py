#!/usr/bin/env python3
"""Offline, same-source variable italic subset for the three table introductions."""
import argparse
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
PACKAGE = ROOT / "node_modules/@fontsource-variable/newsreader"
SOURCE = PACKAGE / "files/newsreader-latin-wght-italic.woff2"
SOURCE_SHA = "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509"
OUTPUT = "newsreader-latin-wght-italic-card-tables.woff2"
WEIGHTS = [200, 300, 400, 450, 500, 600, 700, 800]
TABLES = ("cashback", "islamic", "miles")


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
    licence = (PACKAGE / "LICENSE").read_bytes()
    package = json.loads((PACKAGE / "package.json").read_bytes())
    if package["version"] != "5.3.0" or package["license"] != "OFL-1.1" or licence != (assets / "newsreader-OFL.txt").read_bytes():
        raise ValueError("Approved font package or original OFL notice drift")
    if PROOF.sha(SOURCE.read_bytes()) != SOURCE_SHA:
        raise ValueError("Approved source font bytes changed")
    decks = {}
    for slug in TABLES:
        route = f"/cards/{slug}/"
        code = (ROOT / f"src/pages/cards/{slug}.astro").read_text()
        matched = re.findall(r'^  description="([^"<>&]+)"$', code, re.M)
        html = (args.dist / f"cards/{slug}/index.html").read_text()
        actual = re.findall(r'<p class="deck"[^>]*>([^<]*)</p>', html)
        if len(matched) != 1 or [x.strip() for x in actual] != matched or html.count(f'<link rel="canonical" href="https://dubaipoints.ae{route}">') != 1:
            raise ValueError(f"Unreviewed comparison deck or route: {route}")
        decks[route] = matched[0]
    texts = [*decks.values(), "000"]
    pts = sorted({ord(c) for s in texts for c in s})
    cmap = TTFont(SOURCE).getBestCmap()
    if not set(pts) <= set(cmap):
        raise ValueError("Comparison deck has a glyph outside the source cmap")
    with tempfile.TemporaryDirectory(prefix="dp-card-tables-font-") as scratch:
        scratch = pathlib.Path(scratch)
        unicodes = scratch / "unicodes.txt"
        unicodes.write_text(",".join(f"{cp:X}" for cp in PROOF.canonical_closure(pts, cmap)) + "\n")
        output = scratch / OUTPUT
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(SOURCE), f"--unicodes-file={unicodes}",
                        f"--output-file={output}", *PROOF.FLAGS], check=True, capture_output=True)
        source, subset, invariants = PROOF.inspect_tables(SOURCE, output, pts, WEIGHTS)
        proof = PROOF.prove_shaping(args.hb_shape, source, subset, scratch, texts, texts, WEIGHTS)
        data = output.read_bytes()
    if len(data) >= 19_000:
        raise ValueError("Compact comparison italic exceeds the asset budget")
    manifest = dict(version=1, sourceSha256=SOURCE_SHA, file=OUTPUT, decks=decks, bytes=len(data), sha256=PROOF.sha(data),
                    licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=PROOF.sha(licence)),
                    tools=dict(fontTools=fontTools.version, brotli=brotli.__version__, harfBuzz=hb),
                    invariants=invariants, shaping=proof)
    for name, contents in [(OUTPUT, data), ("card-tables-italic.manifest.json", PROOF.serialise(manifest))]:
        path = assets / name
        if args.check:
            if path.read_bytes() != contents:
                raise ValueError(f"Regeneration mismatch: {name}")
        elif not path.is_file() or path.read_bytes() != contents:
            path.write_bytes(contents)
    print(json.dumps(dict(bytes=len(data), shaped=proof["stringsCompared"], exact=proof["allEqual"], sha256=manifest["sha256"])))


if __name__ == "__main__":
    main()
