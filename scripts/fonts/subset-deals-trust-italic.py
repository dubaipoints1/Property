#!/usr/bin/env python3
"""Renew the same-source Newsreader italic from actual Deal/Trust text."""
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
OUTPUT = "newsreader-latin-wght-italic-deals-trust.woff2"
MANIFEST = "deals-trust-italic.manifest.json"
WEIGHTS = [200, 300, 400, 450, 500, 600, 700, 800]
VOID = set("area base br col embed hr img input link meta param source track wbr".split())
TRUST = ("/about/", "/corrections/")
MONTHS = "January February March April May June July August September October November December".split()


class ItalicText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.stack, self.routes, self.deck, self.other = [], [], [], []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "link" and attrs.get("rel") == "canonical":
            self.routes.append(attrs.get("href"))
        if tag in VOID:
            return
        classes = set((attrs.get("class") or "").split())
        inherited = self.stack[-1][1] if self.stack else set()
        blocked = (
            tag in {"script", "style", "template", "noscript"}
            or "hidden" in attrs or bool(self.stack and self.stack[-1][2])
        )
        kind = ("deck" if tag == "p" and "deck" in classes and
                inherited & {"dp-reading-head", "dp-trust-head"} else "other")
        # Body prose is UI face. Only explicit emphasis inside display
        # headings or display quotations can select the serif italic.
        display = any(node[0] in {"h1", "h2", "h3", "h4", "blockquote"} for node in self.stack)
        wanted = kind == "deck" or (tag in {"em", "i"} and display) or (
            tag == "blockquote" and "dp-pullquote" in inherited
        )
        self.stack.append((tag, classes | inherited, blocked, kind, [] if wanted and not blocked else None))

    def handle_endtag(self, tag):
        for i in range(len(self.stack) - 1, -1, -1):
            if self.stack[i][0] != tag:
                continue
            for _, _, _, kind, parts in self.stack[i:]:
                if parts is not None:
                    value = re.sub(r"[\t\r\n\f]+", " ", "".join(parts)).strip(" ")
                    if value:
                        getattr(self, kind).append(value)
            self.stack = self.stack[:i]
            break

    def handle_data(self, data):
        if self.stack and not self.stack[-1][2]:
            for _, _, _, _, parts in self.stack:
                if parts is not None:
                    parts.append(data)


def collect(dist):
    routes = [f"/deals/{file.parent.name}/" for file in sorted((dist / "deals").glob("*/index.html"))]
    if not routes:
        raise ValueError("Complete Deals artefact is required")
    results = {}
    for route in [*TRUST, *routes]:
        if route.startswith("/deals/") and not re.fullmatch(r"/deals/[a-z0-9-]+/", route):
            raise ValueError(f"Unexpected deal route: {route}")
        parser = ItalicText()
        parser.feed((dist / route.strip("/") / "index.html").read_text())
        if parser.routes != [f"https://dubaipoints.ae{route}"] or len(parser.deck) != 1:
            raise ValueError(f"Unexpected deal/trust intro identity: {route}")
        results[route] = {"deck": parser.deck[0], "other": sorted(set(parser.other))}
    return results


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--dist", type=pathlib.Path, default=ROOT / "dist")
    ap.add_argument("--hb-shape", required=True)
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args()
    hb = subprocess.run([args.hb_shape, "--version"], check=True, capture_output=True, text=True).stdout.splitlines()[0]
    if (fontTools.version, brotli.__version__, hb) != ("4.68.0", "1.2.1", "hb-shape (HarfBuzz) 14.2.1"):
        raise ValueError("Reviewed font toolchain required")
    assets = ROOT / "src/assets/fonts"
    licence = (PACKAGE / "LICENSE").read_bytes()
    package = json.loads((PACKAGE / "package.json").read_bytes())
    if (package["version"], package["license"], PROOF.sha(SOURCE.read_bytes())) != ("5.3.0", "OFL-1.1", SOURCE_SHA) or (
        licence != (assets / "newsreader-OFL.txt").read_bytes()
    ):
        raise ValueError("Reviewed source or OFL licence changed")
    routes = collect(args.dist)
    # Deals move from current to archived with their existing build clock.
    # Cover both existing formats, every month and each digit; retain the
    # exact zero used for a deck's ch width and the shared fallback face.
    states = [text for month in MONTHS for text in (
        f"Last checked 10 {month} 2026; recorded to expire 31 {month} 2026. Verify provider terms before acting.",
        f"Recorded expiry 31 {month} 2026. This is a historical offer record, not a current promotion.",
    )]
    texts = sorted({"000", "0123456789", *states, *(
        text for entry in routes.values() for text in (entry["deck"], *entry["other"])
    )})
    observed = {ord(ch) for line in texts for ch in line}
    cmap = TTFont(SOURCE).getBestCmap()
    supported = sorted(observed & set(cmap))
    with tempfile.TemporaryDirectory(prefix="dp-deals-trust-italic-") as scratch:
        folder = pathlib.Path(scratch)
        recipe = folder / "unicodes.txt"
        recipe.write_text(",".join(f"{cp:X}" for cp in PROOF.canonical_closure(supported, cmap)) + "\n")
        output = folder / OUTPUT
        subprocess.run([sys.executable, "-m", "fontTools.subset", str(SOURCE), f"--unicodes-file={recipe}",
                        f"--output-file={output}", *PROOF.FLAGS], check=True, capture_output=True, text=True)
        before, after, invariants = PROOF.inspect_tables(SOURCE, output, supported, WEIGHTS)
        shaping = PROOF.prove_shaping(args.hb_shape, before, after, folder, texts, texts, WEIGHTS)
        shaping["limits"] = "Current built Deal/Trust headings and italics; existing current/archived date formats and zero-width fixture; equality for recorded glyphs, weights and features only."
        binary = output.read_bytes()
    if len(binary) >= 25_000:
        raise ValueError("Deal/Trust font exceeds its bound")
    manifest = dict(version=1, file=OUTPUT, bytes=len(binary), sha256=PROOF.sha(binary),
                    family="Newsreader Variable", style="italic", sourceSha256=SOURCE_SHA,
                    licence=dict(spdx="OFL-1.1", file="newsreader-OFL.txt", sha256=PROOF.sha(licence)),
                    tools=dict(fontTools=fontTools.version, brotli=brotli.__version__, harfBuzz=hb),
                    routes=routes, fixtures=states, proofTexts=texts, widthMetricCodepoint=0x0030,
                    fallbackCodepoints=sorted(observed - set(cmap)), invariants=invariants, shaping=shaping)
    for file, data in [(assets / OUTPUT, binary), (assets / MANIFEST, PROOF.serialise(manifest))]:
        if args.check:
            if file.read_bytes() != data:
                raise ValueError(f"Regeneration mismatch: {file.name}")
        elif not file.exists() or file.read_bytes() != data:
            file.write_bytes(data)
    print(json.dumps(dict(routes=len(routes), strings=len(texts), bytes=len(binary), sha256=manifest["sha256"],
                          unicodeRange=invariants["unicodeRange"], compared=shaping["stringsCompared"],
                          equal=shaping["allEqual"])))


if __name__ == "__main__":
    main()
