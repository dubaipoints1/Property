#!/usr/bin/env python3
"""Prove a separate same-source normalised italic asset for text-led guides."""
import argparse
import importlib.util
import json
import pathlib
import re
import subprocess
import sys
import tempfile

from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("comparison_proof", pathlib.Path(__file__).with_name("subset-guide-comparison-italic.py"))
BASE = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BASE)
OUTPUT = "newsreader-latin-wght-italic-text-guides.woff2"


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--dist", type=pathlib.Path, default=ROOT / "dist")
    ap.add_argument("--hb-shape", required=True)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    hb = subprocess.run([args.hb_shape, "--version"], check=True, capture_output=True, text=True).stdout.splitlines()[0]
    if BASE.fontTools.version != "4.68.0" or BASE.brotli.__version__ != "1.2.1" or "14.2.1" not in hb:
        raise ValueError("Use the reviewed same-source font toolchain")
    assets = ROOT / "src/assets/fonts"
    licence = (ROOT / BASE.PACKAGE / "LICENSE").read_bytes()
    pkg = json.loads((ROOT / BASE.PACKAGE / "package.json").read_bytes())
    source = ROOT / BASE.SOURCE
    if (pkg["version"] != "5.3.0" or pkg["license"] != "OFL-1.1"
            or licence != (assets / "newsreader-OFL.txt").read_bytes()
            or BASE.PROOF.sha(source.read_bytes()) != BASE.SOURCE_SHA):
        raise ValueError("Fontsource version, binary, or OFL notice has drifted")
    routes = json.loads((ROOT / "scripts/build/guide-text-speed-routes.json").read_bytes())
    art_scope = (ROOT / "src/lib/guideComparisonArtwork.mjs").read_text()
    if len(routes) != 29 or len(set(routes)) != 29 or any(
        not re.fullmatch(r"/guides/[a-z0-9-]+/", route) or route in art_scope or "first-credit-card" in route
        for route in routes
    ):
        raise ValueError("Text-guide route scope differs")
    corpus = {}
    for route in routes:
        doc = BASE.GuideText()
        doc.feed((args.dist / route.strip("/") / "index.html").read_text())
        if doc.canonicals != ["https://dubaipoints.ae" + route] or len(doc.deck) != 1 or doc.shells != 1:
            raise ValueError(f"Canonical/guide/deck identity drift: {route}")
        corpus[route] = {"deck": doc.deck[0], "emphasis": sorted(set(doc.text))}
    texts = sorted({"000", *(s for row in corpus.values() for s in [row["deck"], *row["emphasis"]])})
    points = {ord(c) for text in texts for c in text}
    source_cmap = TTFont(source).getBestCmap()
    selected = sorted(points & set(source_cmap))
    with tempfile.TemporaryDirectory(prefix="dp-text-guides-font-") as directory:
        d = pathlib.Path(directory)
        chars = d / "unicodes.txt"
        chars.write_text(",".join(f"{cp:X}" for cp in BASE.PROOF.canonical_closure(selected, source_cmap)) + "\n")
        subset = d / OUTPUT
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(source),
                        f"--unicodes-file={chars}", f"--output-file={subset}", *BASE.PROOF.FLAGS],
                       check=True, capture_output=True, text=True)
        before, after, invariants = BASE.PROOF.inspect_tables(source, subset, selected, BASE.WEIGHTS)
        shaping = BASE.PROOF.prove_shaping(args.hb_shape, before, after, d, texts, texts, BASE.WEIGHTS)
        binary = subset.read_bytes()
    if len(binary) >= 29_000:
        raise ValueError("Exact text-guide italic exceeded its 29,000-byte budget")
    proof = dict(version=1, family="Newsreader Variable", style="italic", file=OUTPUT, source=BASE.SOURCE,
                 sourceSha256=BASE.SOURCE_SHA, bytes=len(binary), sha256=BASE.PROOF.sha(binary), guides=corpus,
                 widthMetricCodepoint=0x30, fallbackCodepoints=sorted(points - set(source_cmap)),
                 licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=BASE.PROOF.sha(licence)),
                 tools=dict(fontTools=BASE.fontTools.version, brotli=BASE.brotli.__version__, harfBuzz=hb),
                 invariants=invariants, shaping=shaping)
    for name, data in [(OUTPUT, binary), ("text-guides-italic.manifest.json", BASE.PROOF.serialise(proof))]:
        out = assets / name
        if args.check:
            if out.read_bytes() != data:
                raise ValueError(f"Cannot reproduce {name}")
        else:
            out.write_bytes(data)
    print(json.dumps(dict(bytes=len(binary), sha256=proof["sha256"], guides=len(corpus), strings=len(texts),
                          shapingRuns=shaping["stringsCompared"], unchanged=shaping["allEqual"],
                          originalFallback=proof["fallbackCodepoints"])))


if __name__ == "__main__":
    main()
