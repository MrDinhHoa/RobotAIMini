"""Tier 1: Category-Partition Core Feature Tests (48 tests; 6 per Feature F1–F8)."""

from __future__ import annotations

import math
import time
import os
import re
from dataclasses import dataclass
from typing import Callable

from .config import (
    BANNED_ENGLISH_STRINGS,
    BODY_W_MM,
    CAMERA_PRESETS,
    DOCS_MD_PATH,
    DOCS_REQUIRED_TOKENS,
    FDM_TOLERANCE_RANGE,
    PC_1440x900,
    QUALITY_MODES,
    REQUIRED_PART_IDS,
    REQUIRED_VIETNAMESE_STRINGS,
    SHELL_MODES,
    SINGLE_HTML_PATH,
    TAB_LANDSCAPE_1152x720,
    TAB_PORTRAIT_720x1152,
    VISOR_TILT_RANGE,
    WALL_THICKNESS_RANGE,
    WHEEL_60_SPEC,
    WHEEL_80_SPEC,
)
from .harness import (
    CdpMultiTouch,
    E2ESession,
    capture_canvas_image,
    click_part_chip,
    count_color_pixels,
    get_bbox,
    get_debug_state,
    get_dims,
    get_oled_mood,
    get_oled_text,
    get_part_chips_info,
    get_pose,
    get_quality,
    get_selected_part,
    get_shadow_map_type,
    get_shell_mode,
    get_validation,
    get_wheel_speeds,
    image_std_dev,
    is_cyan_led_pixel,
    is_orange_visor_pixel,
    keys_down,
    keys_up,
    pixel_diff_ratio,
    read_pwm_values,
    require_locator,
    select_option_strict,
    set_range_value,
    wait_frames,
)


@dataclass
class RunConfig:
    target_url: str
    http_url: str
    file_url: str


@dataclass
class TestCase:
    test_id: str
    tier: int
    feature: str
    description: str
    fn: Callable[[E2ESession, RunConfig], None]


def _in_range(val: object, bounds: tuple[float, float], name: str) -> float:
    if not isinstance(val, (int, float)) or not math.isfinite(float(val)):
        raise AssertionError(f"{name} must be finite number, got {val!r}")
    f = float(val)
    if not (bounds[0] <= f <= bounds[1]):
        raise AssertionError(f"{name}={f} outside expected range [{bounds[0]}, {bounds[1]}]")
    return f


def _find_clearance_value(clearances: dict, keywords: tuple[str, ...]) -> float | None:
    for k, v in clearances.items():
        lk = k.lower()
        if any(kw in lk for kw in keywords):
            if isinstance(v, (int, float)) and math.isfinite(float(v)):
                return float(v)
    return None


# ---------------------------------------------------------------------------
# F1: Exact Mechanical Envelope & Real-World Bounding Boxes (6 tests)
# ---------------------------------------------------------------------------


def t1_f1_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        dbg = get_debug_state(p)
        dims = get_dims(dbg)
        assert dims.get("len") == 220, f"Expected dims.len=220, got {dims.get('len')!r}"
        assert dims.get("bodyW") == BODY_W_MM, f"Expected dims.bodyW={BODY_W_MM}, got {dims.get('bodyW')!r}"
        assert dims.get("wheelR") == WHEEL_60_SPEC["wheelR"], f"Expected wheelR=30, got {dims.get('wheelR')!r}"
        _in_range(dims.get("totalH"), WHEEL_60_SPEC["totalH"], "dims.totalH")
        _in_range(dims.get("groundClearance"), WHEEL_60_SPEC["groundClearance"], "dims.groundClearance")
        hud = require_locator(p, "#hud-dims").inner_text()
        assert "220" in hud and "156" in hud, f"#hud-dims missing 220/156 envelope: {hud!r}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f1_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-wheel", "80")
        val_txt = require_locator(p, "#val-wheel").inner_text()
        assert "80" in val_txt, f"#val-wheel expected '80 mm', got {val_txt!r}"
        dims = get_dims(get_debug_state(p))
        assert dims.get("wheelR") == WHEEL_80_SPEC["wheelR"], f"Expected wheelR=40, got {dims.get('wheelR')!r}"
        assert dims.get("wheelW") == WHEEL_80_SPEC["wheelW"], f"Expected wheelW=38, got {dims.get('wheelW')!r}"
        _in_range(dims.get("totalH"), WHEEL_80_SPEC["totalH"], "dims.totalH")
        _in_range(dims.get("groundClearance"), WHEEL_80_SPEC["groundClearance"], "dims.groundClearance")
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f1_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        default_dims = get_dims(get_debug_state(p))
        default_wb = default_dims.get("wheelbase")
        assert isinstance(default_wb, (int, float)) and default_wb > 0, f"Invalid default wheelbase: {default_wb!r}"

        set_range_value(p, "#sl-len", 260)
        val_len = require_locator(p, "#val-len").inner_text()
        assert "260" in val_len, f"#val-len expected '260 mm', got {val_len!r}"
        dims = get_dims(get_debug_state(p))
        assert dims.get("len") == 260, f"Expected dims.len=260, got {dims.get('len')!r}"
        hud = require_locator(p, "#hud-dims").inner_text()
        assert "260" in hud, f"#hud-dims expected 260, got {hud!r}"
        assert dims.get("wheelbase", 0) > default_wb, (
            f"Expected wheelbase(260)={dims.get('wheelbase')} > wheelbase(220)={default_wb}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f1_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        dims = get_dims(get_debug_state(tp.page))
        _in_range(dims.get("wallThickness"), WALL_THICKNESS_RANGE, "dims.wallThickness")
        _in_range(dims.get("tolerance"), FDM_TOLERANCE_RANGE, "dims.tolerance")
        _in_range(dims.get("visorTiltDeg"), VISOR_TILT_RANGE, "dims.visorTiltDeg")
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f1_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        chips = get_part_chips_info(tp.page)
        assert len(chips) >= 11, f"Expected >= 11 part chips (shell + 10 modules), found {len(chips)}: {chips}"
        found_ids = {c["id"] for c in chips if c["id"]}
        missing = [pid for pid in REQUIRED_PART_IDS if pid not in found_ids]
        assert not missing, f"Missing required part chip IDs {missing}; found IDs={sorted(found_ids)}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f1_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        click_part_chip(p, "battery")
        bat_txt = require_locator(p, "#part-detail").inner_text()
        assert "77" in bat_txt and "41" in bat_txt, f"Battery #part-detail missing 77x41mm dims: {bat_txt!r}"

        click_part_chip(p, "s3")
        s3_txt = require_locator(p, "#part-detail").inner_text()
        assert "58" in s3_txt and "28" in s3_txt, f"ESP32-S3 #part-detail missing 58x28mm dims: {s3_txt!r}"
        assert len(s3_txt.strip()) > 30, f"#part-detail too short for Vietnamese mount notes: {s3_txt!r}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F2: Collision-Free 3-Zone Component Placement & Bug Fixes (6 tests)
# ---------------------------------------------------------------------------


def t1_f2_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        val = get_validation(get_debug_state(tp.page))
        assert val["valid"] is True, f"Default Ø60 len=220 layout must be valid, got warnings={val['warnings']}"
        assert len(val["warnings"]) == 0, f"Expected 0 warnings on default Ø60, got {val['warnings']}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f2_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-wheel", "80")
        val = get_validation(get_debug_state(p))
        assert val["valid"] is True, f"Default Ø80 len=220 layout must be valid, got warnings={val['warnings']}"
        assert len(val["warnings"]) == 0, f"Expected 0 warnings on Ø80 len=220, got {val['warnings']}"
        side_gap = _find_clearance_value(val["clearances"], ("sidewall", "wheel", "rail", "body"))
        assert side_gap is not None and side_gap >= WHEEL_80_SPEC["minSideGap"], (
            f"Expected Ø80 wheel-to-sidewall clearance >= 7mm, got {side_gap!r} in {val['clearances']}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f2_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        val = get_validation(get_debug_state(tp.page))
        clearances = val["clearances"]
        assert len(clearances) >= 3, f"Expected multiple clearance metrics in validation.clearances, got {clearances}"
        for k, v in clearances.items():
            assert isinstance(v, (int, float)) and math.isfinite(float(v)), (
                f"Clearance {k!r} must be finite number, got {v!r}"
            )
            lk = k.lower()
            if "count" in lk:
                assert float(v) == 0, f"Expected zero collisions in {k!r}, got {v!r}"
            elif "overhang" in lk:
                assert 0.0 <= float(v) <= 0.01, f"Expected zero rear overhang in {k!r}, got {v!r}"
            else:
                assert float(v) > 0, f"Clearance {k!r} must be > 0, got {v!r}"
        rf_gaps = {
            k: float(v)
            for k, v in clearances.items()
            if (k.lower().startswith("rf") or "keepout" in k.lower())
            and isinstance(v, (int, float))
        }
        assert rf_gaps and all(v >= 12.0 for v in rf_gaps.values()), (
            f"Expected RF keepout clearances >= 12mm, got rf_gaps={rf_gaps} in clearances={clearances}"
        )
        motor_deck_gap = _find_clearance_value(clearances, ("motor", "deck", "tt"))
        assert motor_deck_gap is not None and motor_deck_gap > 0, (
            f"Expected positive motor-to-deck Y clearance in clearances={clearances}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f2_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        click_part_chip(p, "mecanum")
        txt = require_locator(p, "#part-detail").inner_text()
        assert "10 con lăn" not in txt.lower(), f"Contradictory '10 con lăn' text still present: {txt!r}"
        assert ("9" in txt or "11" in txt or "12" in txt or "con lăn" in txt.lower()), (
            f"Mecanum #part-detail should describe accurate roller specs: {txt!r}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f2_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "skeleton")
        chk = require_locator(p, "#chk-wires")
        assert chk.is_checked(), "#chk-wires should be checked by default"
        img_on = capture_canvas_image(p)
        chk.uncheck()
        wait_frames(p, 3)
        img_off = capture_canvas_image(p)
        diff = pixel_diff_ratio(img_on, img_off)
        assert diff > 0.002, f"Toggling #chk-wires OFF in skeleton mode produced negligible diff ({diff:.4%})"
        chk.check()
        wait_frames(p, 2)
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f2_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        click_part_chip(p, "audio")
        audio_txt = require_locator(p, "#part-detail").inner_text()
        assert "2828" in audio_txt and "MAX98357A" in audio_txt, (
            f"audio #part-detail missing 2828 + MAX98357A: {audio_txt!r}"
        )
        click_part_chip(p, "oled")
        oled_txt = require_locator(p, "#part-detail").inner_text()
        assert "OLED" in oled_txt.upper() and ("10°" in oled_txt or "10 " in oled_txt or "INMP441" in audio_txt or "INMP441" in oled_txt), (
            f"oled/audio #part-detail missing 10° visor or INMP441 placement info: oled={oled_txt!r}, audio={audio_txt!r}"
        )
        click_part_chip(p, "hcsr04")
        sonar_txt = require_locator(p, "#part-detail").inner_text()
        assert "HC-SR04" in sonar_txt.upper() and "45" in sonar_txt, (
            f"hcsr04 #part-detail missing HC-SR04 / 45mm specs: {sonar_txt!r}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F3: Live Layout Clearance Validator & Mecanum Kinematics (6 tests)
# ---------------------------------------------------------------------------


def t1_f3_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        txt = require_locator(tp.page, "#specs-layout").inner_text().strip()
        assert len(txt) >= 20, f"#specs-layout missing live clearance report: {txt!r}"
        assert any(tok in txt.lower() for tok in ("hợp lệ", "đạt", "khe hở", "mm")), (
            f"#specs-layout should report valid clearances in Vietnamese: {txt!r}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f3_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        keys_down(p, ["KeyW"])
        try:
            wait_frames(p, 3)
            ws = get_wheel_speeds(get_debug_state(p))
            for k in ("fl", "fr", "rl", "rr"):
                assert ws[k] > 0.8, f"Forward (W) expected {k} > 0.8, got {ws}"
            pwm = read_pwm_values(p)
            for k in ("fl", "fr", "rl", "rr"):
                assert pwm[k] > 200, f"Forward (W) expected #pwm-{k} > 200, got {pwm}"
        finally:
            keys_up(p, ["KeyW"])
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f3_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        keys_down(p, ["KeyS"])
        try:
            wait_frames(p, 3)
            ws = get_wheel_speeds(get_debug_state(p))
            for k in ("fl", "fr", "rl", "rr"):
                assert ws[k] < -0.8, f"Backward (S) expected {k} < -0.8, got {ws}"
            pwm = read_pwm_values(p)
            for k in ("fl", "fr", "rl", "rr"):
                assert pwm[k] < -200, f"Backward (S) expected #pwm-{k} < -200, got {pwm}"
        finally:
            keys_up(p, ["KeyS"])
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f3_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        keys_down(p, ["KeyD"])
        try:
            wait_frames(p, 3)
            ws_r = get_wheel_speeds(get_debug_state(p))
            assert ws_r["fl"] > 0.5 and ws_r["fr"] < -0.5 and ws_r["rl"] < -0.5 and ws_r["rr"] > 0.5, (
                f"Strafe Right (D) Mecanum signs wrong: {ws_r}"
            )
        finally:
            keys_up(p, ["KeyD"])
        wait_frames(p, 2)
        keys_down(p, ["KeyA"])
        try:
            wait_frames(p, 3)
            ws_l = get_wheel_speeds(get_debug_state(p))
            assert ws_l["fl"] < -0.5 and ws_l["fr"] > 0.5 and ws_l["rl"] > 0.5 and ws_l["rr"] < -0.5, (
                f"Strafe Left (A) Mecanum signs wrong: {ws_l}"
            )
        finally:
            keys_up(p, ["KeyA"])
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f3_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        keys_down(p, ["KeyE"])
        try:
            wait_frames(p, 3)
            ws_cw = get_wheel_speeds(get_debug_state(p))
            assert ws_cw["fl"] > 0.5 and ws_cw["fr"] < -0.5 and ws_cw["rl"] > 0.5 and ws_cw["rr"] < -0.5, (
                f"Rotate CW (E) Mecanum signs wrong: {ws_cw}"
            )
        finally:
            keys_up(p, ["KeyE"])
        wait_frames(p, 2)
        keys_down(p, ["KeyQ"])
        try:
            wait_frames(p, 3)
            ws_ccw = get_wheel_speeds(get_debug_state(p))
            assert ws_ccw["fl"] < -0.5 and ws_ccw["fr"] > 0.5 and ws_ccw["rl"] < -0.5 and ws_ccw["rr"] > 0.5, (
                f"Rotate CCW (Q) Mecanum signs wrong: {ws_ccw}"
            )
        finally:
            keys_up(p, ["KeyQ"])
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f3_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        keys_down(p, ["KeyW"])
        try:
            wait_frames(p, 2)
            require_locator(p, "#btn-estop").click()
            wait_frames(p, 2)
            ws = get_wheel_speeds(get_debug_state(p))
            for k in ("fl", "fr", "rl", "rr"):
                assert abs(ws[k]) < 1e-4, f"E-Stop failed to zero wheel {k}: {ws}"
            pwm = read_pwm_values(p)
            assert all(v == 0 for v in pwm.values()), f"E-Stop failed to zero #pwm-*: {pwm}"
        finally:
            keys_up(p, ["KeyW"])
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F4: Reference-Matched Game-Style Outer Shell (gShell) (6 tests)
# ---------------------------------------------------------------------------


def t1_f4_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        box = get_bbox(p, "#gl-canvas")
        assert box["width"] >= 300 and box["height"] >= 300, f"Canvas too small: {box}"
        img = capture_canvas_image(p)
        sd = image_std_dev(img)
        assert sd > 5.0, f"Canvas appears blank/uniform (stdDev={sd:.2f})"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f4_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        require_locator(p, '[data-cam="front"]').click()
        wait_frames(p, 6)
        img = capture_canvas_image(p)
        orange_px = count_color_pixels(img, is_orange_visor_pixel)
        cyan_px = count_color_pixels(img, is_cyan_led_pixel)
        assert orange_px >= 40, f"Front solid view missing safety-orange visor accent pixels (count={orange_px})"
        assert cyan_px >= 15, f"Front solid view missing cyan LED/OLED emissive pixels (count={cyan_px})"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f4_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        require_locator(p, '[data-cam="front"]').click()
        wait_frames(p, 6)
        img_front = capture_canvas_image(p)
        require_locator(p, '[data-cam="top"]').click()
        wait_frames(p, 6)
        img_top = capture_canvas_image(p)
        diff = pixel_diff_ratio(img_front, img_top)
        assert diff > 0.10, f"Expected front vs top camera diff > 10%, got {diff:.2%}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f4_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        img_iso = capture_canvas_image(p)
        require_locator(p, '[data-cam="top"]').click()
        wait_frames(p, 6)
        img_top = capture_canvas_image(p)
        require_locator(p, '[data-cam="side"]').click()
        wait_frames(p, 6)
        img_side = capture_canvas_image(p)
        d_top = pixel_diff_ratio(img_side, img_top)
        d_iso = pixel_diff_ratio(img_side, img_iso)
        assert d_top > 0.10 and d_iso > 0.08, (
            f"Side camera view not sufficiently distinct (vs top={d_top:.2%}, vs iso={d_iso:.2%})"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f4_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        wait_frames(p, 3)
        img_solid = capture_canvas_image(p)
        select_option_strict(p, "#sel-shell-mode", "skeleton")
        wait_frames(p, 3)
        img_skel = capture_canvas_image(p)
        diff = pixel_diff_ratio(img_solid, img_skel)
        assert diff > 0.05, f"Expected solid vs skeleton pixel diff > 5%, got {diff:.2%}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f4_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        img_60 = capture_canvas_image(p)
        select_option_strict(p, "#sel-wheel", "80")
        wait_frames(p, 3)
        img_80 = capture_canvas_image(p)
        diff = pixel_diff_ratio(img_60, img_80)
        assert diff > 0.01, f"Expected Ø60 vs Ø80 visual diff > 1%, got {diff:.2%}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F5: Procedural PBR Textures, Animated OLED & Visual Polish (6 tests)
# ---------------------------------------------------------------------------


def t1_f5_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        assert not tp.pcf_soft_warnings, f"PCFSoftShadowMap warning logged: {tp.pcf_soft_warnings}"
        dbg = get_debug_state(tp.page)
        smt = get_shadow_map_type(dbg)
        assert smt is not None, f"shadowMapType missing from __ROBOT_STUDIO_DEBUG__: {dbg!r}"
        if isinstance(smt, str):
            assert "PCFSoft" not in smt and "PCF" in smt, f"Expected PCFShadowMap, got {smt!r}"
        else:
            assert int(smt) == 1, f"Expected Three.PCFShadowMap (1), got {smt!r}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f5_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900, fresh_context=True)
    try:
        has_svg_icon = tp.page.evaluate(
            """() => {
                const links = Array.from(document.querySelectorAll('link[rel*="icon"]'));
                return links.some(l => (l.getAttribute('href') || '').startsWith('data:image/svg+xml'));
            }"""
        )
        assert has_svg_icon, "Missing inline SVG <link rel='icon'> in <head>"
        assert not tp.http_errors, f"HTTP errors detected (expected zero /favicon.ico 404): {tp.http_errors}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f5_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-quality", "high")
        assert get_quality(get_debug_state(p)) == "high"
        select_option_strict(p, "#sel-quality", "eco")
        assert get_quality(get_debug_state(p)) == "eco"
        select_option_strict(p, "#sel-quality", "high")
        assert get_quality(get_debug_state(p)) == "high"
        assert image_std_dev(capture_canvas_image(p)) > 5.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f5_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        p0 = get_pose(get_debug_state(p))
        x0, z0 = float(p0.get("x", 0)), float(p0.get("z", 0))
        keys_down(p, ["KeyW"])
        try:
            dist = 0.0
            deadline = time.monotonic() + 12  # wall clock, so the result does not depend on FPS
            while time.monotonic() < deadline:
                wait_frames(p, 2)
                p1 = get_pose(get_debug_state(p))
                dist = math.hypot(float(p1.get("x", 0)) - x0, float(p1.get("z", 0)) - z0)
                if dist > 400.0:
                    break
            assert dist > 400.0, f"Robot did not travel > 400mm while driving forward (dist={dist:.1f}mm)"
            assert image_std_dev(capture_canvas_image(p)) > 5.0
        finally:
            keys_up(p, ["KeyW"])
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f5_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        dbg = get_debug_state(tp.page)
        oled_txt = get_oled_text(dbg)
        assert "XIAOZHI SẴN SÀNG" in oled_txt.upper(), (
            f"Expected default OLED text 'XIAOZHI SẴN SÀNG', got {oled_txt!r}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f5_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        happy_chip = p.locator(".chip-btn", has_text=re.compile(r"vui", re.I)).first
        try:
            happy_chip.wait_for(state="visible", timeout=2500)
        except Exception as exc:
            raise AssertionError("Missing Vietnamese happy expression chip (.chip-btn containing 'Vui')") from exc
        happy_chip.click()
        wait_frames(p, 2)
        dbg_happy = get_debug_state(p)
        mood = get_oled_mood(dbg_happy)
        assert "happy" in mood.lower() or "vui" in mood.lower(), f"Expected happy OLED mood, got {mood!r}"

        require_locator(p, "#btn-estop").click()
        wait_frames(p, 2)
        dbg_stop = get_debug_state(p)
        oled_stop = get_oled_text(dbg_stop)
        badge_txt = require_locator(p, "#badge-mode").inner_text()
        assert "DỪNG KHẨN CẤP" in oled_stop.upper() or "DỪNG KHẨN CẤP" in badge_txt.upper(), (
            f"Expected Vietnamese 'DỪNG KHẨN CẤP' on E-Stop, got oled={oled_stop!r}, badge={badge_txt!r}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F6: Shell Inspection Modes & Per-Part Dimension Overlays (6 tests)
# ---------------------------------------------------------------------------


def t1_f6_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        require_locator(tp.page, "#sel-shell-mode")
        opts = tp.page.evaluate(
            """() => Array.from(document.querySelectorAll('#sel-shell-mode option')).map(o => ({
                value: o.value,
                text: (o.textContent || '').trim()
            }))"""
        )
        assert len(opts) == 4, f"Expected 4 shell modes, got {opts}"
        by_val = {o["value"]: o["text"] for o in opts}
        for val, label in SHELL_MODES.items():
            assert val in by_val, f"Missing shell mode option {val!r} in {opts}"
            assert label in by_val[val], f"Shell mode {val!r} label expected to contain {label!r}, got {by_val[val]!r}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f6_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        shots = {}
        for mode in ("solid", "xray", "cutaway", "skeleton"):
            select_option_strict(p, "#sel-shell-mode", mode)
            wait_frames(p, 3)
            assert get_shell_mode(get_debug_state(p)) == mode, f"Telemetry shellMode != {mode}"
            shots[mode] = capture_canvas_image(p)

        modes = list(shots.keys())
        for i in range(len(modes)):
            for j in range(i + 1, len(modes)):
                a, b = modes[i], modes[j]
                diff = pixel_diff_ratio(shots[a], shots[b])
                assert diff > 0.02, f"Shell modes {a!r} vs {b!r} visually indistinguishable (diff={diff:.2%})"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f6_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        img0 = capture_canvas_image(p)
        set_range_value(p, "#sl-explode", 60)
        val_txt = require_locator(p, "#val-explode").inner_text()
        assert "60" in val_txt, f"#val-explode expected '60 mm', got {val_txt!r}"
        wait_frames(p, 3)
        img60 = capture_canvas_image(p)
        diff = pixel_diff_ratio(img0, img60)
        assert diff > 0.03, f"Explode=60 vs Explode=0 visual diff too small ({diff:.2%})"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f6_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        chk = require_locator(p, "#chk-dims")
        assert chk.is_checked(), "#chk-dims must be checked by default"
        wait_frames(p, 2)
        visible_on = p.locator("#dim-labels .dim-tag:visible").count()
        assert visible_on >= 3, f"Expected >= 3 visible .dim-tag labels when #chk-dims checked, got {visible_on}"
        chk.uncheck()
        wait_frames(p, 2)
        visible_off = p.locator("#dim-labels .dim-tag:visible").count()
        assert visible_off == 0, f"Expected 0 visible .dim-tag labels when unchecked, got {visible_off}"
        chk.check()
        wait_frames(p, 2)
        visible_re = p.locator("#dim-labels .dim-tag:visible").count()
        assert visible_re >= 3, f"Expected >= 3 visible .dim-tag labels when re-checked, got {visible_re}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f6_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        details = {}
        for pid in ("esp32", "s3", "buck", "driver"):
            click_part_chip(p, pid)
            assert get_selected_part(get_debug_state(p)) == pid, f"selectedPart did not update to {pid!r}"
            details[pid] = require_locator(p, "#part-detail").inner_text().strip()
            assert len(details[pid]) > 20, f"#part-detail too short for {pid!r}"
        assert len(set(details.values())) == 4, "Each selected part must produce distinct #part-detail text"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f6_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        click_part_chip(p, "oled")
        img_before = capture_canvas_image(p)
        btn = require_locator(p, "#btn-focus-part")
        assert "Cận linh kiện" in btn.inner_text(), f"#btn-focus-part label mismatch: {btn.inner_text()!r}"
        btn.click()
        wait_frames(p, 8)
        img_after = capture_canvas_image(p)
        diff = pixel_diff_ratio(img_before, img_after)
        assert diff > 0.03, f"Camera focus on 'oled' did not visibly move view (diff={diff:.2%})"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F7: PC & Samsung Galaxy Tab S10 FE Multi-Touch + 100% Vietnamese UI (6 tests)
# ---------------------------------------------------------------------------


def t1_f7_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        content = tp.page.evaluate(
            "() => document.querySelector('meta[name=\"viewport\"]')?.getAttribute('content') || ''"
        )
        assert content, "Missing <meta name='viewport'>"
        assert "user-scalable=no" not in content.lower(), (
            f"<meta name='viewport'> must NOT contain user-scalable=no (got {content!r})"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f7_02(session: E2ESession, cfg: RunConfig) -> None:
    for vp in (PC_1440x900, TAB_PORTRAIT_720x1152, TAB_LANDSCAPE_1152x720):
        tp = session.open_page(cfg.target_url, vp)
        try:
            overflow = tp.page.evaluate(
                "() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })"
            )
            assert overflow["sw"] <= overflow["iw"], (
                f"Horizontal overflow on {vp['name']}: scrollWidth={overflow['sw']} > innerWidth={overflow['iw']}"
            )
            tp.assert_clean_runtime()
        finally:
            session.close_page(tp)


def t1_f7_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, TAB_PORTRAIT_720x1152)
    try:
        p = tp.page
        for sel in ("#btn-estop", '[data-rot="-1"]', '[data-rot="1"]'):
            box = get_bbox(p, sel)
            assert box["width"] >= 48 and box["height"] >= 48, (
                f"Touch target {sel} smaller than 48x48px: {box['width']}x{box['height']}"
            )
        jbox = get_bbox(p, "#touch-joystick")
        assert jbox["width"] >= 96 and jbox["height"] >= 96, (
            f"#touch-joystick smaller than 96x96px: {jbox['width']}x{jbox['height']}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f7_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, TAB_PORTRAIT_720x1152)
    try:
        p = tp.page
        get_debug_state(p)
        jbox = get_bbox(p, "#touch-joystick")
        touch = CdpMultiTouch(p)
        try:
            touch.touch_start(0, jbox["cx"], jbox["cy"])
            touch.touch_move(0, jbox["cx"], jbox["cy"] - max(36.0, jbox["height"] * 0.38))
            wait_frames(p, 3)
            ws = get_wheel_speeds(get_debug_state(p))
            for k in ("fl", "fr", "rl", "rr"):
                assert ws[k] > 0.5, f"Joystick upward drag expected {k} > 0.5, got {ws}"
            touch.touch_end(0)
            wait_frames(p, 3)
            ws0 = get_wheel_speeds(get_debug_state(p))
            for k in ("fl", "fr", "rl", "rr"):
                assert abs(ws0[k]) < 0.05, f"Joystick release failed to zero {k}: {ws0}"
        finally:
            touch.release_all()
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f7_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, TAB_PORTRAIT_720x1152)
    try:
        p = tp.page
        get_debug_state(p)
        ccw_box = get_bbox(p, '#touch-rotate [data-rot="-1"]')
        cw_box = get_bbox(p, '#touch-rotate [data-rot="1"]')
        touch = CdpMultiTouch(p)
        try:
            touch.touch_start(1, ccw_box["cx"], ccw_box["cy"])
            wait_frames(p, 3)
            ws_ccw = get_wheel_speeds(get_debug_state(p))
            assert ws_ccw["fl"] < -0.3 and ws_ccw["fr"] > 0.3 and ws_ccw["rl"] < -0.3 and ws_ccw["rr"] > 0.3, (
                f"Touch [data-rot='-1'] CCW wrong: {ws_ccw}"
            )
            touch.touch_end(1)
            wait_frames(p, 2)

            touch.touch_start(2, cw_box["cx"], cw_box["cy"])
            wait_frames(p, 3)
            ws_cw = get_wheel_speeds(get_debug_state(p))
            assert ws_cw["fl"] > 0.3 and ws_cw["fr"] < -0.3 and ws_cw["rl"] > 0.3 and ws_cw["rr"] < -0.3, (
                f"Touch [data-rot='1'] CW wrong: {ws_cw}"
            )
            touch.touch_end(2)
        finally:
            touch.release_all()
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f7_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        full_dom_text = p.evaluate(
            """() => {
                const body = document.body.innerText || '';
                const opts = Array.from(document.querySelectorAll('option')).map(o => o.textContent).join(' ');
                return body + ' ' + opts;
            }"""
        )
        oled_txt = get_oled_text(get_debug_state(p))
        combined = f"{full_dom_text} {oled_txt}"
        for req in REQUIRED_VIETNAMESE_STRINGS:
            assert req in combined, f"Missing required Vietnamese string {req!r} in UI/OLED"
        for banned in BANNED_ENGLISH_STRINGS:
            assert banned not in combined, f"Banned legacy English string {banned!r} still present in UI/OLED"
        estop_txt = require_locator(p, "#btn-estop").inner_text().strip()
        assert estop_txt != "STOP" and "DỪNG KHẨN CẤP" in estop_txt, (
            f"#btn-estop must be Vietnamese 'DỪNG KHẨN CẤP', got {estop_txt!r}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F8: Reproducible Single-File HTML Build & Vietnamese Mechanical Docs (6 tests)
# ---------------------------------------------------------------------------


def t1_f8_01(session: E2ESession, cfg: RunConfig) -> None:
    assert os.path.isfile(SINGLE_HTML_PATH), f"Missing single-file HTML bundle: {SINGLE_HTML_PATH}"
    size = os.path.getsize(SINGLE_HTML_PATH)
    assert size > 400_000, f"Single-file HTML unexpectedly small ({size} bytes)"
    with open(SINGLE_HTML_PATH, "r", encoding="utf-8") as fh:
        html = fh.read()
    assert not re.search(r'<script[^>]+src=["\']', html, re.I), "Single-file HTML contains external <script src=...>"
    assert not re.search(r'<link[^>]+rel=["\']stylesheet["\'][^>]+href=["\']', html, re.I), (
        "Single-file HTML contains external <link rel='stylesheet' href=...>"
    )


def t1_f8_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, PC_1440x900)
    try:
        img = capture_canvas_image(tp.page)
        assert image_std_dev(img) > 5.0, "file:// single-file HTML rendered blank canvas"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f8_03(session: E2ESession, cfg: RunConfig) -> None:
    tp_http = session.open_page(cfg.http_url, PC_1440x900)
    try:
        d_http = get_debug_state(tp_http.page)
        dims_http = get_dims(d_http)
        val_http = get_validation(d_http)
        hud_http = require_locator(tp_http.page, "#hud-dims").inner_text().strip()
        chips_http = len(get_part_chips_info(tp_http.page))
        tp_http.assert_clean_runtime()
    finally:
        session.close_page(tp_http)

    tp_file = session.open_page(cfg.file_url, PC_1440x900)
    try:
        d_file = get_debug_state(tp_file.page)
        dims_file = get_dims(d_file)
        val_file = get_validation(d_file)
        hud_file = require_locator(tp_file.page, "#hud-dims").inner_text().strip()
        chips_file = len(get_part_chips_info(tp_file.page))
        assert dims_file == dims_http, f"dims mismatch HTTP vs file://: {dims_http} != {dims_file}"
        assert val_file["valid"] == val_http["valid"], "validation.valid mismatch HTTP vs file://"
        assert chips_file == chips_http, f"chip count mismatch HTTP={chips_http} vs file://={chips_file}"
        assert hud_file == hud_http, f"#hud-dims mismatch HTTP={hud_http!r} vs file://={hud_file!r}"
        tp_file.assert_clean_runtime()
    finally:
        session.close_page(tp_file)


def t1_f8_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, PC_1440x900)
    try:
        p = tp.page
        img0 = capture_canvas_image(p)
        select_option_strict(p, "#sel-wheel", "80")
        set_range_value(p, "#sl-len", 250)
        select_option_strict(p, "#sel-shell-mode", "xray")
        dims = get_dims(get_debug_state(p))
        assert dims.get("wheelR") == 40 and dims.get("len") == 250
        assert get_shell_mode(get_debug_state(p)) == "xray"
        img1 = capture_canvas_image(p)
        assert pixel_diff_ratio(img0, img1) > 0.03, "Interactive updates on file:// did not update canvas"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f8_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, PC_1440x900)
    try:
        select_option_strict(tp.page, "#sel-wheel", "80")
        set_range_value(tp.page, "#sl-explode", 40)
        assert not tp.external_requests, f"Offline file:// made external network calls: {tp.external_requests}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t1_f8_06(session: E2ESession, cfg: RunConfig) -> None:
    assert os.path.isfile(DOCS_MD_PATH), f"Missing Vietnamese mechanical docs: {DOCS_MD_PATH}"
    size = os.path.getsize(DOCS_MD_PATH)
    assert size > 4000, f"Documentation file too small ({size} bytes)"
    with open(DOCS_MD_PATH, "r", encoding="utf-8") as fh:
        doc = fh.read()
    assert any(ch in doc for ch in "ăâđêôơưĂÂĐÊÔƠƯ"), "Documentation does not appear to be in Vietnamese"
    assert ("0.3" in doc or "0.4" in doc) and ("2.8" in doc or "3.0" in doc), (
        "Documentation missing FDM tolerance (0.3/0.4mm) or wall thickness (2.8/3.0mm)"
    )
    missing = [tok for tok in DOCS_REQUIRED_TOKENS if tok.lower() not in doc.lower()]
    assert not missing, f"Documentation missing required hardware/dimension tokens: {missing}"


TIER1_TESTS: list[TestCase] = [
    # F1
    TestCase("T1-F1-01", 1, "F1", "Default Ø60 enclosure dimensions & HUD", t1_f1_01),
    TestCase("T1-F1-02", 1, "F1", "Ø80 JGA25-370 kit switch dimensions", t1_f1_02),
    TestCase("T1-F1-03", 1, "F1", "Chassis length slider updates dims & wheelbase", t1_f1_03),
    TestCase("T1-F1-04", 1, "F1", "FDM wall thickness, tolerance & visor tilt specs", t1_f1_04),
    TestCase("T1-F1-05", 1, "F1", "Part chips contain shell + all 10 hardware modules", t1_f1_05),
    TestCase("T1-F1-06", 1, "F1", "Battery & ESP32-S3 Vietnamese details & dims", t1_f1_06),
    # F2
    TestCase("T1-F2-01", 1, "F2", "Default Ø60 len=220 collision-free validation", t1_f2_01),
    TestCase("T1-F2-02", 1, "F2", "Ø80 len=220 valid with >=7mm wheel-sidewall gap", t1_f2_02),
    TestCase("T1-F2-03", 1, "F2", "Positive clearances & >=12mm RF keepout", t1_f2_03),
    TestCase("T1-F2-04", 1, "F2", "Mecanum roller spec text consistency", t1_f2_04),
    TestCase("T1-F2-05", 1, "F2", "Parameterized 3D wire toggle updates canvas", t1_f2_05),
    TestCase("T1-F2-06", 1, "F2", "Acoustic pod, 10° OLED & flush HC-SR04 specs", t1_f2_06),
    # F3
    TestCase("T1-F3-01", 1, "F3", "Live Vietnamese #specs-layout clearance report", t1_f3_01),
    TestCase("T1-F3-02", 1, "F3", "Forward (W) Mecanum kinematics & PWM", t1_f3_02),
    TestCase("T1-F3-03", 1, "F3", "Backward (S) Mecanum kinematics & PWM", t1_f3_03),
    TestCase("T1-F3-04", 1, "F3", "Strafe Right (D) & Left (A) Mecanum signs", t1_f3_04),
    TestCase("T1-F3-05", 1, "F3", "Rotate CW (E) & CCW (Q) Mecanum signs", t1_f3_05),
    TestCase("T1-F3-06", 1, "F3", "E-Stop button zeroes active wheel speeds & PWM", t1_f3_06),
    # F4
    TestCase("T1-F4-01", 1, "F4", "Default iso solid game-shell non-blank WebGL render", t1_f4_01),
    TestCase("T1-F4-02", 1, "F4", "Front solid view shows orange visor & cyan LED", t1_f4_02),
    TestCase("T1-F4-03", 1, "F4", "Top camera preset distinct from front view", t1_f4_03),
    TestCase("T1-F4-04", 1, "F4", "Side camera preset distinct from top and iso", t1_f4_04),
    TestCase("T1-F4-05", 1, "F4", "Solid shell vs skeleton frame visual difference", t1_f4_05),
    TestCase("T1-F4-06", 1, "F4", "Ø60 vs Ø80 visual stance change in solid mode", t1_f4_06),
    # F5
    TestCase("T1-F5-01", 1, "F5", "PCFShadowMap active with zero PCFSoftShadowMap warning", t1_f5_01),
    TestCase("T1-F5-02", 1, "F5", "Inline SVG favicon present & zero 404s", t1_f5_02),
    TestCase("T1-F5-03", 1, "F5", "Quality mode High (Cao) <-> Eco (Tiết kiệm) toggle", t1_f5_03),
    TestCase("T1-F5-04", 1, "F5", "Long drive >400mm keeps shadow tracking clean", t1_f5_04),
    TestCase("T1-F5-05", 1, "F5", "Initial OLED displays XIAOZHI SẴN SÀNG", t1_f5_05),
    TestCase("T1-F5-06", 1, "F5", "Happy chip & E-Stop alert OLED state transitions", t1_f5_06),
    # F6
    TestCase("T1-F6-01", 1, "F6", "#sel-shell-mode exposes all 4 Vietnamese modes", t1_f6_01),
    TestCase("T1-F6-02", 1, "F6", "All 4 shell modes produce distinct 3D renders", t1_f6_02),
    TestCase("T1-F6-03", 1, "F6", "Exploded view slider 60mm updates label & canvas", t1_f6_03),
    TestCase("T1-F6-04", 1, "F6", "#chk-dims toggles projected .dim-tag labels", t1_f6_04),
    TestCase("T1-F6-05", 1, "F6", "Selecting esp32/s3/buck/driver updates #part-detail", t1_f6_05),
    TestCase("T1-F6-06", 1, "F6", "#btn-focus-part smoothly zooms onto selected part", t1_f6_06),
    # F7
    TestCase("T1-F7-01", 1, "F7", "Viewport meta allows zoom (no user-scalable=no)", t1_f7_01),
    TestCase("T1-F7-02", 1, "F7", "Zero horizontal overflow on PC & Tab S10 FE", t1_f7_02),
    TestCase("T1-F7-03", 1, "F7", "Touch target >=48px & joystick >=96px on tablet", t1_f7_03),
    TestCase("T1-F7-04", 1, "F7", "CDP touch drag on #touch-joystick drives forward", t1_f7_04),
    TestCase("T1-F7-05", 1, "F7", "CDP touch on #touch-rotate [data-rot=-1|1] rotates", t1_f7_05),
    TestCase("T1-F7-06", 1, "F7", "100% Vietnamese UI & zero banned English strings", t1_f7_06),
    # F8
    TestCase("T1-F8-01", 1, "F8", "Single-file HTML exists (>400KB) & self-contained", t1_f8_01),
    TestCase("T1-F8-02", 1, "F8", "file:// single-file HTML renders WebGL cleanly", t1_f8_02),
    TestCase("T1-F8-03", 1, "F8", "HTTP vs file:// initial telemetry & DOM parity", t1_f8_03),
    TestCase("T1-F8-04", 1, "F8", "Controls update state & canvas on offline file://", t1_f8_04),
    TestCase("T1-F8-05", 1, "F8", "Zero external HTTP/HTTPS requests on file://", t1_f8_05),
    TestCase("T1-F8-06", 1, "F8", "Vietnamese mechanical design docs complete", t1_f8_06),
]
