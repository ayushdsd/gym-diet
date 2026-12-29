"""Builds the 3D exercise files the app downloads from our API.

Reads a local checkout of TalktoFit 3D Exercises (github.com/cihataykas/talktofit-3d-exercises, MIT) and
writes only what our library needs to media/3d/:

    media/3d/manifest.json             which of our exercises have 3D, their mistakes and the fix for each
    media/3d/v1/clips/<id>-<sex>.bin.gz
    media/3d/v1/rigs/<rig>.json.gz, .bin.gz
    media/3d/v1/equipment/<name>.json.gz, .bin.gz
    media/3d/v1/skins/<sex>.jpg
    media/3d/LICENSE-TalktoFit.txt, gym3d-LICENSE.txt

To keep downloads small, float arrays are stored as 16-bit integers with a scale per array (the player
turns them back into floats; worst error well under a millimetre), every file is gzipped (the API sends
it with Content-Encoding: gzip) and the skin pictures are 1024 px.

Also writes mobile/assets/exercises/three_d.json, a copy of the manifest the app falls back on before it
has reached the server once.

Usage:
    python scripts/build_3d_data.py --source ~/talktofit-3d-exercises [--version v1]

Which exercise matches which clip is in scripts/three_d/matches.json (checked by eye), and the fix for
each mistake in scripts/three_d/cues.json.
"""

from __future__ import annotations

import argparse
import gzip
import io
import json
import shutil
import struct
import subprocess
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
HERE = Path(__file__).resolve().parent / "three_d"
SEXES = ("male", "female")
FLOAT32 = 4


def pad(data: bytes, size: int) -> bytes:
    return data + b"\0" * (-len(data) % size)


def quantize(values: list[float] | memoryview, matrix: bool) -> tuple[bytes, list[float]]:
    """Float32 array -> int16 bytes and the scale(s) to turn them back.

    Matrices (12 numbers per joint, row by row) get one scale for the turn and one for the move, the
    4th, 8th and 12th number of each row. Everything else gets one scale.
    """
    floats = list(values)
    if matrix:
        turn = max((abs(v) for i, v in enumerate(floats) if i % 4 != 3), default=0.0) or 1.0
        move = max((abs(v) for i, v in enumerate(floats) if i % 4 == 3), default=0.0) or 1.0
        scales = [turn / 32767, move / 32767]
        ints = [round(v / scales[1 if i % 4 == 3 else 0]) for i, v in enumerate(floats)]
    else:
        top = max((abs(v) for v in floats), default=0.0) or 1.0
        scales = [top / 32767]
        ints = [round(v / scales[0]) for v in floats]
    return struct.pack(f"<{len(ints)}h", *ints), scales


def repack(header: dict, payload: bytes, floats: dict[str, bool]) -> tuple[dict, bytes]:
    """Rewrites the payload with the named float sections as int16. `floats` maps a section to matrix or not."""
    layout = header["layout"]
    out = io.BytesIO()
    new_layout: dict[str, list[int]] = {}
    quant: dict[str, list[float]] = {}
    for key, (offset, size) in sorted(layout.items(), key=lambda kv: kv[1][0]):
        chunk = payload[offset : offset + size]
        if key in floats:
            values = memoryview(chunk).cast("f")
            chunk, scales = quantize(values, floats[key])
            quant[key] = scales
        start = out.tell()
        out.write(pad(chunk, FLOAT32))
        new_layout[key] = [start, len(chunk)]
    header = dict(header, layout=new_layout)
    if quant:
        header["quant"] = quant
    return header, out.getvalue()


def clip_floats(header: dict) -> dict[str, bool]:
    floats: dict[str, bool] = {"depth": False}
    for key in header.get("paths", {}).values():
        floats[key] = True
        for suffix in ("Bar", "Parts", "Rigid"):
            if key + suffix in header["layout"]:
                floats[key + suffix] = False
    for key in header.get("timings", {}).values():
        floats[key] = False
    for mode in header.get("offsets", []):
        floats[mode] = True
        if mode + "Ramp" in header["layout"]:
            floats[mode + "Ramp"] = True
    return {k: v for k, v in floats.items() if k in header["layout"]}


def read_clip(path: Path) -> tuple[dict, bytes]:
    data = path.read_bytes()
    assert data[:4] == b"TTF1", path
    start = struct.unpack("<I", data[4:8])[0]
    return json.loads(data[8:start]), data[start:]


def write_clip(header: dict, payload: bytes) -> bytes:
    text = json.dumps(header, separators=(",", ":")).encode()
    start = 8 + len(text)
    start += -start % 16
    return b"TTF1" + struct.pack("<I", start) + text.ljust(start - 8, b" ") + payload


def gz(data: bytes) -> bytes:
    return gzip.compress(data, compresslevel=9, mtime=0)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--source", required=True, type=Path, help="checkout of talktofit-3d-exercises")
    parser.add_argument("--version", default="v1", help="folder name; change it when files change so phones fetch them again")
    args = parser.parse_args()
    data = args.source / "data"

    matches: dict[str, str] = json.loads((HERE / "matches.json").read_text())["matches"]
    cues: dict[str, str] = json.loads((HERE / "cues.json").read_text())
    catalog = {e["id"]: e for e in json.loads((data / "catalog.json").read_text())}
    library = {str(e["id"]): e for e in json.loads((ROOT / "mobile/assets/exercises/library.json").read_text())["exercises"]}

    out = ROOT / "media" / "3d"
    target = out / args.version
    if target.exists():
        shutil.rmtree(target)
    for folder in ("clips", "rigs", "equipment", "skins"):
        (target / folder).mkdir(parents=True)

    rigs: set[str] = set()
    equipment: set[str] = set()
    raw = packed = 0
    for clip_id in sorted(set(matches.values())):
        for sex in SEXES:
            source = data / "clips" / f"{clip_id}-{sex}.bin"
            header, payload = read_clip(source)
            rigs.add(header["rig"])
            for key in ("prop", "stationary"):
                if header.get(key):
                    equipment.add(header[key])
            equipment.update(piece[0] for piece in header.get("pieces", []))
            equipment.update(header.get("rigid", []))
            header, payload = repack(header, payload, clip_floats(header))
            body = gz(write_clip(header, payload))
            (target / "clips" / f"{clip_id}-{sex}.bin.gz").write_bytes(body)
            raw += source.stat().st_size
            packed += len(body)

    def pair(folder: str, name: str, floats: dict[str, bool]) -> None:
        nonlocal raw, packed
        header = json.loads((data / folder / f"{name}.json").read_text())
        payload = (data / folder / f"{name}.bin").read_bytes()
        raw += len(payload) + len(json.dumps(header))
        header, payload = repack(header, payload, {k: v for k, v in floats.items() if k in header["layout"]})
        for suffix, body in ((".json", json.dumps(header, separators=(",", ":")).encode()), (".bin", payload)):
            zipped = gz(body)
            (target / folder / f"{name}{suffix}.gz").write_bytes(zipped)
            packed += len(zipped)

    for rig in sorted(rigs):
        pair("rigs", rig, {"bind": False})
    for name in sorted(equipment):
        pair("equipment", name, {"positions": False, "normals": False})
    for sex in SEXES:
        picture = Image.open(data / "skins" / f"{sex}.jpg").convert("L").resize((1024, 1024), Image.LANCZOS)
        picture.save(target / "skins" / f"{sex}.jpg", quality=88, optimize=True, progressive=True)
        raw += (data / "skins" / f"{sex}.jpg").stat().st_size
        packed += (target / "skins" / f"{sex}.jpg").stat().st_size

    shutil.copy(args.source / "LICENSE", out / "LICENSE-TalktoFit.txt")
    shutil.copy(data / "equipment" / "gym3d-LICENSE.txt", out / "gym3d-LICENSE.txt")

    exercises = {}
    for our_id, clip_id in sorted(matches.items(), key=lambda kv: int(kv[0])):
        if our_id not in library:
            raise SystemExit(f"exercise {our_id} is not in the library")
        entry = catalog[clip_id]
        exercises[our_id] = {
            "clip": clip_id,
            "muscles": [m["share"] for m in entry["muscles"]],
            "mistakes": [
                {"id": m["id"], "label": m["label"], "region": m["region"], "fix": cues[m["label"]]} for m in entry["mistakes"]
            ],
        }
    commit = subprocess.run(["git", "-C", str(args.source), "rev-parse", "--short", "HEAD"], capture_output=True, text=True).stdout.strip()
    manifest = {
        "version": args.version,
        "source": f"TalktoFit 3D Exercises {commit}".strip(),
        "exercises": exercises,
    }
    text = json.dumps(manifest, indent=1, ensure_ascii=False) + "\n"
    (out / "manifest.json").write_text(text)
    (ROOT / "mobile/assets/exercises/three_d.json").write_text(text)
    print(
        f"{len(exercises)} exercises, {len(set(matches.values()))} clips x 2 bodies, {len(rigs)} rigs, {len(equipment)} pieces of equipment: "
        f"{raw / 1e6:.1f} MB -> {packed / 1e6:.1f} MB"
    )


if __name__ == "__main__":
    main()
