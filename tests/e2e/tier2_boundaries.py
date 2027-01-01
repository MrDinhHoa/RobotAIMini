"""Tier 2: Boundary Value Analysis, Edge Cases & Error Handling Tests (44 tests; >= 5 per Feature F1–F8)."""

from __future__ import annotations

import math
import re

from .config import (
    LEN_MAX,
    LEN_MIN,
    LEN_STEP,
    MOBILE_390x844,
    PC_1440x900,
    REQUIRED_PART_IDS,
    SINGLE_HTML_PATH,
    TAB_PORTRAIT_720x1152,
    WHEEL_80_SPEC,
)
from .harness import (
    CdpMultiTouch,
    E2ESession,
    capture_canvas_image,
    click_part_chip,
    get_bbox,
    get_debug_state,
    get_dims,
    get_fps,
    get_oled_text,
    get_part_chips_info,
    get_pose,
    get_quality,
    get_selected_part,
    get_shell_mode,
    get_validation,
    get_wheel_speeds,
    image_std_dev,
    keys_down,
    keys_up,
    pixel_diff_ratio,
    read_pwm_values,
    require_locator,
    run_ai_command,
    select_option_strict,
    set_range_value,
    wait_frames,
    wait_ready,
)
from .tier1_features import RunConfig, TestCase


# ---------------------------------------------------------------------------
# F1 Boundaries (6 tests)
# ---------------------------------------------------------------------------


def t2_f1_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        set_range_value(p, "#sl-len", LEN_MIN)
        assert "180" in require_locator(p, "#val-len").inner_text()
        dims = get_dims(get_debug_state(p))
        assert dims.get("len") == 180
        for k, v in dims.items():
            if isinstance(v, (int, float)) and not isinstance(v, bool):
                assert math.isfinite(float(v)) and float(v) > 0, f"dims[{k!r}] invalid at len=180: {v!r}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f1_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        wb_default = get_dims(get_debug_state(p)).get("wheelbase", 0)
        set_range_value(p, "#sl-len", LEN_MAX)
        assert "280" in require_locator(p, "#val-len").inner_text()
        dims = get_dims(get_debug_state(p))
        assert dims.get("len") == 280
        assert dims.get("wheelbase", 0) > wb_default
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f1_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        for val in ("80", "60", "80", "60", "80"):
            select_option_strict(p, "#sel-wheel", val)
        dims = get_dims(get_debug_state(p))
        assert dims.get("wheelR") == WHEEL_80_SPEC["wheelR"]
        assert dims.get("wheelW") == WHEEL_80_SPEC["wheelW"]
        gc = float(dims.get("groundClearance", -1))
        assert WHEEL_80_SPEC["groundClearance"][0] <= gc <= WHEEL_80_SPEC["groundClearance"][1], (
            f"Unexpected groundClearance after rapid wheel switching: {gc}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f1_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        dims = get_dims(get_debug_state(tp.page))
        cav = dims.get("internalCavity")
        assert isinstance(cav, dict), f"dims.internalCavity missing: {dims!r}"
        wt = float(dims.get("wallThickness", 0))
        assert wt > 0
        dl = float(dims["len"]) - float(cav["l"])
        dw = float(dims["bodyW"]) - float(cav["w"])
        assert wt * 1.5 <= dl <= wt * 4.5, f"Unexpected cavity length delta {dl:.2f} vs wallThickness {wt}"
        assert wt * 1.5 <= dw <= wt * 4.5, f"Unexpected cavity width delta {dw:.2f} vs wallThickness {wt}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f1_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        for length in range(LEN_MIN, LEN_MAX + 1, LEN_STEP):
            set_range_value(p, "#sl-len", length)
            dims = get_dims(get_debug_state(p))
            assert dims.get("len") == length, f"Expected dims.len={length}, got {dims.get('len')!r}"
            hud = require_locator(p, "#hud-dims").inner_text()
            assert "NaN" not in hud and "undefined" not in hud and str(length) in hud, (
                f"Corrupt #hud-dims at len={length}: {hud!r}"
            )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f1_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        chips = get_part_chips_info(p)
        assert len(chips) >= 2
        for idx in (0, len(chips) - 1):
            p.locator("#part-chips button").nth(idx).click()
            wait_frames(p, 2)
            txt = require_locator(p, "#part-detail").inner_text().strip()
            assert len(txt) > 15 and re.search(r"\d+", txt), f"Invalid #part-detail for chip index {idx}: {txt!r}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F2 Boundaries (6 tests)
# ---------------------------------------------------------------------------


def t2_f2_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-wheel", "80")
        set_range_value(p, "#sl-len", 180)
        val = get_validation(get_debug_state(p))
        for k, v in val["clearances"].items():
            assert isinstance(v, (int, float)) and math.isfinite(float(v)), f"Non-finite clearance {k}: {v!r}"
        layout_txt = require_locator(p, "#specs-layout").inner_text().strip()
        assert len(layout_txt) > 15 and "NaN" not in layout_txt and "undefined" not in layout_txt
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f2_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-wheel", "60")
        set_range_value(p, "#sl-len", 280)
        val = get_validation(get_debug_state(p))
        assert val["valid"] is True, f"len=280 Ø60 must be valid, got {val['warnings']}"
        assert require_locator(p, "#chk-wires").is_checked()
        assert image_std_dev(capture_canvas_image(p)) > 5.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f2_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        chk = require_locator(p, "#chk-wires")
        assert chk.is_checked()
        set_range_value(p, "#sl-explode", 95)
        wait_frames(p, 3)
        assert chk.is_checked()
        assert image_std_dev(capture_canvas_image(p)) > 5.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f2_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        click_part_chip(p, "shell")
        txt_shell = require_locator(p, "#part-detail").inner_text().strip()
        click_part_chip(p, "chassis")
        txt_chassis = require_locator(p, "#part-detail").inner_text().strip()
        assert txt_shell and txt_chassis and txt_shell != txt_chassis, (
            "shell and chassis must have distinct #part-detail descriptions"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f2_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        val = get_validation(get_debug_state(tp.page))
        clearances = val["clearances"]
        assert clearances, "validation.clearances empty"
        for k, v in clearances.items():
            if any(tok in k.lower() for tok in ("hc", "sonar", "oled", "visor", "front")):
                assert float(v) >= 0, f"Negative front/visor clearance {k}={v}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f2_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        for length in (180, 280):
            set_range_value(p, "#sl-len", length)
            cl = get_validation(get_debug_state(p))["clearances"]
            rf_vals = [
                float(v)
                for k, v in cl.items()
                if k.lower().startswith("rf") or "keepout" in k.lower()
            ]
            assert rf_vals and all(math.isfinite(x) and x > 0 for x in rf_vals), (
                f"Expected positive finite RF keepout clearance at len={length}, got {cl}"
            )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F3 Boundaries (6 tests)
# ---------------------------------------------------------------------------


def t2_f3_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        keys_down(p, ["KeyW", "KeyA"])
        try:
            wait_frames(p, 3)
            ws = get_wheel_speeds(get_debug_state(p))
            assert ws["fr"] > 0.7 and ws["rl"] > 0.7, f"Diagonal FL expected FR,RL > 0.7: {ws}"
            assert abs(ws["fl"]) < 0.1 and abs(ws["rr"]) < 0.1, f"Diagonal FL expected FL,RR ~0: {ws}"
        finally:
            keys_up(p, ["KeyW", "KeyA"])
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f3_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        keys_down(p, ["KeyW", "KeyD"])
        try:
            wait_frames(p, 3)
            ws = get_wheel_speeds(get_debug_state(p))
            assert ws["fl"] > 0.7 and ws["rr"] > 0.7, f"Diagonal FR expected FL,RR > 0.7: {ws}"
            assert abs(ws["fr"]) < 0.1 and abs(ws["rl"]) < 0.1, f"Diagonal FR expected FR,RL ~0: {ws}"
        finally:
            keys_up(p, ["KeyW", "KeyD"])
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f3_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        keys_down(p, ["KeyW", "KeyD", "KeyE"])
        try:
            wait_frames(p, 3)
            ws = get_wheel_speeds(get_debug_state(p))
            peak = max(abs(v) for v in ws.values())
            assert peak <= 1.0001, f"Combined W+D+E exceeded normalization bound 1.0: peak={peak}, ws={ws}"
            assert peak > 0.5, f"Combined W+D+E produced unexpectedly near-zero drive: {ws}"
        finally:
            keys_up(p, ["KeyW", "KeyD", "KeyE"])
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f3_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        for cmd in ("", "   "):
            run_ai_command(p, cmd)
            ws = get_wheel_speeds(get_debug_state(p))
            assert all(abs(v) < 1e-4 for v in ws.values()), f"Empty AI command moved wheels: {ws}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f3_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        run_ai_command(p, "lệnh xyz không tồn tại 99999 !@#")
        ws = get_wheel_speeds(get_debug_state(p))
        assert all(math.isfinite(v) and abs(v) <= 1.0001 for v in ws.values())
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f3_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        estop = require_locator(p, "#btn-estop")
        estop.click()
        estop.click()
        wait_frames(p, 2)
        ws_stop = get_wheel_speeds(get_debug_state(p))
        assert all(abs(v) < 1e-4 for v in ws_stop.values())

        require_locator(p, "#btn-reset").click()
        wait_frames(p, 2)
        pose = get_pose(get_debug_state(p))
        assert abs(float(pose.get("x", 999))) < 1.0 and abs(float(pose.get("z", 999))) < 1.0, (
            f"#btn-reset did not restore (0,0): {pose}"
        )
        keys_down(p, ["KeyW"])
        try:
            wait_frames(p, 3)
            ws_go = get_wheel_speeds(get_debug_state(p))
            assert ws_go["fl"] > 0.7 and ws_go["rr"] > 0.7, f"KeyW failed to drive after #btn-reset: {ws_go}"
        finally:
            keys_up(p, ["KeyW"])
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F4 Boundaries (5 tests)
# ---------------------------------------------------------------------------


def t2_f4_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        img_s1 = capture_canvas_image(p)
        select_option_strict(p, "#sel-shell-mode", "skeleton")
        img_skel = capture_canvas_image(p)
        select_option_strict(p, "#sel-shell-mode", "solid")
        img_s2 = capture_canvas_image(p)
        assert pixel_diff_ratio(img_s1, img_skel) > 0.05
        rt_diff = pixel_diff_ratio(img_s1, img_s2)
        assert rt_diff < 0.04, f"solid->skeleton->solid round-trip differed too much ({rt_diff:.2%})"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f4_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        set_range_value(p, "#sl-len", 180)
        img180 = capture_canvas_image(p)
        set_range_value(p, "#sl-len", 280)
        img280 = capture_canvas_image(p)
        assert image_std_dev(img180) > 5.0 and image_std_dev(img280) > 5.0
        assert pixel_diff_ratio(img180, img280) > 0.01
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f4_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        require_locator(p, '[data-cam="front"]').click()
        wait_frames(p, 5)
        img0 = capture_canvas_image(p)
        set_range_value(p, "#sl-explode", 95)
        wait_frames(p, 3)
        img95 = capture_canvas_image(p)
        assert image_std_dev(img95) > 5.0
        assert pixel_diff_ratio(img0, img95) > 0.03
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f4_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        img0 = capture_canvas_image(p)
        keys_down(p, ["KeyE"])
        try:
            wait_frames(p, 4)
        finally:
            keys_up(p, ["KeyE"])
        wait_frames(p, 2)
        img1 = capture_canvas_image(p)
        assert pixel_diff_ratio(img0, img1) > 0.02, "Rotating robot with E key did not visually rotate model"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f4_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        click_part_chip(p, "battery")
        box = get_bbox(p, "#gl-canvas")
        p.mouse.click(box["cx"], box["cy"])
        wait_frames(p, 3)
        sel = get_selected_part(get_debug_state(p))
        assert sel in REQUIRED_PART_IDS, f"Canvas click selected invalid part: {sel!r}"
        assert len(require_locator(p, "#part-detail").inner_text().strip()) > 15
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F5 Boundaries (5 tests)
# ---------------------------------------------------------------------------


def t2_f5_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        keys_down(p, ["KeyS", "KeyA"])
        try:
            for _ in range(14):
                wait_frames(p, 2)
        finally:
            keys_up(p, ["KeyS", "KeyA"])
        pose = get_pose(get_debug_state(p))
        px, pz = float(pose.get("x", 0)), float(pose.get("z", 0))
        assert math.isfinite(px) and math.isfinite(pz)
        assert abs(px) <= 1105.0 and abs(pz) <= 1105.0, f"Robot escaped arena bounds: x={px}, z={pz}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f5_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-quality", "eco")
        assert get_quality(get_debug_state(p)) == "eco"
        keys_down(p, ["KeyW"])
        try:
            wait_frames(p, 2)
            require_locator(p, "#btn-estop").click()
            wait_frames(p, 2)
        finally:
            keys_up(p, ["KeyW"])
        ws = get_wheel_speeds(get_debug_state(p))
        assert all(abs(v) < 1e-4 for v in ws.values())
        assert "DỪNG KHẨN CẤP" in get_oled_text(get_debug_state(p)).upper()
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f5_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        p.wait_for_timeout(4000)
        wait_frames(p, 2)
        fps = get_fps(get_debug_state(p))
        assert fps > 0, f"Expected positive FPS during idle blink cycle, got {fps}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f5_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        for cmd in ("tiến tới 2 giây", "Trượt sang phải 2 giây", "Xoay tròn tại chỗ"):
            require_locator(p, "#cmd-input").fill(cmd)
            require_locator(p, "#btn-send").click()
        wait_frames(p, 3)
        ws = get_wheel_speeds(get_debug_state(p))
        assert all(math.isfinite(v) and abs(v) <= 1.0001 for v in ws.values())
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f5_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        tp.page.wait_for_timeout(1000)
        wait_frames(tp.page, 2)
        fps = get_fps(get_debug_state(tp.page))
        assert math.isfinite(fps) and fps > 0, f"Expected finite FPS > 0, got {fps!r}"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F6 Boundaries (6 tests)
# ---------------------------------------------------------------------------


def t2_f6_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        set_range_value(p, "#sl-explode", 0)
        assert "0" in require_locator(p, "#val-explode").inner_text()
        set_range_value(p, "#sl-explode", 95)
        assert "95" in require_locator(p, "#val-explode").inner_text()
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f6_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "xray")
        set_range_value(p, "#sl-explode", 95)
        wait_frames(p, 3)
        assert get_shell_mode(get_debug_state(p)) == "xray"
        assert image_std_dev(capture_canvas_image(p)) > 5.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f6_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "skeleton")
        chk = require_locator(p, "#chk-dims")
        if chk.is_checked():
            chk.uncheck()
        wait_frames(p, 2)
        assert p.locator("#dim-labels .dim-tag:visible").count() == 0
        assert get_shell_mode(get_debug_state(p)) == "skeleton"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f6_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        click_part_chip(p, "battery")
        assert get_selected_part(get_debug_state(p)) == "battery"
        box = get_bbox(p, "#gl-canvas")
        img0 = capture_canvas_image(p)
        p.mouse.move(box["cx"], box["cy"])
        p.mouse.down()
        p.mouse.move(box["cx"] + 70, box["cy"] - 35, steps=6)
        p.mouse.up()
        wait_frames(p, 3)
        img1 = capture_canvas_image(p)
        assert pixel_diff_ratio(img0, img1) > 0.02, "Orbit drag did not move camera"
        assert get_selected_part(get_debug_state(p)) == "battery", (
            "Orbit drag accidentally triggered 3D tap selection"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f6_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        box = get_bbox(p, "#gl-canvas")
        p.mouse.move(box["cx"], box["cy"])
        p.mouse.down()
        p.mouse.up()
        wait_frames(p, 2)
        sel = get_selected_part(get_debug_state(p))
        assert sel in REQUIRED_PART_IDS, f"Tap did not select valid part: {sel!r}"
        # Confirm orbit controls still work after tap
        img0 = capture_canvas_image(p)
        p.mouse.move(box["cx"] - 40, box["cy"])
        p.mouse.down()
        p.mouse.move(box["cx"] + 50, box["cy"] + 25, steps=5)
        p.mouse.up()
        wait_frames(p, 3)
        assert pixel_diff_ratio(img0, capture_canvas_image(p)) > 0.02
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f6_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        focus_btn = require_locator(p, "#btn-focus-part")
        click_part_chip(p, "battery")
        focus_btn.click()
        wait_frames(p, 7)
        img_bat = capture_canvas_image(p)

        click_part_chip(p, "audio")
        focus_btn.click()
        wait_frames(p, 7)
        img_aud = capture_canvas_image(p)
        assert pixel_diff_ratio(img_bat, img_aud) > 0.02, "Focusing battery vs audio produced identical views"

        require_locator(p, '[data-cam="iso"]').click()
        wait_frames(p, 7)
        img_iso = capture_canvas_image(p)
        assert pixel_diff_ratio(img_aud, img_iso) > 0.02, "Returning to [data-cam='iso'] failed to change view"
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F7 Boundaries (5 tests)
# ---------------------------------------------------------------------------


def t2_f7_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, MOBILE_390x844)
    try:
        p = tp.page
        ov = p.evaluate("() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })")
        assert ov["sw"] <= ov["iw"], f"Horizontal overflow on 390x844: {ov}"
        cbox = get_bbox(p, "#gl-canvas")
        assert cbox["width"] >= 280 and cbox["height"] >= 200
        # App layout: the picture reaches from the tools to the tabs in every view, upright and sideways
        for size in ({"width": 390, "height": 844}, {"width": 800, "height": 340}):
            p.set_viewport_size(size)
            p.wait_for_timeout(400)
            for view in ("explode", "build", "wiring", "schematic", "robot"):
                p.click(f'button[data-view="{view}"]')
                p.wait_for_timeout(200)
                wrap = get_bbox(p, "#canvas-wrap")
                tabs = get_bbox(p, ".view-tabs")
                bottom = tabs["y"] if size["width"] < size["height"] else size["height"]
                assert abs(wrap["y"] + wrap["height"] - bottom) <= 1, f"{size} {view}: {wrap} {tabs}"
                assert wrap["height"] >= size["height"] * 0.75, f"{size} {view}: {wrap}"
                p.click("#btn-panel")
                side = get_bbox(p, ".sidebar")
                small = get_bbox(p, "#canvas-wrap")
                assert side["height"] > 150 and side["width"] > 300
                assert small["width"] * small["height"] < wrap["width"] * wrap["height"] * 0.7, "Panel covers the picture"
                p.click("#btn-panel")
        p.click('button[data-view="schematic"]')
        p.locator('#schematic [data-part="bms"] rect.body').click(position={"x": 12, "y": 12})
        assert p.locator("#part-card").is_visible(), "Panel did not open for the chosen part"
        ov = p.evaluate("() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })")
        assert ov["sw"] <= ov["iw"], ov
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f7_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, TAB_PORTRAIT_720x1152)
    try:
        p = tp.page
        get_debug_state(p)
        jbox = get_bbox(p, "#touch-joystick")
        touch = CdpMultiTouch(p)
        try:
            touch.touch_start(0, jbox["cx"], jbox["cy"])
            touch.touch_move(0, jbox["cx"] + 200.0, jbox["cy"])
            wait_frames(p, 3)
            ws = get_wheel_speeds(get_debug_state(p))
            assert max(abs(v) for v in ws.values()) <= 1.0001, f"Joystick out-of-bounds exceeded clamp: {ws}"
            assert ws["fl"] > 0.5 and ws["fr"] < -0.5 and ws["rl"] < -0.5 and ws["rr"] > 0.5, (
                f"Clamped right drag did not produce right strafe: {ws}"
            )
            touch.touch_end(0)
        finally:
            touch.release_all()
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f7_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, TAB_PORTRAIT_720x1152)
    try:
        p = tp.page
        get_debug_state(p)
        jbox = get_bbox(p, "#touch-joystick")
        cw_box = get_bbox(p, '#touch-rotate [data-rot="1"]')
        touch = CdpMultiTouch(p)
        try:
            # Finger 0: strafe right on joystick
            touch.touch_start(0, jbox["cx"], jbox["cy"])
            touch.touch_move(0, jbox["cx"] + max(36.0, jbox["width"] * 0.38), jbox["cy"])
            wait_frames(p, 3)
            ws_strafe = get_wheel_speeds(get_debug_state(p))
            assert ws_strafe["fl"] > 0.5 and ws_strafe["rl"] < -0.5, f"Initial strafe failed: {ws_strafe}"

            # Finger 1: add CW rotation simultaneously
            touch.touch_start(1, cw_box["cx"], cw_box["cy"])
            wait_frames(p, 3)
            ws_both = get_wheel_speeds(get_debug_state(p))
            # Strafe right (+vx) + CW (+w) keeps fl>0, fr<0, and pushes rl upward (toward >=0) & rr downward
            assert ws_both["fl"] > 0.3 and ws_both["fr"] < -0.3, f"Combined strafe+CW lost strafe: {ws_both}"
            assert ws_both["rl"] > ws_strafe["rl"] + 0.25 and ws_both["rr"] < ws_strafe["rr"] - 0.25, (
                f"Combined finger 1 did not add CW rotation: strafe={ws_strafe}, both={ws_both}"
            )

            # Release ONLY finger 1; finger 0 strafe must remain active!
            touch.touch_end(1)
            wait_frames(p, 3)
            ws_after = get_wheel_speeds(get_debug_state(p))
            assert ws_after["fl"] > 0.5 and ws_after["fr"] < -0.5 and ws_after["rl"] < -0.5 and ws_after["rr"] > 0.5, (
                f"Releasing rotate finger 1 cancelled joystick finger 0 strafe: {ws_after}"
            )

            touch.touch_end(0)
            wait_frames(p, 3)
            ws_zero = get_wheel_speeds(get_debug_state(p))
            assert all(abs(v) < 0.05 for v in ws_zero.values()), f"After releasing both fingers speeds != 0: {ws_zero}"
        finally:
            touch.release_all()
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f7_04(session: E2ESession, cfg: RunConfig) -> None:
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
            ws_active = get_wheel_speeds(get_debug_state(p))
            assert ws_active["fl"] > 0.5
            touch.touch_cancel()
            wait_frames(p, 3)
            ws_cancelled = get_wheel_speeds(get_debug_state(p))
            assert all(abs(v) < 0.05 for v in ws_cancelled.values()), (
                f"pointercancel left joystick stuck: {ws_cancelled}"
            )
        finally:
            touch.release_all()
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f7_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        chips = p.evaluate(
            """() => Array.from(document.querySelectorAll('.chip-btn')).map(b => ({
                text: (b.textContent || '').trim(),
                cmd: b.getAttribute('data-cmd') || ''
            }))"""
        )
        assert len(chips) >= 4, f"Expected >= 4 AI preset .chip-btn elements, got {chips}"
        for c in chips:
            assert c["cmd"] not in ("math 15+27", "happy"), (
                f"Legacy English data-cmd {c['cmd']!r} must be localized to Vietnamese"
            )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


# ---------------------------------------------------------------------------
# F8 Boundaries (5 tests)
# ---------------------------------------------------------------------------


def t2_f8_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url + "#test", PC_1440x900)
    try:
        dims = get_dims(get_debug_state(tp.page))
        assert dims.get("len") == 220
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f8_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        keys_down(p, ["KeyW"])
        try:
            wait_frames(p, 3)
            require_locator(p, "#btn-estop").click()
            wait_frames(p, 2)
        finally:
            keys_up(p, ["KeyW"])
        pwm = read_pwm_values(p)
        assert all(v == 0 for v in pwm.values()), f"file:// E-Stop did not zero PWM: {pwm}"
        require_locator(p, "#btn-reset").click()
        wait_frames(p, 2)
        pose = get_pose(get_debug_state(p))
        assert abs(float(pose.get("x", 99))) < 1.0 and abs(float(pose.get("z", 99))) < 1.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f8_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "xray")
        click_part_chip(p, "s3")
        require_locator(p, "#btn-focus-part").click()
        wait_frames(p, 6)
        assert get_shell_mode(get_debug_state(p)) == "xray"
        assert image_std_dev(capture_canvas_image(p)) > 5.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t2_f8_04(session: E2ESession, cfg: RunConfig) -> None:
    with open(SINGLE_HTML_PATH, "r", encoding="utf-8") as fh:
        html = fh.read()
    styles = re.findall(r"<style[^>]*>(.*?)</style>", html, flags=re.S | re.I)
    scripts = re.findall(r"<script[^>]*>(.*?)</script>", html, flags=re.S | re.I)
    style_bytes = sum(len(s.encode("utf-8")) for s in styles)
    script_bytes = sum(len(s.encode("utf-8")) for s in scripts)
    assert style_bytes > 2000, f"Inline <style> too small ({style_bytes} bytes)"
    assert script_bytes > 400_000, f"Inline <script> too small ({script_bytes} bytes)"
    assert "/src/main.js" not in html and "/src/style.css" not in html, (
        "Single-file HTML still references /src/ assets"
    )


def t2_f8_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, PC_1440x900)
    try:
        p = tp.page
        set_range_value(p, "#sl-len", 260)
        p.reload(wait_until="domcontentloaded", timeout=20000)
        wait_ready(p, timeout_ms=20000)
        wait_frames(p, 2)
        dims = get_dims(get_debug_state(p))
        assert dims.get("len") == 220 and dims.get("wheelR") == 30, (
            f"Reload on file:// did not restore defaults: {dims}"
        )
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


TIER2_TESTS: list[TestCase] = [
    # F1 (6)
    TestCase("T2-F1-01", 2, "F1", "Min length boundary 180mm finite dims", t2_f1_01),
    TestCase("T2-F1-02", 2, "F1", "Max length boundary 280mm wheelbase", t2_f1_02),
    TestCase("T2-F1-03", 2, "F1", "Rapid #sel-wheel switching 60<->80", t2_f1_03),
    TestCase("T2-F1-04", 2, "F1", "internalCavity offset by ~2*wallThickness", t2_f1_04),
    TestCase("T2-F1-05", 2, "F1", "All 11 slider steps 180..280 update HUD cleanly", t2_f1_05),
    TestCase("T2-F1-06", 2, "F1", "First and last #part-chips render valid dims", t2_f1_06),
    # F2 (6)
    TestCase("T2-F2-01", 2, "F2", "Tightest combo len=180 + Ø80 handles gracefully", t2_f2_01),
    TestCase("T2-F2-02", 2, "F2", "Longest combo len=280 + Ø60 valid & wires ok", t2_f2_02),
    TestCase("T2-F2-03", 2, "F2", "Max explode=95 with wires checked zero errors", t2_f2_03),
    TestCase("T2-F2-04", 2, "F2", "Distinct #part-detail for shell vs chassis", t2_f2_04),
    TestCase("T2-F2-05", 2, "F2", "HC-SR04 & OLED clearances non-negative", t2_f2_05),
    TestCase("T2-F2-06", 2, "F2", "RF keepout positive at both len=180 and 280", t2_f2_06),
    # F3 (6)
    TestCase("T2-F3-01", 2, "F3", "Diagonal Front-Left (W+A) Mecanum signs", t2_f3_01),
    TestCase("T2-F3-02", 2, "F3", "Diagonal Front-Right (W+D) Mecanum signs", t2_f3_02),
    TestCase("T2-F3-03", 2, "F3", "Combined W+D+E clamped <= 1.0 normalization", t2_f3_03),
    TestCase("T2-F3-04", 2, "F3", "Empty & whitespace AI input safely ignored", t2_f3_04),
    TestCase("T2-F3-05", 2, "F3", "Gibberish AI command handled without error", t2_f3_05),
    TestCase("T2-F3-06", 2, "F3", "Double E-Stop then Reset restores drive", t2_f3_06),
    # F4 (5)
    TestCase("T2-F4-01", 2, "F4", "solid->skeleton->solid visual round-trip", t2_f4_01),
    TestCase("T2-F4-02", 2, "F4", "Solid shell renders cleanly at len=180 & 280", t2_f4_02),
    TestCase("T2-F4-03", 2, "F4", "Front solid view at explode=0 vs explode=95", t2_f4_03),
    TestCase("T2-F4-04", 2, "F4", "gShell rotates coherently with E key yaw", t2_f4_04),
    TestCase("T2-F4-05", 2, "F4", "Direct canvas click selects valid 3D part", t2_f4_05),
    # F5 (5)
    TestCase("T2-F5-01", 2, "F5", "Arena boundary clamping at negative corner", t2_f5_01),
    TestCase("T2-F5-02", 2, "F5", "Eco quality + driving + E-Stop alert OLED", t2_f5_02),
    TestCase("T2-F5-03", 2, "F5", "4s idle OLED blink cycle maintains >0 FPS", t2_f5_03),
    TestCase("T2-F5-04", 2, "F5", "3 rapid back-to-back AI commands no leaks", t2_f5_04),
    TestCase("T2-F5-05", 2, "F5", "Finite positive FPS reported after settle", t2_f5_05),
    # F6 (6)
    TestCase("T2-F6-01", 2, "F6", "Explode slider min 0mm and max 95mm labels", t2_f6_01),
    TestCase("T2-F6-02", 2, "F6", "X-Ray shell + max explode=95 combo", t2_f6_02),
    TestCase("T2-F6-03", 2, "F6", "Skeleton mode + #chk-dims unchecked combo", t2_f6_03),
    TestCase("T2-F6-04", 2, "F6", "Orbit drag >40px moves cam without selecting part", t2_f6_04),
    TestCase("T2-F6-05", 2, "F6", "Canvas tap selects part & orbit remains intact", t2_f6_05),
    TestCase("T2-F6-06", 2, "F6", "Focus battery -> audio -> reset iso preset", t2_f6_06),
    # F7 (5)
    TestCase("T2-F7-01", 2, "F7", "Phone upright and sideways: full-height picture, panel, no overflow", t2_f7_01),
    TestCase("T2-F7-02", 2, "F7", "Joystick drag outside radius clamps <= 1.0", t2_f7_02),
    TestCase("T2-F7-03", 2, "F7", "Multi-touch joystick + rotate independent release", t2_f7_03),
    TestCase("T2-F7-04", 2, "F7", "pointercancel on joystick zeroes drive cleanly", t2_f7_04),
    TestCase("T2-F7-05", 2, "F7", "AI preset .chip-btn data-cmd values localized", t2_f7_05),
    # F8 (5)
    TestCase("T2-F8-01", 2, "F8", "file:// URL with #test fragment loads cleanly", t2_f8_01),
    TestCase("T2-F8-02", 2, "F8", "E-Stop & Reset work identically on file://", t2_f8_02),
    TestCase("T2-F8-03", 2, "F8", "Focus & X-Ray work offline on file://", t2_f8_03),
    TestCase("T2-F8-04", 2, "F8", "Single-file HTML inline style/script size check", t2_f8_04),
    TestCase("T2-F8-05", 2, "F8", "page.reload() on file:// restores defaults", t2_f8_05),
]
