#!/usr/bin/env python3
"""Reproduce active same-source Latin/Latin-ext regions for the Poland guide."""
import argparse
import importlib.util
import pathlib
import re
import subprocess
import sys
import tempfile
import unicodedata

from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("font_proof", pathlib.Path(__file__).with_name("subset-variable-fonts.py"))
PROOF = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(PROOF)
ROUTE = "/guides/air-arabia-poland-choose-your-airport/"
PL = {ord(c) for c in "ęłń"}
FACES = (
    ("newsreader", "Newsreader Variable", "italic", "newsreader-latin-wght-italic-site", "b4d40d3f23b47f050244fd47ab4c3de4fcafb0fbbded129268b0b6340afa991f", PROOF.FACES[1][3]),
    ("newsreader", "Newsreader Variable", "italic", "newsreader-latin-ext-wght-italic", "d8c263970d52e0b94b3d5d4250d5962fe39f8f3b6fa9ad13b406d73ff3f4b036", PROOF.FACES[1][3]),
    ("geist", "Geist Variable", "normal", "geist-latin-ext-wght-normal", "824f485b5d26e2f2da3c2b236132ece1bc8e4e43373452950bb0e40548b4313f", PROOF.FACES[2][3]),
)


def range_set(ranges):
    result = set()
    for item in ranges.split(","):
        if not re.fullmatch(r"U\+[A-Fa-f0-9]{1,6}(?:-[A-Fa-f0-9]{1,6})?", item):
            raise ValueError(f"Unexpected font range {item}")
        a, *b = item[2:].split("-")
        result.update(range(int(a, 16), int(b[0], 16) + 1 if b else int(a, 16) + 1))
    return result


def validate_polish(hb, folder, glyphs, after):
    """Explicit Polish language-system parity, not merely ASCII collection."""
    # Space and base ASCII are owned by the unchanged Latin face, not by
    # this ext face. Compare each published regional grapheme as actually
    # segmented by the original unicode-range, and a regional-only run.
    text = "".join(chr(c) for c in sorted(glyphs))
    lines = ([text, unicodedata.normalize("NFD", text)] if all(ord(c) in after.getBestCmap()
             for c in unicodedata.normalize("NFD", text)) else [text])
    probe = folder / "polish.txt"
    lines.extend(text)
    probe.write_text("\n".join(lines) + "\n")
    for weight in (400, 600):
        args = ["--shapers=ot", "--script=Latn", "--language=pl", "--verify", "--show-extents",
                "--output-format=json", f"--variations=wght={weight}", f"--text-file={probe}"]
        a, b = [subprocess.run([hb, str(folder / name), *args], check=True, capture_output=True).stdout
                for name in ("original.ttf", "subset.ttf")]
        if a != b:
            raise ValueError("Polish-language glyph, advance or offset drift")
    return len(lines) * 2


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--dist", type=pathlib.Path, default=ROOT / "dist")
    ap.add_argument("--hb-shape", required=True)
    ap.add_argument("--check", action="store_true")
    a = ap.parse_args()
    hb = subprocess.run([a.hb_shape, "--version"], check=True, capture_output=True, text=True).stdout.splitlines()[0]
    if PROOF.fontTools.version != "4.68.0" or PROOF.brotli.__version__ != "1.2.1" or "14.2.1" not in hb:
        raise ValueError("Use the reviewed local font toolchain")
    html = (a.dist / ROUTE.strip("/") / "index.html").read_text()
    if html.count(f'<link rel="canonical" href="https://dubaipoints.ae{ROUTE}">') != 1 or not all(c in html for c in ("Gdańsk", "Wałęsa", "Kraków")):
        raise ValueError("Canonical text or Polish route identity drift")
    doc = PROOF.BodyText()
    doc.feed(html)
    texts = sorted(set(["000", *doc.texts]))
    points = {ord(c) for s in texts for c in s}
    if not PL <= points:
        raise ValueError("Polish body corpus missing published letters")
    css = "\n".join((a.dist / href[1:]).read_text() for href in
                    re.findall(r'<link rel="stylesheet" href="(/_astro/[A-Za-z0-9_.-]+\.css)">', html))
    css += "\n" + "\n".join(re.findall(r'<style\b[^>]*>([\s\S]*?)</style>', html))
    assets = ROOT / "src/assets/fonts"
    pending = {}
    manifest = dict(version=1, route=ROUTE, corpusStrings=len(texts),
                    corpusSha256=PROOF.sha("\n".join(texts).encode()),
                    polishCodepoints=sorted(PL),
                    tools=dict(fontTools=PROOF.fontTools.version, brotli=PROOF.brotli.__version__, harfBuzz=hb), faces=[])
    with tempfile.TemporaryDirectory(prefix="dp-poland-local-fonts-") as folder:
        for vendor, family, style, prefix, pin, weights in FACES:
            licence = (ROOT / f"node_modules/@fontsource-variable/{vendor}/LICENSE").read_bytes()
            if licence != (assets / f"{vendor}-OFL.txt").read_bytes() or licence != (ROOT / f"public/licenses/fonts/{vendor}-OFL.txt").read_bytes():
                raise ValueError("Original OFL notice changed")
            claims = [(url, claim) for url, claim in re.findall(
                r'@font-face\{[^{}]*?src:url\((/_astro/[A-Za-z0-9_.-]+\.woff2)\)[^{}]*?unicode-range:([^;}]+)[^{}]*?\}', css)
                if url.startswith(f"/_astro/{prefix}.")]
            if len(set(claims)) != 1:
                raise ValueError(f"Compiled face identity drift: {prefix}")
            url, claim = claims[0]
            source = a.dist / url[1:]
            original = source.read_bytes()
            if PROOF.sha(original) != pin:
                raise ValueError(f"Original compiled binary drift: {url}")
            cmap = set(TTFont(source).getBestCmap())
            region = range_set(claim)
            selected = points & cmap & region
            if "ext" in prefix and not PL <= selected:
                raise ValueError(f"Polish region no longer owns all published Polish letters: {prefix}")
            if prefix.endswith("italic-site") and selected & PL:
                raise ValueError("Latin rule must not take Polish glyphs from the active ext region")
            unique = pathlib.Path(folder) / prefix
            unique.mkdir()
            name = prefix.removesuffix("-site") + "-poland-guide.woff2"
            temp = unique / name
            unicodes = unique / "unicodes.txt"
            unicodes.write_text(",".join(f"{cp:X}" for cp in PROOF.canonical_closure(selected, cmap)) + "\n")
            subprocess.run([sys.executable,"-m","fontTools.subset",str(source),f"--unicodes-file={unicodes}",
                            f"--output-file={temp}",*PROOF.FLAGS],check=True,capture_output=True,text=True)
            before, after, invariants = PROOF.inspect_tables(source,temp,selected,weights)
            emitted = set(invariants["codepoints"]) & region
            probes = [s for s in texts if any(ord(c) in emitted for c in s)]
            shaping = PROOF.prove_shaping(a.hb_shape,before,after,unique,probes,probes,weights)
            polish_cases = validate_polish(a.hb_shape,unique,PL & emitted,after) if "ext" in prefix else 0
            binary = temp.read_bytes()
            pending[name] = binary
            manifest["faces"].append(dict(vendor=vendor, family=family, style=style,
                weight=f"{weights[0]} {weights[-1]}", sourcePrefix=prefix, sourceHref=url, sourceRange=claim,
                sourceBytes=len(original), sourceSha256=pin, file=name, bytes=len(binary), sha256=PROOF.sha(binary),
                licence=dict(spdx="OFL-1.1", file=f"{vendor}-OFL.txt", sha256=PROOF.sha(licence)),
                unicodeRange=PROOF.ranges(emitted), invariants=invariants, shaping=shaping, polishShapingCases=polish_cases))
    savings = sum(f["sourceBytes"]-f["bytes"] for f in manifest["faces"])
    if sum(f["bytes"] for f in manifest["faces"]) >= 43_000 or savings < 64_000:
        raise ValueError("Exact regional replacements leave insufficient safety margin for the budget")
    pending["poland-guide-regions.manifest.json"] = PROOF.serialise(manifest)
    for path, value in pending.items():
        out = assets / path
        if a.check:
            if value != out.read_bytes():
                raise ValueError(f"Output does not reproduce: {path}")
        else:
            out.write_bytes(value)
    print([(f["sourcePrefix"], f["sourceBytes"], f["bytes"], f["polishShapingCases"]) for f in manifest["faces"]])
    print(f"{savings} exact source bytes saved; {sum(f['shaping']['stringsCompared'] for f in manifest['faces'])} shaping cases passed")


if __name__ == "__main__":
    main()
