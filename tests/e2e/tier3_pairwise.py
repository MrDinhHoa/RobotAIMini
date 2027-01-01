"""Tier 3: Pairwise Cross-Feature Combination Matrix (14 tests: T3-01 .. T3-14)."""

from __future__ import annotations

import math

from .config import PC_1440x900, TAB_LANDSCAPE_1152x720, TAB_PORTRAIT_720x1152
from .harness import (
    CdpMultiTouch,
    E2ESession,
    capture_canvas_image,
    click_part_chip,
    get_bbox,
    get_debug_state,
    get_dims,
    get_pose,
    get_quality,
    get_selected_part,
    get_shell_mode,
    get_validation,
    get_wheel_speeds,
    image_std_dev,
    read_pwm_values,
    require_locator,
    select_option_strict,
    set_range_value,
    wait_frames,
)
from .tier1_features import RunConfig, TestCase


def _assert_no_overflow(tp) -> None:
    ov = tp.page.evaluate("() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })")
    assert ov["sw"] <= ov["iw"], f"Horizontal overflow: scrollWidth={ov['sw']} > innerWidth={ov['iw']}"


def _apply_config(
    tp,
    wheel: str,
    length: int,
    shell_mode: str,
    explode: int,
    quality: str,
) -> dict:
    p = tp.page
    select_option_strict(p, "#sel-wheel", wheel)
    set_range_value(p, "#sl-len", length)
    select_option_strict(p, "#sel-shell-mode", shell_mode)
    set_range_value(p, "#sl-explode", explode)
    select_option_strict(p, "#sel-quality", quality)
    wait_frames(p, 3)
    dbg = get_debug_state(p)
    dims = get_dims(dbg)
    assert dims.get("len") == length
    assert dims.get("wheelR") == (30 if wheel == "60" else 40)
    assert get_shell_mode(dbg) == shell_mode
    assert get_quality(dbg) == quality
    _assert_no_overflow(tp)
    assert image_std_dev(capture_canvas_image(p)) > 5.0
    return dbg


def t3_01(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        dbg = _apply_config(tp, "60", 180, "solid", 0, "high")
        val = get_validation(dbg)
        assert all(math.isfinite(float(v)) for v in val["clearances"].values())
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_02(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, TAB_PORTRAIT_720x1152)
    try:
        dbg = _apply_config(tp, "60", 220, "xray", 50, "eco")
        assert get_validation(dbg)["valid"] is True
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_03(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, TAB_LANDSCAPE_1152x720)
    try:
        dbg = _apply_config(tp, "60", 280, "cutaway", 95, "high")
        assert get_validation(dbg)["valid"] is True
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_04(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, PC_1440x900)
    try:
        dbg = _apply_config(tp, "80", 180, "skeleton", 0, "eco")
        val = get_validation(dbg)
        assert all(math.isfinite(float(v)) for v in val["clearances"].values())
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_05(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, TAB_LANDSCAPE_1152x720)
    try:
        dbg = _apply_config(tp, "80", 220, "solid", 50, "eco")
        assert get_validation(dbg)["valid"] is True
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_06(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, TAB_PORTRAIT_720x1152)
    try:
        dbg = _apply_config(tp, "80", 280, "xray", 95, "high")
        assert get_validation(dbg)["valid"] is True
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_07(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, PC_1440x900)
    try:
        dbg = _apply_config(tp, "80", 220, "cutaway", 0, "high")
        assert get_validation(dbg)["valid"] is True
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_08(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, TAB_PORTRAIT_720x1152)
    try:
        dbg = _apply_config(tp, "60", 280, "skeleton", 50, "eco")
        assert get_validation(dbg)["valid"] is True
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_09(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        require_locator(p, '[data-cam="front"]').click()
        chk_dims = require_locator(p, "#chk-dims")
        if chk_dims.is_checked():
            chk_dims.uncheck()
        chk_wires = require_locator(p, "#chk-wires")
        if chk_wires.is_checked():
            chk_wires.uncheck()
        click_part_chip(p, "oled")
        require_locator(p, "#btn-focus-part").click()
        wait_frames(p, 5)
        assert p.locator("#dim-labels .dim-tag:visible").count() == 0
        assert get_selected_part(get_debug_state(p)) == "oled"
        assert image_std_dev(capture_canvas_image(p)) > 5.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_10(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, TAB_LANDSCAPE_1152x720)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "xray")
        require_locator(p, '[data-cam="top"]').click()
        chk_dims = require_locator(p, "#chk-dims")
        if not chk_dims.is_checked():
            chk_dims.check()
        chk_wires = require_locator(p, "#chk-wires")
        if not chk_wires.is_checked():
            chk_wires.check()
        click_part_chip(p, "s3")
        wait_frames(p, 4)
        assert p.locator("#dim-labels .dim-tag:visible").count() >= 3
        assert get_selected_part(get_debug_state(p)) == "s3"
        assert get_shell_mode(get_debug_state(p)) == "xray"
        _assert_no_overflow(tp)
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_11(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, TAB_PORTRAIT_720x1152)
    try:
        p = tp.page
        select_option_strict(p, "#sel-quality", "eco")
        chk_follow = require_locator(p, "#chk-follow")
        if not chk_follow.is_checked():
            chk_follow.check()
        jbox = get_bbox(p, "#touch-joystick")
        cw_box = get_bbox(p, '#touch-rotate [data-rot="1"]')
        touch = CdpMultiTouch(p)
        try:
            touch.touch_start(0, jbox["cx"], jbox["cy"])
            touch.touch_move(0, jbox["cx"] + max(36.0, jbox["width"] * 0.38), jbox["cy"])
            touch.touch_start(1, cw_box["cx"], cw_box["cy"])
            wait_frames(p, 4)
            ws = get_wheel_speeds(get_debug_state(p))
            assert ws["fl"] > 0.3 and ws["fr"] < -0.3, f"Strafe+turn failed: {ws}"
            assert max(abs(v) for v in ws.values()) <= 1.0001
            touch.touch_end(1)
            touch.touch_end(0)
        finally:
            touch.release_all()
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_12(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        select_option_strict(p, "#sel-quality", "high")
        chip = p.locator(".chip-btn").first
        try:
            chip.wait_for(state="visible", timeout=2500)
        except Exception as exc:
            raise AssertionError("Missing .chip-btn AI preset") from exc
        chip.click()
        wait_frames(p, 3)
        pwm_run = read_pwm_values(p)
        assert any(abs(v) > 50 for v in pwm_run.values()), f"AI preset did not drive wheels: {pwm_run}"

        require_locator(p, "#btn-estop").click()
        wait_frames(p, 2)
        pwm_stop = read_pwm_values(p)
        assert all(v == 0 for v in pwm_stop.values()), f"E-Stop failed to zero AI PWM: {pwm_stop}"

        require_locator(p, "#btn-reset").click()
        wait_frames(p, 2)
        pose = get_pose(get_debug_state(p))
        assert abs(float(pose.get("x", 99))) < 1.0 and abs(float(pose.get("z", 99))) < 1.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_13(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.target_url, TAB_LANDSCAPE_1152x720)
    try:
        p = tp.page
        select_option_strict(p, "#sel-wheel", "80")
        set_range_value(p, "#sl-len", 240)
        select_option_strict(p, "#sel-shell-mode", "xray")
        require_locator(p, '[data-cam="side"]').click()
        click_part_chip(p, "battery")
        require_locator(p, "#btn-focus-part").click()
        wait_frames(p, 5)
        assert get_selected_part(get_debug_state(p)) == "battery"
        assert get_dims(get_debug_state(p)).get("len") == 240
        assert image_std_dev(capture_canvas_image(p)) > 5.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t3_14(session: E2ESession, cfg: RunConfig) -> None:
    tp = session.open_page(cfg.file_url, TAB_PORTRAIT_720x1152)
    try:
        p = tp.page
        select_option_strict(p, "#sel-wheel", "60")
        set_range_value(p, "#sl-len", 200)
        select_option_strict(p, "#sel-shell-mode", "cutaway")
        set_range_value(p, "#sl-explode", 40)
        select_option_strict(p, "#sel-quality", "eco")
        click_part_chip(p, "audio")
        wait_frames(p, 4)
        assert get_selected_part(get_debug_state(p)) == "audio"
        assert get_dims(get_debug_state(p)).get("len") == 200
        assert get_shell_mode(get_debug_state(p)) == "cutaway"
        _assert_no_overflow(tp)
        assert image_std_dev(capture_canvas_image(p)) > 5.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


TIER3_TESTS: list[TestCase] = [
    TestCase("T3-01", 3, "Pairwise", "60mm + 180 + solid + exp=0 + high + PC", t3_01),
    TestCase("T3-02", 3, "Pairwise", "60mm + 220 + xray + exp=50 + eco + TabPortrait + file://", t3_02),
    TestCase("T3-03", 3, "Pairwise", "60mm + 280 + cutaway + exp=95 + high + TabLand", t3_03),
    TestCase("T3-04", 3, "Pairwise", "80mm + 180 + skeleton + exp=0 + eco + PC + file://", t3_04),
    TestCase("T3-05", 3, "Pairwise", "80mm + 220 + solid + exp=50 + eco + TabLand", t3_05),
    TestCase("T3-06", 3, "Pairwise", "80mm + 280 + xray + exp=95 + high + TabPortrait + file://", t3_06),
    TestCase("T3-07", 3, "Pairwise", "80mm + 220 + cutaway + exp=0 + high + PC + file://", t3_07),
    TestCase("T3-08", 3, "Pairwise", "60mm + 280 + skeleton + exp=50 + eco + TabPortrait", t3_08),
    TestCase("T3-09", 3, "Pairwise", "front + dims=off + wires=off + oled + focus + PC", t3_09),
    TestCase("T3-10", 3, "Pairwise", "top + dims=on + wires=on + s3 + xray + TabLand + file://", t3_10),
    TestCase("T3-11", 3, "Pairwise", "joystick + rotate + follow=on + eco + TabPortrait", t3_11),
    TestCase("T3-12", 3, "Pairwise", "AI preset + E-Stop + Reset + solid + high + PC", t3_12),
    TestCase("T3-13", 3, "Pairwise", "80mm + 240 + xray + battery + focus + side + TabLand", t3_13),
    TestCase("T3-14", 3, "Pairwise", "60mm + 200 + cutaway + audio + exp=40 + eco + TabPortrait + file://", t3_14),
]
