#!/usr/bin/env python3
"""Reproduce the salary calculator's one-deck Newsreader Italic subset."""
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
INPUT = "node_modules/@fontsource-variable/newsreader/files/newsreader-latin-wght-italic.woff2"
SOURCE_SHA = "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509"
BINARY = "newsreader-latin-wght-italic-salary-calculator.woff2"
WEIGHTS = [200, 300, 400, 450, 500, 600, 700, 800]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hb-shape", required=True)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    hb = subprocess.run([args.hb_shape, "--version"], check=True, capture_output=True, text=True).stdout.splitlines()[0]
    if fontTools.version != "4.68.0" or brotli.__version__ != "1.2.1" or "14.2.1" not in hb:
        raise ValueError("Reviewed font toolchain required")
    asset_dir = ROOT / "src/assets/fonts"
    source = ROOT / INPUT
    package = json.loads((source.parent.parent / "package.json").read_bytes())
    licence = (source.parent.parent / "LICENSE").read_bytes()
    if package["version"] != "5.3.0" or package["license"] != "OFL-1.1" or PROOF.sha(source.read_bytes()) != SOURCE_SHA:
        raise ValueError("Font source drift")
    if (asset_dir / "newsreader-OFL.txt").read_bytes() != licence:
        raise ValueError("Font licence drift")
    layout = (ROOT / "src/layouts/SalaryTransferCalculatorLayout.astro").read_text()
    decks = re.findall(r'<p class="deck">\s*([^<>]+?)\s*</p>', layout)
    if len(decks) != 1:
        raise ValueError("Expected one plain-text calculator deck")
    deck = " ".join(decks[0].split())
    points = sorted(set(map(ord, deck)))
    if any(point not in TTFont(source).getBestCmap() for point in points):
        raise ValueError("Calculator deck has an unsupported source glyph")
    with tempfile.TemporaryDirectory(prefix="dp-calculator-font-") as scratch:
        scratch = pathlib.Path(scratch)
        subset = scratch / BINARY
        unicodes = scratch / "unicodes.txt"
        unicodes.write_text(",".join(f"{cp:X}" for cp in PROOF.canonical_closure(points, TTFont(source).getBestCmap())) + "\n")
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(source),
                        f"--unicodes-file={unicodes}", f"--output-file={subset}", *PROOF.FLAGS],
                       check=True, capture_output=True, text=True)
        before, after, invariants = PROOF.inspect_tables(source, subset, points, WEIGHTS)
        shaping = PROOF.prove_shaping(args.hb_shape, before, after, scratch, [deck], [deck], WEIGHTS)
        shaping["limits"] = ("Exact salary-calculator deck plus generated corpus variants, at the recorded weights "
                             "and features only. Other glyphs use the unchanged shared fallback.")
        binary = subset.read_bytes()
    manifest = dict(version=1, route="/salary-transfer/calculator/", family="Newsreader Variable",
                    cssAlias="Newsreader Salary Deck", source=INPUT, sourceSha256=SOURCE_SHA,
                    file=BINARY, bytes=len(binary), sha256=PROOF.sha(binary), deck=deck,
                    licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=PROOF.sha(licence)),
                    tools=dict(fontTools=fontTools.version, brotli=brotli.__version__, harfBuzz=hb),
                    invariants=invariants, shaping=shaping)
    for name, data in [(BINARY, binary), ("salary-calculator-italic.manifest.json", PROOF.serialise(manifest))]:
        if args.check:
            if (asset_dir / name).read_bytes() != data:
                raise ValueError(f"Regeneration mismatch: {name}")
        else:
            (asset_dir / name).write_bytes(data)
    print(json.dumps(dict(bytes=len(binary), unicodeRange=invariants["unicodeRange"],
                          compared=shaping["stringsCompared"], allEqual=shaping["allEqual"])))


if __name__ == "__main__":
    main()
