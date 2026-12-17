#!/usr/bin/env python3
"""
Zero-Flicker Large-Displacement Optical-Flow Anatomical Video & Poster Synthesizer for KILO.

Takes 3 consistent Nano Banana anatomical keyframes (Frame 1: Start/Lockout,
Frame 2: Mid-Range, Frame 3: Stretch/Peak) and synthesizes:
  1. Smooth 30fps seamless ping-pong looping HTML5 H.264 MP4 (`client/public/videos/<pattern>.mp4`)
  2. Clean 400x400 dark-studio poster JPEG (`client/public/videos/posters/<pattern>.jpg`)

Eliminates strobe headaches & limb/barbell ghosting completely:
  - Inpaints any tiny corner watermark artifact, locks all static background/floor pixels
    to an identical temporal median across all 3 keyframes, and applies a wide soft cosine
    studio vignette into exact #0D1117 (0.0% background flicker, zero rectangular edge artifacts).
  - Initializes flow with coarse large-displacement Normalized Cross-Correlation (NCC) over
    moving foreground change regions (+/-150px range), refines with `cv2.DISOpticalFlow`,
    forward-splats bidirectional motion to intermediate time `s`, and rejects disoccluded
    ghost duplicates via forward-backward reprojection error weighting.
"""

import argparse
import math
import os
import shutil
import subprocess
import tempfile

import cv2
import numpy as np
from PIL import Image

# Exact KILO dark studio background: #0D1117 -> RGB(13, 17, 23) -> BGR(23, 17, 13)
TARGET_BG_BGR = np.array([23.0, 17.0, 13.0], dtype=np.float32)


def load_and_fit_square(image_path: str, size: int = 512) -> np.ndarray:
    """Loads an image as BGR float32, removes any bottom-right corner sparkle watermark, and fits `size x size`."""
    pil_img = Image.open(image_path).convert("RGB")
    w, h = pil_img.size
    if w != h:
        side = max(w, h)
        canvas = Image.new("RGB", (side, side), (13, 17, 23))
        canvas.paste(pil_img, ((side - w) // 2, (side - h) // 2))
        pil_img = canvas
    pil_img = pil_img.resize((size, size), Image.Resampling.LANCZOS)
    rgb = np.asarray(pil_img, dtype=np.uint8)
    bgr = rgb[:, :, ::-1].copy()

    # Cleanly remove any tiny bottom-right generator corner sparkle (x > 90%, y > 90%)
    y0, x0 = int(size * 0.90), int(size * 0.90)
    roi = bgr[y0:, x0:].astype(np.float32)
    border_ref = np.median(
        np.concatenate([bgr[y0 - 4 : y0, x0:].reshape(-1, 3), bgr[y0:, x0 - 4 : x0].reshape(-1, 3)], axis=0),
        axis=0,
    )
    diff = np.linalg.norm(roi - border_ref[None, None, :], axis=2)
    if np.max(diff) > 10.0:
        mask = np.zeros((size, size), dtype=np.uint8)
        sub_mask = ((diff > 8.0).astype(np.uint8)) * 255
        sub_mask = cv2.dilate(sub_mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
        mask[y0:, x0:] = sub_mask
        bgr = cv2.inpaint(bgr, mask, inpaintRadius=7, flags=cv2.INPAINT_TELEA)

    return bgr.astype(np.float32)


def harmonize_triplet_backgrounds(k1: np.ndarray, k2: np.ndarray, k3: np.ndarray) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
    """
    Locks static studio background & floor pixels across all 3 keyframes to 0.0% temporal variance
    and softly vignettes outer studio edges into exact #0D1117 without harsh rectangular borders.
    """
    h, w, _ = k1.shape
    stack = np.stack([k1, k2, k3], axis=0)
    med = np.median(stack, axis=0)
    span = np.max(np.max(stack, axis=0) - np.min(stack, axis=0), axis=2)

    # Pixels that barely change across all 3 keyframes are static background/floor/bench
    dynamic_mask = np.clip((span - 7.0) / 14.0, 0.0, 1.0).astype(np.float32)
    dynamic_mask = cv2.dilate(dynamic_mask, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (7, 7)))
    dynamic_mask = cv2.GaussianBlur(dynamic_mask, (11, 11), 2.5)

    # Clamp very dark upper/ambient background cleanly toward exact #0D1117
    lum_med = np.mean(med, axis=2)
    dark_bg_weight = np.clip((lum_med - 15.0) / 18.0, 0.0, 1.0)[:, :, None]
    clean_med = dark_bg_weight * med + (1.0 - dark_bg_weight) * TARGET_BG_BGR[None, None, :]

    # Gentle 16px (~3%) cosine edge feather into #0D1117 (preserves wide outstretched dumbbells near canvas edges!)
    margin = max(12, int(min(h, w) * 0.03))
    ramp = 0.5 * (1.0 - np.cos(np.pi * np.linspace(0.0, 1.0, margin, dtype=np.float32)))
    wx = np.ones(w, dtype=np.float32)
    wy = np.ones(h, dtype=np.float32)
    wx[:margin] = ramp
    wx[-margin:] = ramp[::-1]
    wy[:margin] = ramp
    wy[-margin:] = ramp[::-1]
    vignette = (wy[:, None] * wx[None, :])[:, :, None]

    out = []
    for k in (k1, k2, k3):
        harmonized = dynamic_mask[:, :, None] * k + (1.0 - dynamic_mask[:, :, None]) * clean_med
        harmonized = vignette * harmonized + (1.0 - vignette) * TARGET_BG_BGR[None, None, :]
        out.append(harmonized)
    return out[0], out[1], out[2]


def build_feature_gray(bgr: np.ndarray) -> np.ndarray:
    gray = cv2.cvtColor(np.clip(bgr, 0, 255).astype(np.uint8), cv2.COLOR_BGR2GRAY).astype(np.float32)
    # Boost electric blue/cyan muscle highlights & joint rings so optical flow locks onto them
    blue_excess = np.maximum(0.0, bgr[:, :, 0] - 0.5 * (bgr[:, :, 1] + bgr[:, :, 2]))
    feat = np.clip(gray + 0.45 * blue_excess, 0.0, 255.0).astype(np.uint8)
    return feat


def coarse_ncc_flow_256(g0: np.ndarray, g1: np.ndarray) -> np.ndarray:
    """
    Computes a large-displacement initial flow field on 256x256 images using Normalized
    Cross-Correlation over moving foreground patches (tracks 70-150px barbell/limb jumps!).
    """
    h, w = g0.shape  # 256x256
    f0 = g0.astype(np.float32)
    f1 = g1.astype(np.float32)

    # Positive brightness residual highlights moving objects while cancelling static background/rack!
    pos0 = np.maximum(0.0, f0 - f1)
    pos1 = np.maximum(0.0, f1 - f0)
    abs_diff = np.abs(f0 - f1)

    # Blended matching signal: emphasizes the moving limb/barbell while keeping structural edges
    sig0 = np.clip(0.35 * f0 + 0.85 * pos0, 0, 255).astype(np.uint8)
    sig1 = np.clip(0.35 * f1 + 0.85 * pos1, 0, 255).astype(np.uint8)

    stride = 10
    half_p = 12  # 25x25 patch at 256x256 (= 50x50 at 512x512, rotation-friendly!)
    max_disp = 84  # +/-84px at 256x256 (= +/-168px at 512x512!)

    gh, gw = (h + stride - 1) // stride, (w + stride - 1) // stride
    u_grid = np.zeros((gh, gw), dtype=np.float32)
    v_grid = np.zeros((gh, gw), dtype=np.float32)
    conf_grid = np.zeros((gh, gw), dtype=np.float32)

    # Prebuild rotation matrices for 25x25 patch to track rotating limbs up to +/-75 deg (hanging leg raise, fly, curl!)
    p_side = 2 * half_p + 1
    rot_angles = (0.0, -28.0, 28.0, -52.0, 52.0, -76.0, 76.0)
    rot_mats = [cv2.getRotationMatrix2D((half_p, half_p), ang, 1.0) for ang in rot_angles]
    # Circular mask for rotated templates so rotated corners don't bias NCC
    yy, xx = np.mgrid[0:p_side, 0:p_side].astype(np.float32)
    circ_mask = (((xx - half_p) ** 2 + (yy - half_p) ** 2) <= (half_p - 1.5) ** 2).astype(np.float32)

    # Pad sig0/sig1 by half_p so outstretched dumbbells near canvas edges (x < 25) are never skipped!
    pad = half_p
    sig0_pad = cv2.copyMakeBorder(sig0, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
    sig1_pad = cv2.copyMakeBorder(sig1, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0)
    hp, wp = sig0_pad.shape

    for gy_i, cy in enumerate(range(stride // 2, h, stride)):
        for gx_i, cx in enumerate(range(stride // 2, w, stride)):
            local_pos = pos0[max(0, cy - 8) : min(h, cy + 9), max(0, cx - 8) : min(w, cx + 9)]
            if float(np.percentile(local_pos, 90)) < 8.5:
                continue

            pcy, pcx = cy + pad, cx + pad
            py0, py1 = pcy - half_p, pcy + half_p + 1
            px0, px1 = pcx - half_p, pcx + half_p + 1

            tmpl_base = sig0_pad[py0:py1, px0:px1]
            if float(np.std(tmpl_base)) < 3.0:
                continue

            sy0 = max(0, py0 - max_disp)
            sy1 = min(hp, py1 + max_disp)
            sx0 = max(0, px0 - max_disp)
            sx1 = min(wp, px1 + max_disp)
            search = sig1_pad[sy0:sy1, sx0:sx1]
            if search.shape[0] <= p_side or search.shape[1] <= p_side:
                continue

            rh = search.shape[0] - p_side + 1
            rw = search.shape[1] - p_side + 1
            dy_map, dx_map = np.mgrid[0:rh, 0:rw].astype(np.float32)
            dx_map = (sx0 + dx_map) - px0
            dy_map = (sy0 + dy_map) - py0
            prior = 0.0005 * (np.abs(dx_map) + np.abs(dy_map))

            best_pen = -1.0
            best_raw = -1.0
            best_loc = (0, 0)

            for r_idx, r_mat in enumerate(rot_mats):
                if r_idx == 0:
                    tmpl = tmpl_base
                else:
                    rot_t = cv2.warpAffine(tmpl_base, r_mat, (p_side, p_side), flags=cv2.INTER_LINEAR, borderValue=0)
                    tmpl = (rot_t * circ_mask).astype(np.uint8)
                res = cv2.matchTemplate(search, tmpl, cv2.TM_CCOEFF_NORMED)
                pen = res - prior - (0.03 if r_idx > 0 else 0.0)
                _, val_pen, _, loc = cv2.minMaxLoc(pen)
                if val_pen > best_pen:
                    best_pen = float(val_pen)
                    best_raw = float(res[loc[1], loc[0]])
                    best_loc = loc
                # Fast exit if unrotated match is already very strong
                if r_idx == 0 and best_raw > 0.72:
                    break

            if best_raw > 0.38 and best_pen > 0.25:
                matched_x0 = sx0 + best_loc[0]
                matched_y0 = sy0 + best_loc[1]
                u_grid[gy_i, gx_i] = float(matched_x0 - px0)
                v_grid[gy_i, gx_i] = float(matched_y0 - py0)
                conf_grid[gy_i, gx_i] = best_raw

    # CRITICAL ORDER: Nearest-active Voronoi fill (`distanceTransformWithLabels`) FIRST,
    # THEN `medianBlur(5)` SECOND! Running medianBlur before Voronoi fill wiped out 1-cell-thin
    # barbell sleeves, EZ-bars, and lateral-raise arms (surrounded by 6/9 zero-sky cells) to 0.0!
    valid_mask = (conf_grid > 0.40).astype(np.uint8)

    if int(np.sum(valid_mask)) > 0:
        inv_mask = (1 - valid_mask).astype(np.uint8)
        _, labels = cv2.distanceTransformWithLabels(inv_mask, cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL)
        zy, zx = np.where(inv_mask == 0)
        max_lbl = int(np.max(labels))
        lut_u = np.zeros(max_lbl + 1, dtype=np.float32)
        lut_v = np.zeros(max_lbl + 1, dtype=np.float32)
        for idx_lbl, (vy_i, vx_i) in enumerate(zip(zy, zx), start=1):
            if idx_lbl <= max_lbl:
                lut_u[idx_lbl] = u_grid[vy_i, vx_i]
                lut_v[idx_lbl] = v_grid[vy_i, vx_i]
        u_filled = cv2.medianBlur(lut_u[labels], 5)
        v_filled = cv2.medianBlur(lut_v[labels], 5)
        u_norm = cv2.GaussianBlur(u_filled, (7, 7), 1.8)
        v_norm = cv2.GaussianBlur(v_filled, (7, 7), 1.8)
    else:
        u_norm = u_grid
        v_norm = v_grid

    u_up = cv2.resize(u_norm, (w, h), interpolation=cv2.INTER_CUBIC)
    v_up = cv2.resize(v_norm, (w, h), interpolation=cv2.INTER_CUBIC)

    # Dilate moving mask so thin shafts & outer plate sleeves keep 100% velocity (only lock static bright anchor structures to 0!)
    moving_region = ((pos0 > 8.0) | (abs_diff > 11.0)).astype(np.uint8) * 255
    moving_region = cv2.dilate(moving_region, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    moving_mask = cv2.GaussianBlur(moving_region.astype(np.float32) / 255.0, (11, 11), 2.5)

    # Lock stationary torso/legs/bench, but NEVER zero-out pixels that visibly changed (pos0 > 12)!
    raw_static = ((np.minimum(f0, f1) > 28.0) & (abs_diff < 7.0)).astype(np.uint8) * 255
    static_anchor = cv2.morphologyEx(raw_static, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    static_anchor = cv2.GaussianBlur(static_anchor.astype(np.float32) / 255.0, (7, 7), 1.5)
    actively_changed = np.clip((pos0 - 9.0) / 8.0, 0.0, 1.0)
    static_anchor = static_anchor * (1.0 - actively_changed)
    keep = np.clip(moving_mask * (1.0 - 0.95 * static_anchor), 0.0, 1.0)

    init_flow = np.stack([u_up * keep, v_up * keep], axis=-1).astype(np.float32)
    return init_flow


def compute_single_flow(img0_bgr: np.ndarray, img1_bgr: np.ndarray) -> np.ndarray:
    """Computes NCC-initialized coarse-to-fine DIS dense optical flow on moving-foreground signal."""
    h, w, _ = img0_bgr.shape
    g0_full = build_feature_gray(img0_bgr)
    g1_full = build_feature_gray(img1_bgr)

    hw, hh = w // 2, h // 2
    g0_half = cv2.resize(g0_full, (hw, hh), interpolation=cv2.INTER_AREA)
    g1_half = cv2.resize(g1_full, (hw, hh), interpolation=cv2.INTER_AREA)

    init_half = coarse_ncc_flow_256(g0_half, g1_half)

    # Run DIS on moving-enhanced signal so stationary thighs/torso don't drag adjacent moving arms back to 0!
    f0_h, f1_h = g0_half.astype(np.float32), g1_half.astype(np.float32)
    sig0_h = np.clip(0.30 * f0_h + 0.90 * np.maximum(0.0, f0_h - f1_h), 0, 255).astype(np.uint8)
    sig1_h = np.clip(0.30 * f1_h + 0.90 * np.maximum(0.0, f1_h - f0_h), 0, 255).astype(np.uint8)

    dis = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM)
    dis.setFinestScale(1)
    dis.setPatchSize(16)
    dis.setPatchStride(4)
    dis.setGradientDescentIterations(20)
    dis.setVariationalRefinementIterations(8)
    dis.setUseSpatialPropagation(True)

    flow_half = dis.calc(sig0_h, sig1_h, init_half.copy())

    ncc_mag = np.hypot(init_half[:, :, 0], init_half[:, :, 1])
    dis_err = np.hypot(flow_half[:, :, 0] - init_half[:, :, 0], flow_half[:, :, 1] - init_half[:, :, 1])
    trust_ncc = np.clip((ncc_mag - 5.0) / 7.0, 0.0, 1.0) * np.clip((dis_err - 4.0) / 6.0, 0.0, 1.0)
    merged_half = (1.0 - trust_ncc[:, :, None]) * flow_half + trust_ncc[:, :, None] * init_half
    merged_half = cv2.GaussianBlur(merged_half, (9, 9), 2.0)

    static_diff = np.linalg.norm(img0_bgr - img1_bgr, axis=2).astype(np.float32)
    min_lum = np.minimum(np.mean(img0_bgr, axis=2), np.mean(img1_bgr, axis=2))
    raw_static_full = ((min_lum > 28.0) & (static_diff < 7.0)).astype(np.uint8) * 255
    clean_static_full = cv2.morphologyEx(
        raw_static_full, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (13, 13))
    )
    static_anchor_full = cv2.GaussianBlur(clean_static_full.astype(np.float32) / 255.0, (9, 9), 1.8)
    actively_changed_full = np.clip((static_diff - 12.0) / 10.0, 0.0, 1.0)
    static_anchor_full = static_anchor_full * (1.0 - actively_changed_full)

    flow_full = cv2.resize(merged_half, (w, h), interpolation=cv2.INTER_CUBIC) * 2.0
    flow_full = flow_full * (1.0 - static_anchor_full[:, :, None])
    flow_full = cv2.GaussianBlur(flow_full, (13, 13), 2.6)
    return flow_full


def transport_opposite_flow(src_flow: np.ndarray, fg_src: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Forward-splats `-src_flow(p)` to `q = p + src_flow(p)` to propose a mutually consistent reverse flow."""
    h, w, _ = src_flow.shape
    sh, sw = h // 2, w // 2
    fs = cv2.resize(src_flow, (sw, sh), interpolation=cv2.INTER_AREA) * 0.5
    fgs = cv2.resize(fg_src, (sw, sh), interpolation=cv2.INTER_AREA)
    gy, gx = np.mgrid[0:sh, 0:sw].astype(np.float32)

    acc_u = np.zeros((sh, sw), dtype=np.float32)
    acc_v = np.zeros((sh, sw), dtype=np.float32)
    acc_w = np.zeros((sh, sw), dtype=np.float32)

    tx = gx + fs[:, :, 0]
    ty = gy + fs[:, :, 1]
    mag = np.hypot(fs[:, :, 0], fs[:, :, 1])
    weight = (0.05 + 2.0 * fgs) * (1.0 + 1.5 * mag)

    x0 = np.floor(tx).astype(np.int32)
    y0 = np.floor(ty).astype(np.int32)
    fx = tx - x0
    fy = ty - y0
    for dy, wy in ((0, 1.0 - fy), (1, fy)):
        for dx, wx in ((0, 1.0 - fx), (1, fx)):
            ix = x0 + dx
            iy = y0 + dy
            valid = (ix >= 0) & (ix < sw) & (iy >= 0) & (iy < sh)
            bw = (wx * wy * weight)[valid]
            lin = iy[valid] * sw + ix[valid]
            np.add.at(acc_u.ravel(), lin, (-fs[:, :, 0])[valid] * bw)
            np.add.at(acc_v.ravel(), lin, (-fs[:, :, 1])[valid] * bw)
            np.add.at(acc_w.ravel(), lin, bw)

    has_hit = (acc_w > 0.15).astype(np.float32)
    u_s = np.where(acc_w > 1e-4, acc_u / np.maximum(acc_w, 1e-4), 0.0)
    v_s = np.where(acc_w > 1e-4, acc_v / np.maximum(acc_w, 1e-4), 0.0)
    prop = np.stack(
        [
            cv2.resize(u_s, (w, h), interpolation=cv2.INTER_CUBIC) * 2.0,
            cv2.resize(v_s, (w, h), interpolation=cv2.INTER_CUBIC) * 2.0,
        ],
        axis=-1,
    )
    hit_full = cv2.resize(has_hit, (w, h), interpolation=cv2.INTER_LINEAR)
    return prop, hit_full


def compute_bidirectional_flow(img0_bgr: np.ndarray, img1_bgr: np.ndarray):
    f01 = compute_single_flow(img0_bgr, img1_bgr)
    f10 = compute_single_flow(img1_bgr, img0_bgr)

    h, w, _ = img0_bgr.shape
    gy, gx = np.mgrid[0:h, 0:w].astype(np.float32)
    fg0 = foreground_confidence(img0_bgr)
    fg1 = foreground_confidence(img1_bgr)

    prop10, hit10 = transport_opposite_flow(f01, fg0)
    prop01, hit01 = transport_opposite_flow(f10, fg1)

    # Compare photometric match error of direct vs reverse-transported flow so both directions lock onto one trajectory
    def photo_err(src: np.ndarray, dst: np.ndarray, fl: np.ndarray) -> np.ndarray:
        warped = cv2.remap(
            dst,
            gx + fl[:, :, 0],
            gy + fl[:, :, 1],
            interpolation=cv2.INTER_LINEAR,
            borderMode=cv2.BORDER_CONSTANT,
            borderValue=(23.0, 17.0, 13.0),
        )
        return cv2.GaussianBlur(np.linalg.norm(warped - src, axis=2), (9, 9), 2.0)

    err01_direct = photo_err(img0_bgr, img1_bgr, f01)
    err01_prop = photo_err(img0_bgr, img1_bgr, prop01)
    use_prop01 = hit01 * np.clip((err01_direct - err01_prop - 5.0) / 12.0, 0.0, 1.0)
    f01_rec = cv2.GaussianBlur((1.0 - use_prop01[:, :, None]) * f01 + use_prop01[:, :, None] * prop01, (9, 9), 2.0)

    err10_direct = photo_err(img1_bgr, img0_bgr, f10)
    err10_prop = photo_err(img1_bgr, img0_bgr, prop10)
    use_prop10 = hit10 * np.clip((err10_direct - err10_prop - 5.0) / 12.0, 0.0, 1.0)
    f10_rec = cv2.GaussianBlur((1.0 - use_prop10[:, :, None]) * f10 + use_prop10[:, :, None] * prop10, (9, 9), 2.0)

    return f01_rec, f10_rec


def splat_and_warp_frame(
    img0: np.ndarray,
    img1: np.ndarray,
    flow_01: np.ndarray,
    flow_10: np.ndarray,
    fg0: np.ndarray,
    fg1: np.ndarray,
    s: float,
) -> np.ndarray:
    """
    Forward-splats bidirectional flow to intermediate time `s in [0, 1]` and rejects
    vacated-pixel / disocclusion ghosts using forward-backward reprojection consistency.
    """
    if s <= 1e-4:
        return img0.copy()
    if s >= 1.0 - 1e-4:
        return img1.copy()

    h, w, _ = img0.shape
    sh, sw = h // 2, w // 2
    f01_s = cv2.resize(flow_01, (sw, sh), interpolation=cv2.INTER_AREA) * 0.5
    f10_s = cv2.resize(flow_10, (sw, sh), interpolation=cv2.INTER_AREA) * 0.5
    fg0_s = cv2.resize(fg0, (sw, sh), interpolation=cv2.INTER_AREA)
    fg1_s = cv2.resize(fg1, (sw, sh), interpolation=cv2.INTER_AREA)

    gy, gx = np.mgrid[0:sh, 0:sw].astype(np.float32)

    acc_vx = np.zeros((sh, sw), dtype=np.float32)
    acc_vy = np.zeros((sh, sw), dtype=np.float32)
    acc_w = np.zeros((sh, sw), dtype=np.float32) + 1e-4

    def splat_field(tx: np.ndarray, ty: np.ndarray, vx: np.ndarray, vy: np.ndarray, weight: np.ndarray):
        x0 = np.floor(tx).astype(np.int32)
        y0 = np.floor(ty).astype(np.int32)
        fx = tx - x0
        fy = ty - y0
        for dy, wy in ((0, 1.0 - fy), (1, fy)):
            for dx, wx in ((0, 1.0 - fx), (1, fx)):
                ix = x0 + dx
                iy = y0 + dy
                valid = (ix >= 0) & (ix < sw) & (iy >= 0) & (iy < sh)
                bw = (wx * wy * weight)[valid]
                lin_idx = iy[valid] * sw + ix[valid]
                np.add.at(acc_vx.ravel(), lin_idx, vx[valid] * bw)
                np.add.at(acc_vy.ravel(), lin_idx, vy[valid] * bw)
                np.add.at(acc_w.ravel(), lin_idx, bw)

    mag0 = np.hypot(f01_s[:, :, 0], f01_s[:, :, 1])
    mag1 = np.hypot(f10_s[:, :, 0], f10_s[:, :, 1])

    # Moving foreground strongly overrides static background at intermediate position!
    prio0 = (0.05 + 1.5 * fg0_s) * (1.0 + 1.8 * mag0) * (1.15 - 0.3 * s)
    prio1 = (0.05 + 1.5 * fg1_s) * (1.0 + 1.8 * mag1) * (0.85 + 0.3 * s)

    splat_field(gx + s * f01_s[:, :, 0], gy + s * f01_s[:, :, 1], f01_s[:, :, 0], f01_s[:, :, 1], prio0)
    splat_field(
        gx + (1.0 - s) * f10_s[:, :, 0],
        gy + (1.0 - s) * f10_s[:, :, 1],
        -f10_s[:, :, 0],
        -f10_s[:, :, 1],
        prio1,
    )

    vx_s = cv2.GaussianBlur(acc_vx / acc_w, (7, 7), 1.5)
    vy_s = cv2.GaussianBlur(acc_vy / acc_w, (7, 7), 1.5)
    vx_full = cv2.resize(vx_s, (w, h), interpolation=cv2.INTER_CUBIC) * 2.0
    vy_full = cv2.resize(vy_s, (w, h), interpolation=cv2.INTER_CUBIC) * 2.0

    grid_y, grid_x = np.mgrid[0:h, 0:w].astype(np.float32)
    map0_x = grid_x - s * vx_full
    map0_y = grid_y - s * vy_full
    map1_x = grid_x + (1.0 - s) * vx_full
    map1_y = grid_y + (1.0 - s) * vy_full

    warped0 = cv2.remap(
        img0,
        map0_x,
        map0_y,
        interpolation=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(23.0, 17.0, 13.0),
    )
    warped1 = cv2.remap(
        img1,
        map1_x,
        map1_y,
        interpolation=cv2.INTER_CUBIC,
        borderMode=cv2.BORDER_CONSTANT,
        borderValue=(23.0, 17.0, 13.0),
    )

    # Reprojection ghost-rejection check:
    # Did pixel `q0 = (map0_x, map0_y)` in img0 actually move somewhere else (`q0 + s*F_01(q0) != p`)?
    sampled_f01 = cv2.remap(flow_01, map0_x, map0_y, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
    sampled_f10 = cv2.remap(flow_10, map1_x, map1_y, interpolation=cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)

    err0 = s * np.hypot(sampled_f01[:, :, 0] - vx_full, sampled_f01[:, :, 1] - vy_full)
    err1 = (1.0 - s) * np.hypot(-sampled_f10[:, :, 0] - vx_full, -sampled_f10[:, :, 1] - vy_full)

    sigma = 7.5
    valid0 = np.exp(-(err0 * err0) / (2.0 * sigma * sigma)) + 1e-4
    valid1 = np.exp(-(err1 * err1) / (2.0 * sigma * sigma)) + 1e-4

    base_w0 = 0.5 * (1.0 + math.cos(math.pi * s))
    base_w1 = 1.0 - base_w0

    w0 = (base_w0 * valid0) / (base_w0 * valid0 + base_w1 * valid1)
    w0 = cv2.GaussianBlur(w0.astype(np.float32), (7, 7), 1.4)

    frame = w0[:, :, None] * warped0 + (1.0 - w0[:, :, None]) * warped1
    return np.clip(frame, 0.0, 255.0)


def foreground_confidence(bgr: np.ndarray) -> np.ndarray:
    dist = np.linalg.norm(bgr - TARGET_BG_BGR[None, None, :], axis=2)
    return np.clip((dist - 8.0) / 25.0, 0.0, 1.0).astype(np.float32)


def physiological_rep_schedule(total_frames: int = 108) -> list[float]:
    """
    Returns `u in [0.0, 1.0]` across `total_frames` (default 108 @ 30fps = 3.60s):
      - Lockout hold: 0..5 (u = 0.0)
      - Controlled phase 1 (Start -> Mid -> Stretch/Peak): 6..48 (cosine ease-in-out 0 -> 1)
      - Isometric Stretch/Peak hold: 49..58 (u = 1.0)
      - Smooth phase 2 drive (Stretch/Peak -> Mid -> Start): 59..101 (cosine ease-in-out 1 -> 0)
      - Lockout stabilization: 102..107 (u = 0.0, seamless loop!)
    """
    u_values: list[float] = []
    hold_start = 6
    move1_end = 49
    hold_peak_end = 59
    move2_end = 102

    for i in range(total_frames):
        if i < hold_start:
            u = 0.0
        elif i < move1_end:
            p = (i - hold_start) / float(move1_end - hold_start)
            u = 0.5 * (1.0 - math.cos(math.pi * p))
        elif i < hold_peak_end:
            u = 1.0
        elif i < move2_end:
            p = (i - hold_peak_end) / float(move2_end - hold_peak_end)
            u = 0.5 * (1.0 + math.cos(math.pi * p))
        else:
            u = 0.0
        u_values.append(u)
    return u_values


def build_video_and_poster(
    f1_path: str,
    f2_path: str,
    f3_path: str,
    out_mp4: str,
    out_poster: str,
    size: int = 512,
    poster_size: int = 400,
    fps: int = 30,
    total_frames: int = 108,
    crf: int = 24,
    poster_index: int = 3,
) -> dict:
    """Synthesizes the zero-flicker looping MP4 and clean dark-studio poster JPEG."""
    r1 = load_and_fit_square(f1_path, size=size)
    r2 = load_and_fit_square(f2_path, size=size)
    r3 = load_and_fit_square(f3_path, size=size)
    k1, k2, k3 = harmonize_triplet_backgrounds(r1, r2, r3)

    fg1 = foreground_confidence(k1)
    fg2 = foreground_confidence(k2)
    fg3 = foreground_confidence(k3)

    flow_12, flow_21 = compute_bidirectional_flow(k1, k2)
    flow_23, flow_32 = compute_bidirectional_flow(k2, k3)

    # Save crisp 400x400 poster JPEG from peak-contraction keyframe
    os.makedirs(os.path.dirname(os.path.abspath(out_poster)), exist_ok=True)
    poster_src = {1: k1, 2: k2, 3: k3}.get(poster_index, k3)
    poster_rgb = np.clip(poster_src[:, :, ::-1], 0, 255).astype(np.uint8)
    poster_pil = Image.fromarray(poster_rgb).resize((poster_size, poster_size), Image.Resampling.LANCZOS)
    poster_pil.save(out_poster, format="JPEG", quality=88, optimize=True, progressive=True)

    schedule = physiological_rep_schedule(total_frames=total_frames)
    cache: dict[int, np.ndarray] = {}

    tmpdir = tempfile.mkdtemp(prefix="biomech_vid_")
    try:
        for idx, u in enumerate(schedule):
            key = int(round(u * 1000))
            if key not in cache:
                if u <= 0.5:
                    s = u * 2.0
                    bgr = splat_and_warp_frame(k1, k2, flow_12, flow_21, fg1, fg2, s)
                else:
                    s = (u - 0.5) * 2.0
                    bgr = splat_and_warp_frame(k2, k3, flow_23, flow_32, fg2, fg3, s)
                cache[key] = np.clip(np.round(bgr), 0, 255).astype(np.uint8)

            frame_path = os.path.join(tmpdir, f"frame_{idx:04d}.png")
            cv2.imwrite(frame_path, cache[key])

        os.makedirs(os.path.dirname(os.path.abspath(out_mp4)), exist_ok=True)
        cmd = [
            "ffmpeg",
            "-y",
            "-framerate",
            str(fps),
            "-i",
            os.path.join(tmpdir, "frame_%04d.png"),
            "-c:v",
            "libx264",
            "-preset",
            "slow",
            "-profile:v",
            "high",
            "-pix_fmt",
            "yuv420p",
            "-crf",
            str(crf),
            "-movflags",
            "+faststart",
            "-an",
            out_mp4,
        ]
        subprocess.run(cmd, check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)

    mp4_kb = os.path.getsize(out_mp4) / 1024.0
    jpg_kb = os.path.getsize(out_poster) / 1024.0
    return {
        "mp4": out_mp4,
        "mp4_kb": round(mp4_kb, 1),
        "poster": out_poster,
        "poster_kb": round(jpg_kb, 1),
        "frames": total_frames,
        "duration_s": round(total_frames / float(fps), 2),
    }


def extract_qa_strip(mp4_path: str, out_strip_png: str) -> None:
    """Extracts 4 QA frames (Start, Optical-Flow Mid-1, Stretch/Peak, Optical-Flow Mid-2) into a 2x2 grid."""
    cap = cv2.VideoCapture(mp4_path)
    frames = []
    while True:
        ok, frm = cap.read()
        if not ok:
            break
        frames.append(frm)
    cap.release()
    if len(frames) < 4:
        raise RuntimeError(f"Expected >= 4 frames in {mp4_path}, got {len(frames)}")

    n = len(frames)
    indices = [0, min(n - 1, int(n * 0.19)), min(n - 1, int(n * 0.50)), min(n - 1, int(n * 0.68))]
    picked = [frames[i] for i in indices]
    top = np.concatenate([picked[0], picked[1]], axis=1)
    bot = np.concatenate([picked[2], picked[3]], axis=1)
    grid = np.concatenate([top, bot], axis=0)
    os.makedirs(os.path.dirname(os.path.abspath(out_strip_png)), exist_ok=True)
    cv2.imwrite(out_strip_png, grid)


def main():
    parser = argparse.ArgumentParser(description="Build zero-flicker anatomical MP4 video + poster JPG")
    parser.add_argument("--f1", required=True, help="Keyframe 1 (Start / Lockout)")
    parser.add_argument("--f2", required=True, help="Keyframe 2 (Mid-Range)")
    parser.add_argument("--f3", required=True, help="Keyframe 3 (Stretch / Peak Contraction)")
    parser.add_argument("--out-mp4", required=True, help="Output .mp4 path")
    parser.add_argument("--out-poster", required=True, help="Output poster .jpg path")
    parser.add_argument("--qa-strip", default="", help="Optional output 2x2 QA PNG strip path")
    parser.add_argument("--size", type=int, default=512)
    parser.add_argument("--poster-size", type=int, default=400)
    parser.add_argument("--crf", type=int, default=24)
    parser.add_argument("--poster-index", type=int, default=3, choices=[1, 2, 3])
    args = parser.parse_args()

    info = build_video_and_poster(
        f1_path=args.f1,
        f2_path=args.f2,
        f3_path=args.f3,
        out_mp4=args.out_mp4,
        out_poster=args.out_poster,
        size=args.size,
        poster_size=args.poster_size,
        crf=args.crf,
        poster_index=args.poster_index,
    )
    if args.qa_strip:
        extract_qa_strip(args.out_mp4, args.qa_strip)
        info["qa_strip"] = args.qa_strip

    print(f"OK: {info}")


if __name__ == "__main__":
    main()
