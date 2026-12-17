#!/usr/bin/env python3
"""
1:1 Open-Source Exercise Animation Downloader, Frame-for-Frame FFmpeg MP4 Converter & Visual QA Builder.

Maps all 171 KILO seed exercises (`client/src/localDb/seedData.ts`) 1:1 by exact movement
and equipment to open-source ExerciseDB vector athlete multi-frame GIF animations:
  - Primary high-res source (360x360): https://github.com/JahelCuadrado/ExerciseGymGifsDB
  - Structured metadata & fallback GIF source: https://github.com/hasaneyldrm/exercises-dataset

Converts each GIF frame-for-frame with `ffmpeg` (NO optical flow, NO morphing!) into:
  - `client/public/videos/ex/<slug>.mp4` (360x360 H.264 yuv420p white-studio loop, ~20-45 KB)
  - `client/public/videos/posters/<slug>.jpg` (180x180 crisp white-studio thumbnail, ~6-10 KB)
And generates 4 labeled contact sheets covering all 171 exercises for 100% visual QA.
"""

import concurrent.futures
import json
import math
import os
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent
OSS_DIR = Path("/Users/avinash/.gemini/antigravity/brain/5c232e9d-f0bc-44eb-aa86-60f4f53f2607/scratch/oss_datasets")
GIFS_CACHE_DIR = OSS_DIR / "gifs_cache"
QA_DIR = OSS_DIR / "qa_sheets"

VIDEOS_EX_DIR = REPO_ROOT / "client" / "public" / "videos" / "ex"
POSTERS_DIR = REPO_ROOT / "client" / "public" / "videos" / "posters"

# Explicit, hand-verified 1:1 mapping for all 171 KILO seed exercises -> ExerciseDB ID
EXPLICIT_171_MAP: dict[str, str] = {
    # CHEST (18)
    "Bench Press (Barbell)": "0025",
    "Bench Press (Dumbbell)": "0289",
    "Bench Press (Smith Machine)": "0748",
    "Incline Bench Press (Barbell)": "0047",
    "Incline Bench Press (Dumbbell)": "0314",
    "Incline Bench Press (Smith Machine)": "0757",
    "Decline Bench Press (Barbell)": "0033",
    "Decline Bench Press (Dumbbell)": "0301",
    "Chest Press (Machine)": "0577",
    "Incline Chest Press (Machine)": "1299",
    "Chest Fly (Dumbbell)": "0308",
    "Incline Chest Fly (Dumbbell)": "0319",
    "Butterfly (Pec Deck)": "0596",
    "Cable Fly Crossovers": "1269",
    "Low Cable Fly Crossovers": "0179",
    "Push Up": "0662",
    "Chest Dip": "0251",
    "Chest Dip (Assisted)": "0009",

    # BACK (22)
    "Deadlift (Barbell)": "0032",
    "Deadlift (Trap Bar)": "0811",
    "Pull Up": "0652",
    "Pull Up (Assisted)": "0017",
    "Pull Up (Band)": "0970",
    "Chin Up": "1326",
    "Chin Up (Assisted)": "0572",
    "Lat Pulldown (Cable)": "0197",
    "Lat Pulldown - Close Grip (Cable)": "0818",
    "Lat Pulldown (Machine)": "0579",
    "Bent Over Row (Barbell)": "0027",
    "Pendlay Row (Barbell)": "3017",
    "Bent Over Row (Dumbbell)": "0293",
    "Single Arm Dumbbell Row": "0292",
    "Seated Cable Row - V Grip (Cable)": "0861",
    "Seated Cable Row - Wide Grip": "0218",
    "Seated Row (Machine)": "1350",
    "T Bar Row": "0606",
    "Chest Supported Incline Row (Dumbbell)": "0327",
    "Straight Arm Lat Pulldown (Cable)": "0238",
    "Back Extension (Hyperextension)": "0489",
    "Inverted Row": "0499",

    # SHOULDERS (18)
    "Overhead Press (Barbell)": "1457",
    "Overhead Press (Dumbbell)": "0426",
    "Seated Overhead Press (Barbell)": "0091",
    "Seated Shoulder Press (Machine)": "0603",
    "Arnold Press (Dumbbell)": "2137",
    "Push Press": "1456",
    "Lateral Raise (Dumbbell)": "0334",
    "Lateral Raise (Cable)": "0178",
    "Lateral Raise (Machine)": "0584",
    "Front Raise (Dumbbell)": "0310",
    "Front Raise (Plate)": "0834",
    "Front Raise (Cable)": "0162",
    "Face Pull": "0233",
    "Rear Delt Reverse Fly (Cable)": "0225",
    "Rear Delt Reverse Fly (Dumbbell)": "0383",
    "Reverse Fly Single Arm (Cable)": "0191",
    "Reverse Pec Deck (Machine)": "0602",
    "Upright Row (Barbell)": "0120",

    # BICEPS (14)
    "Bicep Curl (Barbell)": "0031",
    "EZ Bar Biceps Curl": "0447",
    "Bicep Curl (Dumbbell)": "0294",
    "Hammer Curl (Dumbbell)": "0313",
    "Hammer Curl (Cable)": "0165",
    "Incline Dumbbell Curl": "0318",
    "Preacher Curl (Barbell)": "0070",
    "Preacher Curl (Dumbbell)": "0372",
    "Preacher Curl (Machine)": "0592",
    "Concentration Curl": "0297",
    "Bicep Curl (Cable)": "0868",
    "Behind the Back Bicep Wrist Curl (Cable)": "0224",
    "Spider Curl (Dumbbell)": "0374",
    "Reverse Curl (Barbell)": "0080",

    # TRICEPS (14)
    "Triceps Rope Pushdown": "0200",
    "Triceps Pushdown (Cable)": "0241",
    "Skullcrusher (Barbell)": "0060",
    "Skullcrusher (Dumbbell)": "0351",
    "Overhead Triceps Extension (Cable)": "0194",
    "Seated Triceps Press (Dumbbell)": "2188",
    "Close Grip Bench Press (Barbell)": "0030",
    "Triceps Dip": "0814",
    "Triceps Dip (Assisted)": "0019",
    "Bench Dip": "0129",
    "Triceps Extension (Machine)": "0607",
    "Triceps Kickback (Dumbbell)": "0333",
    "Single Arm Triceps Pushdown (Cable)": "1723",
    "Diamond Push Up": "0283",

    # QUADRICEPS (17)
    "Squat (Barbell)": "0043",
    "Front Squat": "0042",
    "Squat (Smith Machine)": "0770",
    "Goblet Squat": "1760",
    "Hack Squat (Machine)": "0743",
    "Pendulum Squat (Machine)": "0741",
    "Leg Press (Machine)": "0739",
    "Leg Press Horizontal (Machine)": "2611",
    "Leg Extension (Machine)": "0585",
    "Bulgarian Split Squat": "0410",
    "Lunge (Dumbbell)": "0336",
    "Lunge (Barbell)": "0054",
    "Walking Lunge (Dumbbell)": "3635",
    "Reverse Lunge (Dumbbell)": "0381",
    "Step Up": "0431",
    "Sissy Squat (Weighted)": "0851",
    "Squat (Bodyweight)": "3119",

    # HAMSTRINGS (10)
    "Romanian Deadlift (Barbell)": "0085",
    "Romanian Deadlift (Dumbbell)": "1459",
    "Stiff Leg Deadlift (Barbell)": "0116",
    "Lying Leg Curl (Machine)": "0586",
    "Seated Leg Curl (Machine)": "0599",
    "Standing Leg Curl (Machine)": "0582",
    "Good Morning (Barbell)": "0044",
    "Nordic Hamstrings Curls": "0696",
    "Glute Ham Raise": "3193",
    "Single Leg Romanian Deadlift (Dumbbell)": "1757",

    # GLUTES (10)
    "Hip Thrust (Barbell)": "3562",
    "Hip Thrust (Machine)": "1409",
    "Hip Thrust (Smith Machine)": "0756",
    "Glute Bridge": "3013",
    "Hip Abduction (Machine)": "0597",
    "Hip Adduction (Machine)": "0598",
    "Glute Kickback (Machine)": "2286",
    "Glute Kickback on Floor": "0228",
    "Cable Pull Through": "0196",
    "Sumo Deadlift": "0117",

    # CALVES (6)
    "Standing Calf Raise (Machine)": "0605",
    "Seated Calf Raise": "0594",
    "Calf Press on Leg Press": "1391",
    "Standing Calf Raise (Smith Machine)": "0773",
    "Standing Calf Raise (Dumbbell)": "0417",
    "Single Leg Standing Calf Raise (Bodyweight)": "1490",

    # ABS (14)
    "Crunch (Machine)": "1452",
    "Cable Crunch": "0175",
    "Crunch": "0274",
    "Decline Crunch": "0277",
    "Hanging Leg Raise": "0472",
    "Hanging Knee Raise": "1761",
    "Leg Raise Parallel Bars": "0826",
    "Lying Leg Raise": "0865",
    "Ab Wheel": "0857",
    "Plank": "3665",
    "Side Plank": "0705",
    "Russian Twist (Weighted)": "0846",
    "Cable Twist (Up to down)": "0862",
    "Pallof Press (Cable)": "0979",

    # FOREARMS (5)
    "Wrist Roller": "0859",
    "Seated Palms Up Wrist Curl (Dumbbell)": "0401",
    "Seated Palms Down Wrist Curl (Dumbbell)": "0385",
    "Barbell Wrist Curl": "0126",
    "Dead Hang": "0688",

    # TRAPS (5)
    "Shrug (Barbell)": "0095",
    "Shrug (Dumbbell)": "0406",
    "Shrug (Smith Machine)": "0767",
    "Shrug (Cable)": "0220",
    "Farmers Walk": "2133",

    # FULL BODY (8)
    "Kettlebell Swing": "0549",
    "Kettlebell Goblet Squat": "0534",
    "Kettlebell Turkish Get Up": "0551",
    "Power Clean": "0648",
    "Clean and Jerk": "0028",
    "Thruster (Barbell)": "3305",
    "Burpee": "1160",
    "Sled Push": "3636",

    # CARDIO (10)
    "Running (Treadmill)": "0684",
    "Running (Outdoor)": "0685",
    "Walking (Treadmill)": "3666",
    "Cycling (Indoor)": "0798",
    "Spinning": "2138",
    "Rowing Machine": "0160",
    "Stair Machine (Floors)": "2311",
    "Elliptical Trainer": "2141",
    "Jump Rope": "2612",
    "Swimming": "3433",
}


def exercise_to_slug(name: str) -> str:
    s = name.strip().lower()
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s


def norm_jahel_stem(name: str) -> str:
    s = name.lower()
    s = s.replace("в°", "").replace("°", "")
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s


def process_single_exercise(task: dict) -> dict:
    ex_name = task["name"]
    slug = task["slug"]
    jahel_url = task["jahel_url"]
    hasan_url = task["hasan_url"]
    eid = task["eid"]

    gif_path = GIFS_CACHE_DIR / f"{eid}.gif"
    if not gif_path.exists() or gif_path.stat().st_size < 1024:
        downloaded = False
        for url in ([jahel_url, hasan_url] if jahel_url else [hasan_url]):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "KILO-OSS-Builder/1.0"})
                with urllib.request.urlopen(req, timeout=20) as resp:
                    data = resp.read()
                if len(data) > 1024:
                    tmp = GIFS_CACHE_DIR / f"{eid}.{os.getpid()}.tmp.gif"
                    tmp.write_bytes(data)
                    tmp.replace(gif_path)
                    downloaded = True
                    break
            except Exception:
                continue
        if not downloaded:
            raise RuntimeError(f"Failed to download GIF for {ex_name} ({eid})")

    out_mp4 = VIDEOS_EX_DIR / f"{slug}.mp4"
    out_poster = POSTERS_DIR / f"{slug}.jpg"

    # Convert multi-frame GIF frame-for-frame using ffmpeg (NO optical flow, NO morphing!)
    vf = "scale=360:360:force_original_aspect_ratio=decrease:flags=lanczos,pad=360:360:(ow-iw)/2:(oh-ih)/2:white"
    cmd = [
        "ffmpeg",
        "-y",
        "-i",
        str(gif_path),
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-vf",
        vf,
        "-crf",
        "25",
        "-preset",
        "fast",
        "-movflags",
        "+faststart",
        "-an",
        str(out_mp4),
    ]
    subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)

    # Extract clean 180x180 white-backed poster JPG from Frame 0 (clean start pose, zero crossfade/disposal overlap)
    with Image.open(gif_path) as im:
        im.seek(0)
        rgba = im.convert("RGBA")
        white_bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
        merged = Image.alpha_composite(white_bg, rgba).convert("RGB")

        w, h = merged.size
        scale = min(180.0 / w, 180.0 / h)
        nw, nh = max(1, int(round(w * scale))), max(1, int(round(h * scale)))
        resized = merged.resize((nw, nh), Image.Resampling.LANCZOS)
        poster_canvas = Image.new("RGB", (180, 180), (255, 255, 255))
        poster_canvas.paste(resized, ((180 - nw) // 2, (180 - nh) // 2))
        poster_canvas.save(out_poster, format="JPEG", quality=88, optimize=True, progressive=True)

    return {
        "name": ex_name,
        "slug": slug,
        "eid": eid,
        "oss_name": task["oss_name"],
        "oss_eq": task["oss_eq"],
        "used_360": bool(jahel_url),
        "mp4_kb": round(out_mp4.stat().st_size / 1024.0, 1),
        "jpg_kb": round(out_poster.stat().st_size / 1024.0, 1),
        "poster_path": str(out_poster),
    }


def build_contact_sheets(results: list[dict]) -> list[str]:
    """Renders 4 high-clarity visual contact sheets covering all 171 exercises for visual inspection."""
    QA_DIR.mkdir(parents=True, exist_ok=True)
    cols = 6
    cell_w, cell_h = 210, 232
    per_sheet = 48
    sheet_paths = []

    for s_idx in range(0, len(results), per_sheet):
        chunk = results[s_idx : s_idx + per_sheet]
        rows = math.ceil(len(chunk) / cols)
        sheet = Image.new("RGB", (cols * cell_w, rows * cell_h), (245, 247, 250))
        draw = ImageDraw.Draw(sheet)

        for i, item in enumerate(chunk):
            r, c = divmod(i, cols)
            x0, y0 = c * cell_w, r * cell_h
            draw.rectangle([x0 + 4, y0 + 4, x0 + cell_w - 5, y0 + cell_h - 5], fill=(255, 255, 255), outline=(215, 220, 228))

            thumb = Image.open(item["poster_path"]).convert("RGB").resize((156, 156), Image.Resampling.LANCZOS)
            sheet.paste(thumb, (x0 + (cell_w - 156) // 2, y0 + 10))

            label1 = f"{s_idx + i + 1}. {item['name'][:26]}"
            label2 = f"->{item['oss_name'][:24]} [{item['oss_eq'][:8]}]"
            draw.text((x0 + 8, y0 + 172), label1, fill=(15, 23, 42))
            draw.text((x0 + 8, y0 + 192), label2, fill=(71, 85, 105))

        out_p = QA_DIR / f"oss_qa_sheet_{s_idx // per_sheet + 1}.png"
        sheet.save(out_p, format="PNG")
        sheet_paths.append(str(out_p))
    return sheet_paths


def main():
    seed_txt = (REPO_ROOT / "client" / "src" / "localDb" / "seedData.ts").read_text(encoding="utf-8")
    seeds = []
    for m in re.finditer(
        r"\{\s*name:\s*'([^']+)',\s*muscleGroup:\s*'([^']+)'(?:,\s*otherMuscles:\s*\[[^\]]*\])?,\s*equipment:\s*'([^']+)'",
        seed_txt,
    ):
        seeds.append({"name": m.group(1), "muscleGroup": m.group(2), "equipment": m.group(3)})

    assert len(seeds) == 171, f"Expected 171 seed exercises, got {len(seeds)}"

    missing = [s["name"] for s in seeds if s["name"] not in EXPLICIT_171_MAP]
    if missing:
        raise RuntimeError(f"Missing explicit mapping for: {missing}")

    hasan_list = json.load(open(OSS_DIR / "hasan_exercises.json", encoding="utf-8"))
    hasan_by_id = {x["id"]: x for x in hasan_list}

    jahel_tree = json.load(open(OSS_DIR / "jahel_tree.json", encoding="utf-8"))
    jahel_by_stem: dict[str, str] = {}
    for node in jahel_tree.get("tree", []):
        p = node["path"]
        if p.endswith(".gif"):
            stem = Path(p).stem.lower()
            jahel_by_stem[stem] = p

    GIFS_CACHE_DIR.mkdir(parents=True, exist_ok=True)
    VIDEOS_EX_DIR.mkdir(parents=True, exist_ok=True)
    POSTERS_DIR.mkdir(parents=True, exist_ok=True)

    tasks = []
    seen_slugs = set()
    for s in seeds:
        slug = exercise_to_slug(s["name"])
        assert slug not in seen_slugs, f"Duplicate slug: {slug}"
        seen_slugs.add(slug)

        eid = EXPLICIT_171_MAP[s["name"]]
        hx = hasan_by_id[eid]
        stem = norm_jahel_stem(hx["name"])
        jahel_rel = jahel_by_stem.get(stem)
        jahel_url = (
            f"https://raw.githubusercontent.com/JahelCuadrado/ExerciseGymGifsDB/main/{urllib.parse.quote(jahel_rel)}"
            if jahel_rel
            else None
        )
        hasan_url = f"https://raw.githubusercontent.com/hasaneyldrm/exercises-dataset/main/{hx['gif_url']}"

        tasks.append(
            {
                "name": s["name"],
                "slug": slug,
                "eid": eid,
                "oss_name": hx["name"],
                "oss_eq": hx["equipment"],
                "jahel_url": jahel_url,
                "hasan_url": hasan_url,
            }
        )

    # First pre-download unique GIFs in parallel so workers don't race on identical EIDs
    unique_eids = {}
    for t in tasks:
        unique_eids[t["eid"]] = (t["jahel_url"], t["hasan_url"])

    def fetch_eid(item):
        eid, (j_url, h_url) = item
        dst = GIFS_CACHE_DIR / f"{eid}.gif"
        if dst.exists() and dst.stat().st_size > 1024:
            return True
        for url in ([j_url, h_url] if j_url else [h_url]):
            try:
                req = urllib.request.Request(url, headers={"User-Agent": "KILO-OSS-Builder/1.0"})
                with urllib.request.urlopen(req, timeout=20) as resp:
                    data = resp.read()
                if len(data) > 1024:
                    dst.write_bytes(data)
                    return True
            except Exception:
                continue
        raise RuntimeError(f"Could not download GIF for EID {eid}")

    print(f"Downloading {len(unique_eids)} unique open-source vector exercise GIFs...")
    with concurrent.futures.ThreadPoolExecutor(max_workers=16) as pool:
        list(pool.map(fetch_eid, unique_eids.items()))

    print("Converting all 171 exercises frame-for-frame to 360x360 MP4 + 180x180 poster JPG...")
    results_map = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        futs = {pool.submit(process_single_exercise, t): t["name"] for t in tasks}
        for fut in concurrent.futures.as_completed(futs):
            res = fut.result()
            results_map[res["name"]] = res

    ordered_results = [results_map[t["name"]] for t in tasks]
    sheets = build_contact_sheets(ordered_results)

    # Save manifest JSON for documentation & verification
    manifest_out = SCRIPT_DIR / "open_source_exercise_map.json"
    manifest_out.write_text(
        json.dumps(
            [
                {
                    "name": r["name"],
                    "slug": r["slug"],
                    "exerciseDbId": r["eid"],
                    "matchedAnimation": r["oss_name"],
                    "matchedEquipment": r["oss_eq"],
                    "videoUrl": f"./videos/ex/{r['slug']}.mp4",
                    "posterUrl": f"./videos/posters/{r['slug']}.jpg",
                }
                for r in ordered_results
            ],
            indent=2,
        ),
        encoding="utf-8",
    )

    total_mp4_mb = sum(r["mp4_kb"] for r in ordered_results) / 1024.0
    total_jpg_mb = sum(r["jpg_kb"] for r in ordered_results) / 1024.0
    hi_res_cnt = sum(1 for r in ordered_results if r["used_360"])
    print(
        f"DONE! Converted {len(ordered_results)}/171 exercises ({hi_res_cnt} at native 360x360) | "
        f"Total MP4: {total_mp4_mb:.2f} MB | Total Posters: {total_jpg_mb:.2f} MB"
    )
    for sp in sheets:
        print("Contact sheet:", sp)


if __name__ == "__main__":
    main()
