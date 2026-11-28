#!/usr/bin/env python3
"""Prove the original Newsreader normal face for the rewards calculator."""
import argparse
from html.parser import HTMLParser
import importlib.util
import json
import pathlib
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
SOURCE = f"{PACKAGE}/files/newsreader-latin-wght-normal.woff2"
SOURCE_SHA = "62981321d9a3cc7a61a73792729043703fd6112da86e8ec848bb57f088578757"
FILE = "newsreader-latin-wght-normal-rewards-calculator.woff2"
ROUTE = "/calculator/"
CANONICAL = "https://dubaipoints.ae" + ROUTE
WEIGHTS = [200, 300, 400, 450, 500, 600, 700, 800]
INERT = {"script", "style", "template", "noscript"}
DYNAMIC = [
    "Top cards — net of fee",
    "Which of your cards to use where",
    "≈ AED 0 1,234.56 100,000",
    "0123456789",
    "AED 1,234.56/mo · −123,456",
    "No published equivalent; not ranked",
]


class CalculatorText(HTMLParser):
    """Include complete compiled reader text, including the unopened wallet."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.inert, self.canonicals, self.text, self.wallet_names = [], [], [], 0

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.canonicals.append(attrs.get("href"))
        if tag in INERT:
            self.inert.append(tag)
        if tag == "span" and attrs.get("class") == "name":
            self.wallet_names += 1

    def handle_endtag(self, tag):
        if self.inert and tag == self.inert[-1]:
            self.inert.pop()

    def handle_data(self, data):
        if not self.inert and (text := " ".join(data.split())):
            self.text.append(text)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dist", type=pathlib.Path, default=ROOT / "dist")
    parser.add_argument("--out-dir", type=pathlib.Path, default=ROOT / "src/assets/fonts")
    parser.add_argument("--hb-shape", required=True)
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    hb = subprocess.run([args.hb_shape, "--version"], check=True, capture_output=True, text=True).stdout.splitlines()[0]
    if fontTools.version != "4.68.0" or brotli.__version__ != "1.2.1" or "14.2.1" not in hb:
        raise ValueError("Reviewed FontTools, Brotli and HarfBuzz toolchain required")
    pkg = json.loads((ROOT / PACKAGE / "package.json").read_bytes())
    licence = (ROOT / PACKAGE / "LICENSE").read_bytes()
    if pkg["version"] != "5.3.0" or pkg["license"] != "OFL-1.1" or licence != (ROOT / "src/assets/fonts/newsreader-OFL.txt").read_bytes():
        raise ValueError("Approved source/licence mismatch")
    source = ROOT / SOURCE
    if PROOF.sha(source.read_bytes()) != SOURCE_SHA:
        raise ValueError("Original variable face digest differs")
    parsed = CalculatorText()
    parsed.feed((args.dist / "calculator" / "index.html").read_text())
    if parsed.canonicals != [CANONICAL] or parsed.wallet_names < 100 or not {
        "UAE card rewards calculator", "Top cards — gross reward", "Your monthly spend", "DubaiPoints"
    } <= set(parsed.text):
        raise ValueError("The exact compiled rewards calculator and its wallet corpus are required")
    corpus = sorted(set(parsed.text + DYNAMIC))
    codepoints = {ord(c) for text in corpus for c in text} | {0x00A0}
    source_cmap = TTFont(source).getBestCmap()
    selected = sorted(codepoints & set(source_cmap))
    fallback = sorted(codepoints - set(source_cmap))
    def prettify(cp):
        return f"U+{cp:04X}"
    with tempfile.TemporaryDirectory(prefix="dp-rewards-font-") as folder:
        folder = pathlib.Path(folder)
        unicodes = folder / "unicodes.txt"
        unicodes.write_text(",".join(f"{cp:X}" for cp in PROOF.canonical_closure(selected, source_cmap)) + "\n")
        subset = folder / FILE
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(source),
                        f"--unicodes-file={unicodes}", f"--output-file={subset}", *PROOF.FLAGS],
                       check=True, capture_output=True, text=True)
        before, after, invariants = PROOF.inspect_tables(source, subset, selected, WEIGHTS)
        shaping = PROOF.prove_shaping(args.hb_shape, before, after, folder, corpus, corpus, WEIGHTS)
        binary = subset.read_bytes()
    if len(binary) >= 37_000:
        raise ValueError("The exact subset exceeded the 37,000-byte budget")
    manifest = dict(version=1, route=ROUTE, family="Newsreader Variable", style="normal",
                    source=SOURCE, sourceSha256=SOURCE_SHA, file=FILE, bytes=len(binary), sha256=PROOF.sha(binary),
                    walletNames=parsed.wallet_names, corpusStrings=len(corpus),
                    corpusSha256=PROOF.sha(PROOF.serialise(corpus)), sourceMissing=[prettify(cp) for cp in fallback],
                    proofDynamic=DYNAMIC, widthMetricCodepoint=0x0030,
                    licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=PROOF.sha(licence)),
                    tools=dict(fontTools=fontTools.version, brotli=brotli.__version__, harfBuzz=hb),
                    invariants=invariants, shaping=shaping)
    for name, data in [(FILE, binary), ("rewards-calculator-normal.manifest.json", PROOF.serialise(manifest))]:
        dest = args.out_dir / name
        if args.check:
            if dest.read_bytes() != data:
                raise ValueError(f"Cannot reproduce {name}")
        else:
            dest.write_bytes(data)
    print(json.dumps({k: manifest[k] for k in ("bytes", "sha256", "walletNames", "corpusStrings", "sourceMissing")}
          | {"allEqual": shaping["allEqual"], "shaped": shaping["stringsCompared"]}))


if __name__ == "__main__":
    main()
