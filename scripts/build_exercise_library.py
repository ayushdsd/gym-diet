"""Build the Coach tab exercise library from wger.de (run by hand, not at deploy).

What it does
  1. Downloads every exercise, image and video record from the wger.de API.
  2. Keeps only media we may use and credit: a named author, not AI-generated, a CC licence,
     and not the disputed free-exercise-db photos. An exercise is kept only if it has at
     least one such photo or video.
  3. Downloads that media once and re-encodes it:
       - a small thumbnail (bundled inside the app)   -> mobile/assets/exercises/thumbs/<id>.webp
       - full photos (served by our API at /media)     -> media/exercises/<id>/<n>.webp
       - one short silent 480p video, if there is one  -> media/exercises/<id>/video.mp4
  4. Writes the library the app reads, with the author and licence of every asset and text:
       mobile/assets/exercises/library.json, mobile/constants/exerciseThumbs.ts,
       media/exercises/CREDITS.md

Usage (needs Pillow and ffmpeg):
  python scripts/build_exercise_library.py --cache /tmp/wger-cache
Re-running is cheap: downloads are cached and existing outputs are reused.
"""
from __future__ import annotations

import argparse
import html
import json
import re
import subprocess
import sys
import urllib.request
from collections import defaultdict
from pathlib import Path

from PIL import Image

API = "https://wger.de/api/v2"
ROOT = Path(__file__).resolve().parent.parent
MOBILE_ASSETS = ROOT / "mobile" / "assets" / "exercises"
THUMBS = MOBILE_ASSETS / "thumbs"
MEDIA = ROOT / "media" / "exercises"
THUMB_TS = ROOT / "mobile" / "constants" / "exerciseThumbs.ts"
ENGLISH = 2

LICENSES = {
    1: ("CC BY-SA 3.0", "https://creativecommons.org/licenses/by-sa/3.0/"),
    2: ("CC BY-SA 4.0", "https://creativecommons.org/licenses/by-sa/4.0/"),
    3: ("CC0 1.0", "https://creativecommons.org/publicdomain/zero/1.0/"),
    4: ("CC BY 4.0", "https://creativecommons.org/licenses/by/4.0/"),
}
# Anyone can upload to wger and pick a licence, and many uploads are copied from commercial
# sites (their source links say so, or they carry another brand's watermark). We therefore only
# use media we reviewed by eye on 2026-12-16: the Everkinetic drawings (the original open
# set), drawings in the same style, Goulart's own gym videos, and photos that are clearly the
# uploader's own or come from Wikimedia Commons.
TRUSTED_AUTHORS = {
    "Everkinetic", "wger.de", "Goulart", "cshep442", "Imobard", "Rottekongen", "54str",
    "AlejandroOS", "Knickers1833",
}
TRUSTED_IMAGE_IDS = {
    359, 404,       # Franpol: own gym photos (the rest of that account is copied drawings)
    739, 740, 741,  # tuna2: own TRX photos
}

# Exercises that are near-duplicates (left/right versions) or not useful in a gym library.
SKIP_IDS = {
    988,   # "Bulgarian split squats left" (we keep the dumbbell version)
    1233,  # standing biceps stretch right (left kept, renamed)
    1231,  # triceps stretch right (left kept, renamed)
}

# Clean names: wger's are user-entered and mixed. Keys are wger exercise ids.
NAMES = {
    73: "Barbell bench press",
    75: "Dumbbell bench press",
    76: "Close-grip bench press",
    1192: "Alternating dumbbell curl",
    1012: "Alternating biceps curl",
    46: "Barbell lunge",
    802: "Barbell walking lunge",
    50: "Barbell triceps extension",
    81: "One-arm dumbbell row",
    2669: "Two-arm dumbbell row",
    83: "Barbell bent-over row",
    84: "Reverse-grip barbell row",
    82: "Bent-over lateral raise",
    95: "Cable biceps curl",
    91: "Barbell biceps curl",
    92: "Dumbbell biceps curl",
    94: "EZ bar biceps curl",
    958: "TRX biceps curl",
    1706: "Bulgarian split squat",
    135: "Pec deck (butterfly)",
    1660: "Incline cable chest press",
    323: "Cable crossover",
    1131: "Cable glute kickback",
    1854: "Foam roll: calves",
    129: "Machine chest press",
    152: "Chin-up",
    1554: "Clap push-up",
    1223: "Overhead claps",
    158: "Close-grip lat pulldown",
    1086: "Close-grip push-up",
    1127: "Underhand close-grip lat pulldown",
    161: "Dumbbell pullover",
    184: "Deadlift",
    185: "Decline barbell bench press",
    1556: "Devil's press",
    194: "Parallel bar dips",
    197: "Bench dips",
    1243: "Calf raise",
    206: "Dumbbell walking lunge",
    205: "Dumbbell lunge",
    1824: "Dumbbell Tate press",
    2529: "Explosive push-up",
    1732: "Band face pull",
    222: "Cable face pull",
    1694: "Flat machine press",
    1000: "Floor dips",
    237: "Cable fly",
    238: "Dumbbell fly",
    1860: "Foam roll: adductors",
    1856: "Foam roll: shins",
    1859: "Foam roll: glutes",
    1857: "Foam roll: IT band",
    1858: "Foam roll: quads",
    1855: "Foam roll: hamstrings",
    1731: "Cable front raise",
    256: "Dumbbell front raise",
    257: "Barbell front squat",
    1414: "Hack squat",
    272: "Hammer curl",
    275: "Cable hammer curl",
    1831: "Decline machine chest press",
    1298: "High-cable cross triceps extension",
    1137: "High-pulley pullover",
    1080: "Hindu push-up (dand)",
    301: "Back extension",
    538: "Incline barbell bench press",
    537: "Incline dumbbell bench press",
    539: "Incline Smith machine press",
    828: "Incline reverse fly",
    171: "Incline crunch",
    308: "Incline dumbbell fly",
    1138: "Incline bench pulldown",
    1198: "Inverted row",
    1733: "Wall sit to failure",
    1641: "Kettlebell single-leg deadlift",
    355: "Lat pulldown",
    348: "Dumbbell lateral raise",
    349: "One-arm cable row",
    364: "Leg curl",
    365: "Lying leg curl",
    366: "Seated leg curl",
    367: "Standing leg curl",
    371: "Leg press",
    375: "Hack machine leg press",
    373: "Narrow-stance leg press",
    374: "Wide-stance leg press",
    377: "Lying leg raise",
    1773: "Incline machine press",
    379: "Machine chest press (lever)",
    380: "Machine iso row",
    394: "Low cable row",
    1270: "Low-pulley cable fly",
    1296: "Low-cable crossover",
    1480: "Lying triceps extension",
    1748: "Hip abduction machine",
    1744: "Machine lateral raise",
    1654: "Machine lateral raise (seated)",
    1089: "Medicine ball twist",
    418: "EZ bar military press",
    1738: "Neutral-grip pull-up",
    803: "One-arm cable triceps extension",
    1893: "Overhead barbell press",
    1513: "Overhead cable triceps extension",
    687: "Overhead press",
    1519: "Overhead triceps extension",
    1775: "Pec deck rear delt fly",
    448: "Pendlay row",
    1521: "Pendulum hack squat",
    456: "Pistol squat",
    1275: "Band calf stretch",
    2623: "Plate-loaded lat pulldown",
    465: "Preacher curl",
    477: "Assisted pull-up machine",
    475: "Pull-up",
    1551: "Push-up",
    1112: "Decline push-up",
    957: "Bird dog (arm and leg raise)",
    484: "Rack pull",
    487: "Rear delt raise",
    1119: "Machine row, close grip",
    1120: "Machine row, underhand grip",
    1290: "Reverse-grip barbell curl",
    999: "Reverse lunge",
    507: "Romanian deadlift",
    1634: "Rope pullover row",
    512: "Seated close-grip row",
    513: "T-bar row",
    1874: "Runner's lunge stretch",
    2530: "Russian push-up",
    1143: "Back extension machine",
    1117: "Seated cable row",
    1922: "Seated cable chest fly",
    1620: "Seated dumbbell calf raise",
    12: "Seated hip adduction",
    1725: "Machine seated row",
    1928: "Seated V-grip row",
    1098: "Seated rear delt raise",
    566: "Barbell shoulder press",
    567: "Dumbbell shoulder press",
    543: "Machine shoulder press",
    570: "Shoulder shrug",
    575: "Smith machine shrug",
    571: "Barbell shrug",
    572: "Dumbbell shrug",
    1861: "Side stretch",
    1637: "Single-arm row",
    2773: "Single-arm backpack row",
    1736: "Single-leg dumbbell deadlift",
    1734: "Single-leg kettlebell lunge",
    584: "Single-arm preacher curl",
    1969: "Single-arm cable pushdown",
    1735: "Single-leg side glute press",
    590: "Seated calf raise",
    1274: "Seated calf stretch",
    245: "Dumbbell skull crusher",
    246: "EZ bar skull crusher",
    1593: "Smith machine split squat",
    1747: "Smith machine squat",
    615: "Barbell back squat",
    341: "Smith machine squat (narrow)",
    622: "Standing calf raise",
    1232: "Standing biceps stretch",
    1230: "Triceps stretch",
    1726: "Straight-arm cable pulldown",
    630: "Sumo deadlift",
    959: "TRX row",
    2763: "TRX chest fly",
    2767: "TRX dip",
    2766: "TRX face pull",
    2764: "TRX push-up",
    2765: "TRX Y raise",
    1285: "Butt kicks",
    655: "Dumbbell triceps kickback",
    1900: "Rope triceps pushdown",
    659: "Cable triceps extension",
    660: "Bar triceps pushdown",
    1185: "Triceps pushdown",
    694: "Dumbbell upright row",
    693: "EZ bar upright row",
    691: "Smith machine upright row",
    1648: "Weighted crunch",
    1902: "Weighted push-up",
    1804: "Ankle dorsiflexion rocks",
    1801: "Barbell full squat",
    2494: "Band knee extension",
    1865: "Banded ankle mobility",
    1638: "Barbell clean and press",
    1830: "Barbell step-back lunge",
    1572: "Bird dog",
    1109: "Cable concentration curl",
    142: "Cable external rotation",
    1691: "Cable fly (lower chest)",
    1690: "Cable fly (upper chest)",
    1378: "One-arm cable lateral raise",
    822: "Cable rear delt fly",
    1509: "Cable triceps kickback",
    1901: "Clean and press",
    1889: "Decline bench leg raise",
    1639: "Dumbbell bent-over face pull",
    1640: "Dumbbell front squat",
    203: "Goblet squat",
    1087: "Dumbbell hang power clean",
    1642: "Dumbbell hip thrust",
    204: "Incline dumbbell curl",
    1651: "Dumbbell reverse lunge",
    1652: "Dumbbell Romanian deadlift",
    1650: "Dumbbell side bend",
    1653: "Dumbbell side squat",
    211: "Dumbbell triceps extension",
    1226: "Dumbbell curl to press",
    1227: "Dumbbell rear delt row",
    1088: "Dumbbell sumo deadlift",
    1225: "Wide dumbbell curl",
    1835: "External rotation stretch",
    1392: "Good morning",
    1387: "Hamstring kicks",
    1862: "Hip circles",
    1863: "Hip crossover",
    1867: "Hip flexor stretch",
    294: "Barbell hip thrust",
    1283: "Chest-supported dumbbell row",
    1452: "Knee to chest stretch",
    1325: "Lateral push-off",
    369: "Leg extension",
    1868: "Lunge with twist stretch",
    984: "Lunge",
    1869: "Figure four stretch",
    1870: "Band hamstring stretch",
    1304: "Meadows row",
    1971: "Mentzer pulldown",
    1635: "Modified pulldown",
    1136: "Neutral-grip chest pulldown",
    1186: "One-arm bent row",
    1194: "Pallof press",
    1872: "Pigeon stretch",
    458: "Plank",
    1091: "Plank shoulder taps",
    478: "Push press",
    2687: "Quadriceps stretch",
    909: "Reverse Nordic curl",
    1193: "Russian twist",
    1105: "Seated knee tuck",
    1604: "Sliding lateral lunge",
    1239: "Standing calf stretch",
    1875: "Standing IT band stretch",
    2673: "Stomach vacuum",
    1876: "Supported calf stretch",
    1377: "Torso twist",
    1916: "Tuck planche",
    1621: "Single-arm cable row",
    1100: "Wall balls",
    1864: "Ankle roll",
    1141: "Arabesque",
    1885: "Banded ankle mobility",
    167: "Crunches",
    576: "Side crunch",
    1866: "Hip circles",
}

# Hinglish / everyday words people type, by exercise id.
ALIASES = {
    73: ["bench", "chest press", "bench maarna"],
    1080: ["dand", "desi pushup"],
    1551: ["pushup", "dand"],
    615: ["squat", "baithak"],
    1801: ["squat", "baithak"],
    203: ["squat", "baithak"],
    184: ["deadlift", "dl"],
    475: ["pullup", "chin up"],
    152: ["chinup", "pull up"],
    91: ["curl", "bicep", "dole"],
    92: ["curl", "bicep", "dole"],
    272: ["curl", "bicep", "dole"],
    458: ["plank", "abs"],
    167: ["abs", "pet", "situp"],
    194: ["dips"],
    566: ["ohp", "military press"],
    567: ["ohp", "shoulder"],
    1893: ["ohp", "military press"],
    355: ["lat", "lats", "pulldown"],
    371: ["leg press"],
    622: ["calf", "pindli"],
}

# Clearer step-by-step text from free-exercise-db (public domain, The Unlicense), matched by hand.
# Only the text is used from that project, never its photos.
FDB_URL = "https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/dist/exercises.json"
FDB_STEPS = {
    660: "Triceps Pushdown", 1900: "Triceps Pushdown", 1638: "Clean and Press", 294: "Barbell Hip Thrust",
    46: "Barbell Lunge", 566: "Barbell Shoulder Press", 571: "Barbell Shrug", 802: "Barbell Walking Lunge",
    197: "Bench Dips", 323: "Cable Crossover", 222: "Face Pull", 822: "Cable Rear Delt Fly", 152: "Chin-Up",
    76: "Close-Grip Barbell Bench Press", 167: "Crunches", 185: "Decline Barbell Bench Press",
    75: "Dumbbell Bench Press", 92: "Dumbbell Bicep Curl", 238: "Dumbbell Flyes", 348: "Side Lateral Raise",
    205: "Dumbbell Lunges", 567: "Dumbbell Shoulder Press", 572: "Dumbbell Shrug", 655: "Tricep Dumbbell Kickback",
    246: "EZ-Bar Skullcrusher", 1392: "Good Morning", 1414: "Hack Squat", 272: "Hammer Curls",
    1660: "Incline Cable Chest Press", 371: "Leg Press", 365: "Lying Leg Curls", 81: "One-Arm Dumbbell Row",
    194: "Parallel Bar Dip", 135: "Butterfly", 465: "Preacher Curl", 475: "Pullups", 484: "Rack Pulls",
    507: "Romanian Deadlift", 1117: "Seated Cable Rows", 590: "Seated Calf Raise", 366: "Seated Leg Curl",
    622: "Standing Calf Raises", 2673: "Stomach Vacuum", 1726: "Straight-Arm Pulldown", 630: "Sumo Deadlift",
    1747: "Smith Machine Squat", 543: "Machine Shoulder (Military) Press", 73: "Barbell Bench Press - Medium Grip",
    615: "Barbell Squat", 257: "Front Barbell Squat", 184: "Barbell Deadlift", 83: "Bent Over Barbell Row",
    91: "Barbell Curl", 537: "Incline Dumbbell Press", 538: "Barbell Incline Bench Press - Medium Grip",
    355: "Wide-Grip Lat Pulldown", 513: "T-Bar Row with Handle", 693: "Upright Barbell Row",
    687: "Standing Military Press", 1480: "Lying Triceps Press", 2669: "Bent Over Two-Dumbbell Row",
    1706: "Split Squat with Dumbbells", 539: "Smith Machine Incline Bench Press", 161: "Bent-Arm Dumbbell Pullover",
    256: "Front Dumbbell Raise", 367: "Standing Leg Curl", 12: "Cable Hip Adduction",
}


def fdb_steps(text: list[str]) -> tuple[list[str], list[str]]:
    """free-exercise-db lines -> (steps, tips). 'Tip:' / 'Caution:' parts become tips."""
    steps, tips = [], []
    for t in text:
        t = t.strip()
        if re.match(r"^(repeat|when you are done|perform the (amount|recommended))", t, re.I):
            continue
        parts = re.split(r"\s*(?:Tip|Caution|Note):\s*", t, maxsplit=1)
        if parts[0]:
            steps.append(parts[0])
        if len(parts) > 1 and parts[1]:
            tips.append(parts[1])
    return steps[:6], tips


# Muscle ids from wger -> body map regions (slug, sides it shows on).
MUSCLES = {
    1: ("biceps", ["front"]),
    2: ("deltoids", ["front"]),
    3: ("obliques", ["front"]),
    4: ("chest", ["front"]),
    5: ("triceps", ["front", "back"]),
    6: ("abs", ["front"]),
    7: ("calves", ["front", "back"]),
    8: ("gluteal", ["back"]),
    9: ("trapezius", ["front", "back"]),
    10: ("quadriceps", ["front"]),
    11: ("hamstring", ["back"]),
    12: ("upper-back", ["back"]),
    13: ("biceps", ["front"]),
    14: ("obliques", ["front"]),
    15: ("calves", ["back"]),
}
MUSCLE_LABELS = {
    1: "Biceps", 2: "Front shoulders", 3: "Serratus", 4: "Chest", 5: "Triceps", 6: "Abs",
    7: "Calves", 8: "Glutes", 9: "Traps", 10: "Quads", 11: "Hamstrings", 12: "Lats",
    13: "Brachialis", 14: "Obliques", 15: "Soleus",
}
CATEGORY_GROUP = {
    "Abs": "core", "Arms": "arms", "Back": "back", "Calves": "legs", "Cardio": "full",
    "Chest": "chest", "Legs": "legs", "Shoulders": "shoulders",
}
EQUIPMENT = {
    "Barbell": "barbell", "SZ-Bar": "barbell", "Dumbbell": "dumbbell", "Kettlebell": "kettlebell",
    "Cable machine": "cable", "Resistance band": "band", "Pull-up bar": "bodyweight",
    "none (bodyweight exercise)": "bodyweight", "Gym mat": "bodyweight", "Swiss Ball": "other",
    "Bench": None, "Incline bench": None,
}
MOBILITY_WORDS = ("stretch", "foam roll", "mobility", "circles", "crossover", "rocks", "ankle roll",
                  "arabesque", "kicks", "vacuum")
MACHINE_WORDS = ("machine", "smith", "multipress", "leverage", "hammerstrength", "pec deck",
                 "hack", "leg press", "leg curl", "leg extension", "pulldown", "lat pull", "butterfly",
                 "abduction", "adduction", "assisted", "pendul", "plate-loaded", "legend", "iso row")


def get_all(path: str) -> list[dict]:
    out, url = [], f"{API}/{path}/?limit=200"
    while url:
        with urllib.request.urlopen(url, timeout=60) as r:
            data = json.load(r)
        out += data["results"]
        url = data["next"]
    return out


def cached_json(cache: Path, name: str) -> list[dict]:
    f = cache / f"{name}.json"
    if not f.exists():
        f.write_text(json.dumps(get_all(name)))
    return json.loads(f.read_text())


def download(url: str, dest: Path) -> Path:
    if not dest.exists():
        dest.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(url, timeout=120) as r:
            dest.write_bytes(r.read())
    return dest


def usable(asset: dict) -> bool:
    author = (asset.get("license_author") or "").strip()
    source = (asset.get("license_derivative_source_url") or "") + (asset.get("license_object_url") or "")
    trusted = (
        author in TRUSTED_AUTHORS
        or ("image" in asset and asset.get("id") in TRUSTED_IMAGE_IDS)
        or source.startswith("https://commons.wikimedia.org/")
    )
    return (
        bool(author)
        and trusted
        and not asset.get("is_ai_generated", False)
        and asset.get("license") in LICENSES
    )


def credit(asset: dict, kind: str, source: str) -> dict:
    name, url = LICENSES[asset["license"]]
    author = (asset.get("license_author") or "").strip() or "wger.de contributors"
    return {"kind": kind, "author": author, "license": name,
            "licenseUrl": url, "source": source}


def to_webp(src: Path, dest: Path, size: int, quality: int) -> None:
    if dest.exists():
        return
    im = Image.open(src)
    if im.mode in ("RGBA", "LA", "P"):
        im = im.convert("RGBA")
        bg = Image.new("RGB", im.size, "white")
        bg.paste(im, mask=im.split()[-1])
        im = bg
    else:
        im = im.convert("RGB")
    im.thumbnail((size, size), Image.LANCZOS)
    dest.parent.mkdir(parents=True, exist_ok=True)
    im.save(dest, "WEBP", quality=quality, method=6)


def to_clip(src: Path, dest: Path) -> None:
    """Short, silent, 480p H.264 clip that starts fast (moov atom first)."""
    if dest.exists():
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ["ffmpeg", "-loglevel", "error", "-y", "-i", str(src), "-t", "20", "-an",
         "-vf", "scale='if(gt(iw,ih),min(640,iw),-2)':'if(gt(iw,ih),-2,min(640,ih))',fps=24",
         "-c:v", "libx264", "-profile:v", "main", "-pix_fmt", "yuv420p", "-crf", "31",
         "-preset", "slow", "-movflags", "+faststart", str(dest)],
        check=True,
    )


def clean_text(raw: str) -> list[str]:
    """wger descriptions are HTML or plain text; turn them into short steps."""
    raw = raw or ""
    items = re.findall(r"<li[^>]*>(.*?)</li>", raw, flags=re.S | re.I)
    if items:
        parts = items
    else:
        text = re.sub(r"<br\s*/?>|</p>", "\n", raw, flags=re.I)
        text = re.sub(r"<[^>]+>", " ", text)
        parts = re.split(r"\n+|(?<=[.!?])\s+(?=[A-Z])", text)
    steps = []
    for p in parts:
        p = html.unescape(re.sub(r"<[^>]+>", " ", p))
        p = re.sub(r"\s+", " ", p).strip(" -*•\t")
        if len(p) >= 4:
            steps.append(p[0].upper() + p[1:])
    return steps[:8]


# wger lists no equipment for some lifts, which would make them look like home
# exercises in the plan builder. Fixed by hand (wger id -> equipment).
EQUIPMENT_FIX = {
    484: ["barbell"],             # rack pull
    630: ["barbell"],             # sumo deadlift
    1392: ["barbell"],            # good morning
    513: ["barbell"],             # T-bar row
    512: ["cable"],               # seated close-grip row
    301: ["machine"],             # back extension (roman chair)
}


def classify(name: str, equipment: list[str], category: str) -> tuple[str, list[str]]:
    low = name.lower()
    kind = "mobility" if any(w in low for w in MOBILITY_WORDS) else "strength"
    if category == "Cardio" or low in ("wall balls", "butt kicks"):
        kind = "cardio"
    eq = {EQUIPMENT.get(e) for e in equipment} - {None}
    if "trx" in low:
        eq.add("trx")
    if any(w in low for w in MACHINE_WORDS):
        eq.discard("bodyweight")
        eq.add("machine")
    if "cable" in low or "pulley" in low:
        eq.add("cable")
    if "band" in low:
        eq.add("band")
    if "kettlebell" in low:
        eq.add("kettlebell")
    if "dumbbell" in low and not eq & {"dumbbell"}:
        eq.add("dumbbell")
    if "barbell" in low or "ez bar" in low:
        eq.add("barbell")
    if "foam roll" in low:
        eq = {"other"}
    if not eq:
        eq = {"bodyweight"}
    return kind, sorted(eq)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cache", type=Path, default=Path("/tmp/wger-cache"))
    args = ap.parse_args()
    cache: Path = args.cache
    cache.mkdir(parents=True, exist_ok=True)

    exercises = cached_json(cache, "exerciseinfo")
    images = cached_json(cache, "exerciseimage")
    videos = cached_json(cache, "video")
    fdb_file = download(FDB_URL, cache / "free-exercise-db.json")
    fdb = {x["name"]: x for x in json.loads(fdb_file.read_text())}

    imgs_by_ex: dict[int, list[dict]] = defaultdict(list)
    for im in images:
        if usable(im):
            imgs_by_ex[im["exercise"]].append(im)
    vids_by_ex: dict[int, list[dict]] = defaultdict(list)
    for v in videos:
        if usable(v):
            vids_by_ex[v["exercise"]].append(v)

    library, thumbs = [], []
    for ex in sorted(exercises, key=lambda e: e["id"]):
        eid = ex["id"]
        if eid in SKIP_IDS or not (imgs_by_ex.get(eid) or vids_by_ex.get(eid)):
            continue
        tr = next((t for t in ex["translations"] if t["language"] == ENGLISH), None)
        if tr is None:
            continue
        name = NAMES.get(eid) or tr["name"].strip().rstrip(":")
        source = f"https://wger.de/exercise/{eid}/view-base"
        credits = []

        # Photos: main image first, max 3.
        ims = sorted(imgs_by_ex.get(eid, []), key=lambda i: (not i["is_main"], i["id"]))[:3]
        photos = []
        for n, im in enumerate(ims):
            raw = download(im["image"], cache / "img" / f"{im['id']}{Path(im['image']).suffix.lower()}")
            out = MEDIA / str(eid) / f"{n + 1}.webp"
            to_webp(raw, out, 720, 78)
            photos.append(f"exercises/{eid}/{n + 1}.webp")
            credits.append(credit(im, "Photo" if im["style"] == "4" else "Drawing", source))
        # Thumbnail: from the first photo, else from a video frame.
        thumb = THUMBS / f"{eid}.webp"
        # Video: prefer the largest landscape clip, it reads best in the card.
        vids = sorted(vids_by_ex.get(eid, []), key=lambda v: (-(v["width"] >= v["height"]), -v["width"], v["size"]))
        video = None
        if vids:
            v = vids[0]
            raw = download(v["video"], cache / "vid" / f"{v['id']}{Path(v['video']).suffix.lower()}")
            out = MEDIA / str(eid) / "video.mp4"
            to_clip(raw, out)
            poster_raw = cache / "poster" / f"{v['id']}.jpg"
            if not poster_raw.exists():
                poster_raw.parent.mkdir(parents=True, exist_ok=True)
                dur = float(v.get("duration") or 4)
                subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-ss", str(min(dur / 2, 8)), "-i", str(raw),
                                "-frames:v", "1", str(poster_raw)], check=True)
            to_webp(poster_raw, MEDIA / str(eid) / "poster.webp", 640, 72)
            video = {"url": f"exercises/{eid}/video.mp4", "poster": f"exercises/{eid}/poster.webp",
                     "seconds": min(20, round(float(v.get("duration") or 0)))}
            credits.append(credit(v, "Video", source))
        if photos:
            to_webp(cache / "img" / f"{ims[0]['id']}{Path(ims[0]['image']).suffix.lower()}", thumb, 200, 70)
        else:
            to_webp(cache / "poster" / f"{vids[0]['id']}.jpg", thumb, 200, 70)
        thumbs.append(eid)

        tips = [n["comment"].strip() for n in tr.get("notes", []) if n.get("comment", "").strip()][:4]
        if eid in FDB_STEPS:
            steps, fdb_tips = fdb_steps(fdb[FDB_STEPS[eid]]["instructions"])
            tips = (fdb_tips + tips)[:4]
            if tips and tr.get("notes") and tr.get("license") in LICENSES:
                credits.append(credit(tr, "Tips", source))
        else:
            steps = clean_text(tr.get("description") or "")
            if (steps or tips) and tr.get("license") in LICENSES:
                credits.append(credit(tr, "Text", source))

        equipment = [e["name"] for e in ex["equipment"]]
        kind, eq = classify(name, equipment, ex["category"]["name"])
        eq = EQUIPMENT_FIX.get(eid, eq)
        primary = [m["id"] for m in ex["muscles"]]
        secondary = [m["id"] for m in ex["muscles_secondary"] if m["id"] not in primary]
        library.append({
            "id": eid,
            "name": name,
            "aliases": ALIASES.get(eid, []) + [a["alias"] for a in tr.get("aliases", []) if a.get("alias")],
            "group": CATEGORY_GROUP.get(ex["category"]["name"], "full"),
            "type": kind,
            "equipment": eq,
            "muscles": [MUSCLE_LABELS[m] for m in primary],
            "secondary": [MUSCLE_LABELS[m] for m in secondary],
            "map": {
                "primary": sorted({MUSCLES[m][0] + ":" + s for m in primary for s in MUSCLES[m][1]}),
                "secondary": sorted({MUSCLES[m][0] + ":" + s for m in secondary for s in MUSCLES[m][1]}),
            },
            "steps": steps,
            "stepsFrom": "free-exercise-db" if eid in FDB_STEPS else "wger",
            "tips": tips,
            "photos": photos,
            "video": video,
            "credits": credits,
        })
        print(f"{eid:5d} {name}  photos={len(photos)} video={'y' if video else '-'}", file=sys.stderr)

    # Drop files left over from earlier builds (exercises or photos no longer used).
    used = {MEDIA.parent / p for e in library for p in e["photos"]}
    used |= {MEDIA.parent / e["video"][k] for e in library if e["video"] for k in ("url", "poster")}
    for f in MEDIA.glob("*/*"):
        if f not in used:
            f.unlink()
    for d in MEDIA.iterdir():
        if d.is_dir() and not any(d.iterdir()):
            d.rmdir()
    keep_thumbs = {THUMBS / f"{i}.webp" for i in thumbs}
    for f in THUMBS.glob("*.webp"):
        if f not in keep_thumbs:
            f.unlink()

    library.sort(key=lambda e: e["name"].lower())
    MOBILE_ASSETS.mkdir(parents=True, exist_ok=True)
    (MOBILE_ASSETS / "library.json").write_text(json.dumps(
        {"source": "wger.de", "built": "2026-12-16", "exercises": library}, ensure_ascii=False, indent=0))

    lines = ["// Generated by scripts/build_exercise_library.py. Do not edit.",
             "/* eslint-disable */", "export const exerciseThumbs: Record<number, number> = {"]
    lines += [f"  {i}: require('../assets/exercises/thumbs/{i}.webp')," for i in sorted(thumbs)]
    lines.append("};\n")
    THUMB_TS.write_text("\n".join(lines))

    md = ["# Exercise media and text credits", "",
          "All exercise photos, drawings, videos and descriptions come from [wger.de](https://wger.de) "
          "and are used under the licence listed. Photos and drawings were resized and saved as WebP; "
          "videos were shortened to 20 seconds, resized to 480p and muted. Steps were split into lines. "
          "Step-by-step text for many exercises comes from free-exercise-db (public domain, The Unlicense); "
          "only its text is used, not its photos.", ""]
    for e in library:
        md.append(f"## {e['name']} (wger #{e['id']})")
        for c in e["credits"]:
            md.append(f"- {c['kind']}: {c['author']}, [{c['license']}]({c['licenseUrl']}), source {c['source']}")
        md.append("")
    (MEDIA / "CREDITS.md").write_text("\n".join(md))
    print(f"{len(library)} exercises, {sum(1 for e in library if e['video'])} with video", file=sys.stderr)


if __name__ == "__main__":
    main()
