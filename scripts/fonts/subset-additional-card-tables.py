#!/usr/bin/env python3
"""Offline original Newsreader italic subset for the measured salary and lounge tables."""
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
SPEC = importlib.util.spec_from_file_location("card_tables", pathlib.Path(__file__).with_name("subset-card-tables.py"))
CARD_TABLES = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(CARD_TABLES)
PROOF = CARD_TABLES.PROOF
SOURCE = CARD_TABLES.SOURCE
OUTPUT = "newsreader-latin-wght-italic-additional-card-tables.woff2"
WEIGHTS = CARD_TABLES.WEIGHTS
POINTS = (5000, 8000, 12000, 20000, 30000)
LOUNGE = "/cards/perks/lounge-access/"


def one(pattern, text):
    matches = re.findall(pattern, text, re.M)
    if len(matches) != 1:
        raise ValueError(f"Expected one source match for {pattern}")
    return matches[0]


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
    package_dir = CARD_TABLES.PACKAGE
    licence = (package_dir / "LICENSE").read_bytes()
    package = json.loads((package_dir / "package.json").read_bytes())
    if package["version"] != "5.3.0" or package["license"] != "OFL-1.1" or licence != (assets / "newsreader-OFL.txt").read_bytes():
        raise ValueError("Approved font package or original OFL notice drift")
    if PROOF.sha(SOURCE.read_bytes()) != CARD_TABLES.SOURCE_SHA:
        raise ValueError("Approved source font bytes changed")

    salary_source = (ROOT / "src/pages/cards/salary/[point].astro").read_text()
    copy = one(r'^  description=\{`([^`<>&]+)`\}$', salary_source)
    if copy.count("${pointLabel}") != 1 or copy.count("${qualifying.length}") != 1 or copy.count("${") != 2:
        raise ValueError("Unreviewed dynamic salary deck structure")
    decks = {f"/cards/salary/{p}/": copy.replace("${pointLabel}", f"{p:,}").replace("${qualifying.length}", "{count}") for p in POINTS}
    lounge_source = (ROOT / "src/data/perkPages.ts").read_text()
    lounge_section = one(r'^  \{\n    slug: "lounge-access",\n([\s\S]*?)^  \},', lounge_source)
    decks[LOUNGE] = one(r'^    description:\n      "([^"<>&]+)",$', lounge_section)
    texts = []
    for route, template in decks.items():
        html = (args.dist / route.strip("/") / "index.html").read_text()
        actual = one(r'<p class="deck"[^>]*>([^<]*)</p>', html).strip()
        pattern = re.escape(template).replace(re.escape("{count}"), r"(?:0|[1-9][0-9]*)")
        if not re.fullmatch(pattern, actual) or html.count(f'<link rel="canonical" href="https://dubaipoints.ae{route}">') != 1:
            raise ValueError(f"Unreviewed comparison deck or route: {route}")
        # Prove the fixed route deck and the dynamic number in context,
        # deliberately independent of the catalogue's current row counts.
        texts.append(template.replace("{count}", "0123456789"))
    texts.extend(["000", "".join(f"{n:02d}" for n in range(100))])
    pts = sorted({ord(c) for s in texts for c in s})
    cmap = TTFont(SOURCE).getBestCmap()
    if not set(pts) <= set(cmap):
        raise ValueError("Comparison deck has a glyph outside the original font")
    with tempfile.TemporaryDirectory(prefix="dp-more-card-tables-font-") as scratch:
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
    manifest = dict(version=1, sourceSha256=CARD_TABLES.SOURCE_SHA, file=OUTPUT, decks=decks, bytes=len(data), sha256=PROOF.sha(data),
                    licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=PROOF.sha(licence)),
                    tools=dict(fontTools=fontTools.version, brotli=brotli.__version__, harfBuzz=hb),
                    invariants=invariants, shaping=proof)
    for name, contents in [(OUTPUT, data), ("additional-card-tables-italic.manifest.json", PROOF.serialise(manifest))]:
        file = assets / name
        if args.check:
            if file.read_bytes() != contents:
                raise ValueError(f"Regeneration mismatch: {name}")
        elif not file.is_file() or file.read_bytes() != contents:
            file.write_bytes(contents)
    print(json.dumps(dict(bytes=len(data), shaped=proof["stringsCompared"], exact=proof["allEqual"], sha256=manifest["sha256"])))


if __name__ == "__main__":
    main()
