#!/usr/bin/env python3
"""Reproduce the salary calculator's exact-scope Newsreader subsets."""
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
PACKAGE = "node_modules/@fontsource-variable/newsreader"
SOURCE_SHA = {
    "italic": "48bc8861b9b2ca9300747cad4fd6a3b4ac3028d364df00bd1b72097baa75e509",
    "normal": "62981321d9a3cc7a61a73792729043703fd6112da86e8ec848bb57f088578757",
}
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
    package = json.loads((ROOT / PACKAGE / "package.json").read_bytes())
    licence = (ROOT / PACKAGE / "LICENSE").read_bytes()
    if package["version"] != "5.3.0" or package["license"] != "OFL-1.1":
        raise ValueError("Font source drift")
    if (asset_dir / "newsreader-OFL.txt").read_bytes() != licence:
        raise ValueError("Font licence drift")
    layout = (ROOT / "src/layouts/SalaryTransferCalculatorLayout.astro").read_text()
    decks = re.findall(r'<p class="deck">\s*([^<>]+?)\s*</p>', layout)
    if len(decks) != 1:
        raise ValueError("Expected one plain-text calculator deck")
    deck = " ".join(decks[0].split())
    reports = []
    # ch layout units measure the zero glyph even though it is not printed.
    # Normal text retains printable ASCII and the punctuation used in the
    # display-face headings (notably en dashes in issuer offer names).
    faces = [
        ("italic", "Newsreader Salary Deck", sorted(set(map(ord, deck)) | {ord("0")}), [deck, "000"]),
        ("normal", "Newsreader Variable", [*range(32,127), 0x00a0, 0x00a9, 0x00b7, 0x2013, 0x2014, 0x2026],
         ["Salary-transfer calculator", "AED 0 1,234.56 25,000", "Estimated reward", "September–December", "Nov–Jan", "25 Sep – 24 Dec", "Salary — terms"]),
    ]
    for style, alias, points, texts in faces:
        reports.append(prove_face(style, alias, points, texts, asset_dir, deck, licence, hb, args))
    print(json.dumps(reports))


def prove_face(style, alias, points, texts, asset_dir, deck, licence, hb, args):
    input_name = f"{PACKAGE}/files/newsreader-latin-wght-{style}.woff2"
    source = ROOT / input_name
    source_cmap = TTFont(source).getBestCmap()
    if PROOF.sha(source.read_bytes()) != SOURCE_SHA[style] or any(cp not in source_cmap for cp in points):
        raise ValueError("Reviewed font source or repertoire drift")
    filename = f"newsreader-latin-wght-{style}-salary-calculator.woff2"
    with tempfile.TemporaryDirectory(prefix="dp-calculator-font-") as scratch:
        scratch = pathlib.Path(scratch)
        subset = scratch / filename
        unicodes = scratch / "unicodes.txt"
        unicodes.write_text(",".join(f"{cp:X}" for cp in PROOF.canonical_closure(points, source_cmap)) + "\n")
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(source),
                        f"--unicodes-file={unicodes}", f"--output-file={subset}", *PROOF.FLAGS],
                       check=True, capture_output=True, text=True)
        before, after, invariants = PROOF.inspect_tables(source, subset, points, WEIGHTS)
        shaping = PROOF.prove_shaping(args.hb_shape, before, after, scratch, texts, texts, WEIGHTS)
        for case in shaping["cases"]:
            case["corpus"] = "calculator-italic-deck-and-width-metric" if style == "italic" else "calculator-normal-heading-and-figure-probes"
        shaping["limits"] = "Only the recorded calculator strings, codepoint probes, weights, and features. See browser parity separately."
        binary = subset.read_bytes()
    manifest = dict(version=1, route="/salary-transfer/calculator/", family="Newsreader Variable", style=style,
                    cssAlias=alias, source=input_name, sourceSha256=SOURCE_SHA[style],
                    file=filename, bytes=len(binary), sha256=PROOF.sha(binary), proofTexts=texts,
                    licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=PROOF.sha(licence)),
                    tools=dict(fontTools=fontTools.version, brotli=brotli.__version__, harfBuzz=hb),
                    invariants=invariants, shaping=shaping)
    if style == "italic":
        manifest["deck"] = deck
        manifest["widthMetricCodepoint"] = 0x0030
    for name, data in [(filename, binary), (f"salary-calculator-{style}.manifest.json", PROOF.serialise(manifest))]:
        if args.check:
            if (asset_dir / name).read_bytes() != data:
                raise ValueError(f"Regeneration mismatch: {name}")
        else:
            (asset_dir / name).write_bytes(data)
    return dict(style=style, bytes=len(binary), unicodeRange=invariants["unicodeRange"],
                compared=shaping["stringsCompared"], allEqual=shaping["allEqual"])


if __name__ == "__main__":
    main()
