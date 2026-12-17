#!/usr/bin/env python3
"""
Batch builder & QA verifier for all 18 KILO anatomical movement videos and posters.
Reads `scripts/biomech_keyframe_specs.json` and keyframes from `KEYFRAME_DIR`,
runs `build_video_and_poster` + `extract_qa_strip` in parallel across CPU cores,
and verifies every MP4 and JPG on disk.
"""

import argparse
import concurrent.futures
import json
import os
import sys
from pathlib import Path

import cv2
import numpy as np

SCRIPT_DIR = Path(__file__).resolve().parent
REPO_ROOT = SCRIPT_DIR.parent
sys.path.insert(0, str(SCRIPT_DIR))

from build_biomech_video import build_video_and_poster, extract_qa_strip  # noqa: E402

DEFAULT_KEYFRAME_DIR = "/Users/avinash/.gemini/antigravity/brain/5c232e9d-f0bc-44eb-aa86-60f4f53f2607/scratch/keyframes"
DEFAULT_QA_DIR = "/Users/avinash/.gemini/antigravity/brain/5c232e9d-f0bc-44eb-aa86-60f4f53f2607/scratch/qa_strips"


def process_one(task: dict) -> dict:
    pid = task["id"]
    f1 = os.path.join(task["keyframe_dir"], f"{pid}_f1.png")
    f2 = os.path.join(task["keyframe_dir"], f"{pid}_f2.png")
    f3 = os.path.join(task["keyframe_dir"], f"{pid}_f3.png")

    for p in (f1, f2, f3):
        if not os.path.exists(p) or os.path.getsize(p) < 1024:
            raise FileNotFoundError(f"Missing or empty keyframe for {pid}: {p}")

    out_mp4 = os.path.join(task["videos_dir"], f"{pid}.mp4")
    out_poster = os.path.join(task["posters_dir"], f"{pid}.jpg")
    out_qa = os.path.join(task["qa_dir"], f"{pid}_qa.png")

    info = build_video_and_poster(
        f1_path=f1,
        f2_path=f2,
        f3_path=f3,
        out_mp4=out_mp4,
        out_poster=out_poster,
        size=task["size"],
        poster_size=task["poster_size"],
        crf=task["crf"],
        poster_index=task.get("poster_index", 3),
    )
    extract_qa_strip(out_mp4, out_qa)

    # Verify decoded frames & zero-flicker corner std
    cap = cv2.VideoCapture(out_mp4)
    corners = []
    frame_cnt = 0
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    while True:
        ok, frm = cap.read()
        if not ok:
            break
        frame_cnt += 1
        corners.append(frm[8:28, 8:28].mean(axis=(0, 1)))
    cap.release()

    corner_std = float(np.max(np.std(np.array(corners), axis=0))) if corners else 999.0
    info.update(
        {
            "id": pid,
            "width": w,
            "height": h,
            "decoded_frames": frame_cnt,
            "corner_std": round(corner_std, 4),
            "qa_strip": out_qa,
        }
    )
    return info


def main():
    parser = argparse.ArgumentParser(description="Build & verify KILO biomechanics MP4 videos + posters")
    parser.add_argument("--keyframe-dir", default=DEFAULT_KEYFRAME_DIR)
    parser.add_argument("--qa-dir", default=DEFAULT_QA_DIR)
    parser.add_argument("--videos-dir", default=str(REPO_ROOT / "client" / "public" / "videos"))
    parser.add_argument("--posters-dir", default=str(REPO_ROOT / "client" / "public" / "videos" / "posters"))
    parser.add_argument("--patterns", nargs="*", default=None, help="Optional subset of pattern IDs to build")
    parser.add_argument("--size", type=int, default=512)
    parser.add_argument("--poster-size", type=int, default=400)
    parser.add_argument("--crf", type=int, default=24)
    parser.add_argument("--workers", type=int, default=6)
    args = parser.parse_args()

    specs_path = SCRIPT_DIR / "biomech_keyframe_specs.json"
    specs = json.loads(specs_path.read_text(encoding="utf-8"))

    wanted = set(args.patterns) if args.patterns else None
    tasks = []
    for s in specs:
        if wanted and s["id"] not in wanted:
            continue
        tasks.append(
            {
                "id": s["id"],
                "poster_index": s.get("poster_index", 3),
                "keyframe_dir": args.keyframe_dir,
                "qa_dir": args.qa_dir,
                "videos_dir": args.videos_dir,
                "posters_dir": args.posters_dir,
                "size": args.size,
                "poster_size": args.poster_size,
                "crf": args.crf,
            }
        )

    if not tasks:
        print("No matching patterns found.", file=sys.stderr)
        sys.exit(1)

    os.makedirs(args.videos_dir, exist_ok=True)
    os.makedirs(args.posters_dir, exist_ok=True)
    os.makedirs(args.qa_dir, exist_ok=True)

    results = []
    with concurrent.futures.ProcessPoolExecutor(max_workers=min(args.workers, len(tasks))) as pool:
        futs = {pool.submit(process_one, t): t["id"] for t in tasks}
        for fut in concurrent.futures.as_completed(futs):
            pid = futs[fut]
            res = fut.result()
            results.append(res)
            print(
                f"[OK] {pid:20s} | {res['width']}x{res['height']} | {res['decoded_frames']}f ({res['duration_s']}s) "
                f"| MP4 {res['mp4_kb']:6.1f} KB | Poster {res['poster_kb']:5.1f} KB | BG flicker std={res['corner_std']}"
            )

    results.sort(key=lambda r: r["id"])
    total_mp4_kb = sum(r["mp4_kb"] for r in results)
    total_jpg_kb = sum(r["poster_kb"] for r in results)
    print(
        f"\nSUMMARY: Built {len(results)} videos ({total_mp4_kb/1024:.2f} MB total MP4, {total_jpg_kb/1024:.2f} MB total JPG)"
    )


if __name__ == "__main__":
    main()
