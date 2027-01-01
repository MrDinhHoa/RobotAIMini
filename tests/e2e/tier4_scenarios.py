"""Tier 4: Real-World End-to-End Scenarios (9 tests: T4-01 .. T4-09)."""

from __future__ import annotations

import math
import time
import re

from .config import (
    PC_1440x900,
    REQUIRED_PART_IDS,
    TAB_LANDSCAPE_1152x720,
    TAB_PORTRAIT_720x1152,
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
)
from .tier1_features import RunConfig, TestCase


def t4_01(session: E2ESession, cfg: RunConfig) -> None:
    """T4-01: Mechanical Engineer Hardware Fit Audit."""
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        dbg0 = get_debug_state(p)
        dims0 = get_dims(dbg0)
        assert dims0.get("len") == 220 and dims0.get("bodyW") == 156 and dims0.get("wheelR") == 30
        assert get_validation(dbg0)["valid"] is True
        assert len(require_locator(p, "#specs-layout").inner_text().strip()) > 20

        select_option_strict(p, "#sel-wheel", "80")
        for length in (180, 220, 280):
            set_range_value(p, "#sl-len", length)
            dbg = get_debug_state(p)
            assert get_dims(dbg).get("len") == length
            val = get_validation(dbg)
            if length in (220, 280):
                assert val["valid"] is True, f"Ø80 at len={length} should be collision-free: {val['warnings']}"

        for mode in ("solid", "xray", "cutaway"):
            select_option_strict(p, "#sel-shell-mode", mode)
            assert get_shell_mode(get_debug_state(p)) == mode

        seen_details = set()
        for pid in REQUIRED_PART_IDS:
            click_part_chip(p, pid)
            assert get_selected_part(get_debug_state(p)) == pid
            txt = require_locator(p, "#part-detail").inner_text().strip()
            assert len(txt) > 20
            seen_details.add(txt)
        assert len(seen_details) == len(REQUIRED_PART_IDS)
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t4_02(session: E2ESession, cfg: RunConfig) -> None:
    """T4-02: Galaxy Tab S10 FE Portrait Offline Multi-Touch Session."""
    tp = session.open_page(cfg.file_url, TAB_PORTRAIT_720x1152)
    try:
        p = tp.page
        ov = p.evaluate("() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth })")
        assert ov["sw"] <= ov["iw"], f"Horizontal overflow on tablet portrait: {ov}"

        for sel in ("#btn-estop", '[data-rot="-1"]', '[data-rot="1"]'):
            b = get_bbox(p, sel)
            assert b["width"] >= 48 and b["height"] >= 48, f"Touch target {sel} < 48px: {b}"
        jbox = get_bbox(p, "#touch-joystick")
        assert jbox["width"] >= 96 and jbox["height"] >= 96

        cw_box = get_bbox(p, '#touch-rotate [data-rot="1"]')
        touch = CdpMultiTouch(p)
        try:
            touch.touch_start(0, jbox["cx"], jbox["cy"])
            touch.touch_move(0, jbox["cx"] + max(36.0, jbox["width"] * 0.38), jbox["cy"])
            wait_frames(p, 3)
            ws_strafe = get_wheel_speeds(get_debug_state(p))
            assert ws_strafe["fl"] > 0.5 and ws_strafe["fr"] < -0.5 and ws_strafe["rl"] < -0.5 and ws_strafe["rr"] > 0.5

            touch.touch_start(1, cw_box["cx"], cw_box["cy"])
            wait_frames(p, 3)
            ws_both = get_wheel_speeds(get_debug_state(p))
            assert ws_both["rl"] > ws_strafe["rl"] + 0.25 and ws_both["rr"] < ws_strafe["rr"] - 0.25

            # Release rotate finger 1 only; joystick strafe continues
            touch.touch_end(1)
            wait_frames(p, 3)
            ws_cont = get_wheel_speeds(get_debug_state(p))
            assert ws_cont["fl"] > 0.5 and ws_cont["fr"] < -0.5 and ws_cont["rl"] < -0.5 and ws_cont["rr"] > 0.5

            touch.touch_end(0)
            wait_frames(p, 2)
        finally:
            touch.release_all()

        estop = require_locator(p, "#btn-estop")
        assert "DỪNG KHẨN CẤP" in estop.inner_text().upper()
        estop.tap()
        wait_frames(p, 2)
        assert all(v == 0 for v in read_pwm_values(p).values())

        require_locator(p, "#btn-reset").tap()
        wait_frames(p, 2)
        pose = get_pose(get_debug_state(p))
        assert abs(float(pose.get("x", 99))) < 1.0 and abs(float(pose.get("z", 99))) < 1.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t4_03(session: E2ESession, cfg: RunConfig) -> None:
    """T4-03: Galaxy Tab S10 FE Landscape AI & Long-Drive Shadow Test."""
    tp = session.open_page(cfg.target_url, TAB_LANDSCAPE_1152x720)
    try:
        p = tp.page
        strafe_chip = p.locator(".chip-btn", has_text=re.compile(r"trượt.*phải", re.I)).first
        try:
            strafe_chip.wait_for(state="visible", timeout=2500)
        except Exception as exc:
            raise AssertionError("Missing Vietnamese strafe right AI preset chip") from exc
        strafe_chip.click()
        wait_frames(p, 3)
        pwm = read_pwm_values(p)
        assert pwm["fl"] > 50 and pwm["fr"] < -50 and pwm["rl"] < -50 and pwm["rr"] > 50, (
            f"AI strafe right PWM signs incorrect: {pwm}"
        )

        require_locator(p, "#btn-reset").click()
        wait_frames(p, 2)
        chk_follow = require_locator(p, "#chk-follow")
        if not chk_follow.is_checked():
            chk_follow.check()

        p0 = get_pose(get_debug_state(p))
        x0, z0 = float(p0.get("x", 0)), float(p0.get("z", 0))
        run_ai_command(p, "tiến tới 3 giây")
        dist = 0.0
        deadline = time.monotonic() + 12  # wall clock, so the result does not depend on FPS
        while time.monotonic() < deadline:
            wait_frames(p, 2)
            p1 = get_pose(get_debug_state(p))
            dist = math.hypot(float(p1.get("x", 0)) - x0, float(p1.get("z", 0)) - z0)
            if dist > 400.0:
                break
        assert dist > 400.0, f"AI long-drive did not travel > 400mm (dist={dist:.1f}mm)"
        assert image_std_dev(capture_canvas_image(p)) > 5.0

        require_locator(p, "#btn-estop").click()
        wait_frames(p, 2)
        assert all(v == 0 for v in read_pwm_values(p).values())
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t4_04(session: E2ESession, cfg: RunConfig) -> None:
    """T4-04: Designer Visual & Inspection Showcase."""
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        select_option_strict(p, "#sel-shell-mode", "solid")
        cam_shots = {}
        for cam in ("front", "iso", "side", "top"):
            require_locator(p, f'[data-cam="{cam}"]').click()
            wait_frames(p, 5)
            cam_shots[cam] = capture_canvas_image(p)
        assert pixel_diff_ratio(cam_shots["front"], cam_shots["top"]) > 0.10
        assert pixel_diff_ratio(cam_shots["iso"], cam_shots["side"]) > 0.08

        select_option_strict(p, "#sel-quality", "eco")
        assert get_quality(get_debug_state(p)) == "eco"
        select_option_strict(p, "#sel-quality", "high")
        assert get_quality(get_debug_state(p)) == "high"

        select_option_strict(p, "#sel-shell-mode", "xray")
        wait_frames(p, 3)
        img_xray = capture_canvas_image(p)
        assert pixel_diff_ratio(cam_shots["top"], img_xray) > 0.02

        click_part_chip(p, "esp32")
        click_part_chip(p, "s3")
        require_locator(p, "#btn-focus-part").click()
        wait_frames(p, 6)
        img_focus = capture_canvas_image(p)
        assert pixel_diff_ratio(img_xray, img_focus) > 0.03

        set_range_value(p, "#sl-explode", 65)
        wait_frames(p, 3)
        img_exp = capture_canvas_image(p)
        assert pixel_diff_ratio(img_focus, img_exp) > 0.03

        select_option_strict(p, "#sel-shell-mode", "skeleton")
        wait_frames(p, 3)
        img_skel = capture_canvas_image(p)
        assert pixel_diff_ratio(img_exp, img_skel) > 0.03

        chk_dims = require_locator(p, "#chk-dims")
        chk_dims.uncheck()
        wait_frames(p, 2)
        assert p.locator("#dim-labels .dim-tag:visible").count() == 0
        chk_dims.check()
        wait_frames(p, 2)
        assert p.locator("#dim-labels .dim-tag:visible").count() >= 3
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t4_05(session: E2ESession, cfg: RunConfig) -> None:
    """T4-05: HTTP vs file:// Single-File Parity Verification."""
    results = {}
    for label, url in (("http", cfg.http_url), ("file", cfg.file_url)):
        tp = session.open_page(url, PC_1440x900)
        try:
            p = tp.page
            select_option_strict(p, "#sel-wheel", "80")
            set_range_value(p, "#sl-len", 240)
            select_option_strict(p, "#sel-shell-mode", "xray")
            set_range_value(p, "#sl-explode", 40)
            click_part_chip(p, "audio")

            keys_down(p, ["KeyW"])
            try:
                wait_frames(p, 3)
                ws = get_wheel_speeds(get_debug_state(p))
            finally:
                keys_up(p, ["KeyW"])

            dbg = get_debug_state(p)
            results[label] = {
                "dims": get_dims(dbg),
                "validation": get_validation(dbg),
                "hud": require_locator(p, "#hud-dims").inner_text().strip(),
                "part_detail": require_locator(p, "#part-detail").inner_text().strip(),
                "oled": get_oled_text(dbg),
                "ws_signs": tuple(1 if ws[k] > 0.5 else -1 if ws[k] < -0.5 else 0 for k in ("fl", "fr", "rl", "rr")),
            }
            tp.assert_clean_runtime()
        finally:
            session.close_page(tp)

    h, f = results["http"], results["file"]
    assert h["dims"] == f["dims"], f"dims parity mismatch: http={h['dims']} vs file={f['dims']}"
    assert h["validation"] == f["validation"], f"validation parity mismatch: http={h['validation']} vs file={f['validation']}"
    assert h["hud"] == f["hud"], f"#hud-dims parity mismatch: http={h['hud']!r} vs file={f['hud']!r}"
    assert h["part_detail"] == f["part_detail"], "audio #part-detail parity mismatch"
    assert h["ws_signs"] == (1, 1, 1, 1) and f["ws_signs"] == (1, 1, 1, 1), (
        f"Forward W signs mismatch: http={h['ws_signs']}, file={f['ws_signs']}"
    )


def t4_06(session: E2ESession, cfg: RunConfig) -> None:
    """T4-06: PC Keyboard Full Mecanum Arena Maneuver."""
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        get_debug_state(p)
        phases = [
            ("KeyW", (1, 1, 1, 1)),
            ("KeyD", (1, -1, -1, 1)),
            ("KeyS", (-1, -1, -1, -1)),
            ("KeyA", (-1, 1, 1, -1)),
            ("KeyQ", (-1, 1, -1, 1)),
            ("KeyE", (1, -1, 1, -1)),
        ]
        for key, expected_signs in phases:
            keys_down(p, [key])
            try:
                wait_frames(p, 3)
                ws = get_wheel_speeds(get_debug_state(p))
                for idx, wheel in enumerate(("fl", "fr", "rl", "rr")):
                    s = expected_signs[idx]
                    assert ws[wheel] * s > 0.5, f"Phase {key} wheel {wheel} expected sign {s}, got {ws}"
            finally:
                keys_up(p, [key])
            wait_frames(p, 2)

        keys_down(p, ["KeyW"])
        try:
            wait_frames(p, 2)
            p.keyboard.press("Space")
            wait_frames(p, 2)
            ws_stop = get_wheel_speeds(get_debug_state(p))
            assert all(abs(v) < 1e-4 for v in ws_stop.values()), f"Space E-Stop did not stop wheels: {ws_stop}"
        finally:
            keys_up(p, ["KeyW"])

        require_locator(p, "#btn-reset").click()
        wait_frames(p, 2)
        pose = get_pose(get_debug_state(p))
        assert abs(float(pose.get("x", 99))) < 1.0 and abs(float(pose.get("z", 99))) < 1.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t4_07(session: E2ESession, cfg: RunConfig) -> None:
    """T4-07: UI Rapid-Change Resilience & Stability Stress (30+ ops)."""
    tp = session.open_page(cfg.target_url, PC_1440x900)
    try:
        p = tp.page
        wheels = ("60", "80")
        lens = (180, 210, 240, 270, 280, 220)
        explodes = (0, 35, 70, 95, 20, 0)
        shells = ("solid", "xray", "cutaway", "skeleton")
        qualities = ("high", "eco")
        cams = ("iso", "front", "side", "top")

        for step in range(8):
            select_option_strict(p, "#sel-wheel", wheels[step % 2])
            set_range_value(p, "#sl-len", lens[step % len(lens)])
            set_range_value(p, "#sl-explode", explodes[step % len(explodes)])
            select_option_strict(p, "#sel-shell-mode", shells[step % len(shells)])
            select_option_strict(p, "#sel-quality", qualities[step % 2])
            require_locator(p, f'[data-cam="{cams[step % len(cams)]}"]').click()
            click_part_chip(p, REQUIRED_PART_IDS[step % len(REQUIRED_PART_IDS)])

        wait_frames(p, 3)
        dbg = get_debug_state(p)
        fps = get_fps(dbg)
        assert math.isfinite(fps) and fps > 0, f"Invalid FPS after stress test: {fps!r}"
        assert get_dims(dbg).get("len") == lens[7 % len(lens)]
        assert get_shell_mode(dbg) == shells[7 % len(shells)]
        assert image_std_dev(capture_canvas_image(p)) > 5.0
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def _drive(p, key: str, until: str) -> None:
    """Hold a key until the JS condition on the live pose is met."""
    p.keyboard.down(key)
    try:
        p.wait_for_function(
            "() => { const { x, z } = window.__ROBOT_STUDIO_DEBUG__.pose; return " + until + "; }", timeout=20000
        )
    finally:
        p.keyboard.up(key)


def t4_08(session: E2ESession, cfg: RunConfig) -> None:
    """T4-08: First visit opens the smallest robot; take it apart, isolate parts, go back and drive."""
    tp = session.open_page(cfg.target_url.split("?")[0], PC_1440x900)
    try:
        p = tp.page
        dbg = get_debug_state(p)
        dims = get_dims(dbg)
        assert dbg["view"] == "robot" and p.input_value("#sel-wheel") == "48"
        assert (dims["len"], dims["totalW"], dims["totalH"]) == (100, 110, 57), dims
        assert get_validation(dbg)["valid"] is True
        assert p.locator("#sl-len").is_disabled()
        for part in REQUIRED_PART_IDS:
            click_part_chip(p, part)
            p.click("#btn-focus-part")

        p.click('button[data-view="explode"]')
        p.wait_for_timeout(2200)
        assert p.locator(".callout:visible").count() == 21
        assert not p.locator("#touch-joystick").is_visible()
        apart = capture_canvas_image(p)
        p.click('.callout[data-mod="battery"]')
        p.wait_for_timeout(1000)
        dbg = get_debug_state(p)
        assert dbg["isolated"] == "battery" and dbg["visibleParts"] == 1, dbg
        assert dbg["selectedPart"] == "battery"
        assert pixel_diff_ratio(apart, capture_canvas_image(p)) > 0.02
        p.click("#view-pill")
        wait_frames(p, 3)
        assert get_debug_state(p)["visibleParts"] > 20

        before = get_pose(get_debug_state(p))
        p.keyboard.down("w")
        p.wait_for_timeout(400)
        p.keyboard.up("w")
        assert get_pose(get_debug_state(p)) == before, "Robot drove while taken apart"
        p.click('button[data-view="robot"]')
        _drive(p, "w", "z > 100")
        _drive(p, "d", "x < -60")

        select_option_strict(p, "#sel-wheel", "80")
        assert get_dims(get_debug_state(p))["len"] == 220
        p.click('button[data-view="wiring"]')  # only drawn for the smallest robot
        wait_frames(p, 3)
        assert p.input_value("#sel-wheel") == "48" and get_debug_state(p)["visibleWires"] == 62
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


def t4_09(session: E2ESession, cfg: RunConfig) -> None:
    """T4-09: On a tablet: every assembly step, wiring filters, one wire in 3D and schematic, SVG download."""
    tp = session.open_page(cfg.target_url.split("?")[0], TAB_LANDSCAPE_1152x720)
    try:
        p = tp.page
        p.click('button[data-view="build"]')
        steps = get_debug_state(p)["steps"]
        assert p.locator(".step-row").count() == steps and p.locator("#btn-prev").is_disabled()
        seen = []
        for i in range(steps):
            if i:
                p.click("#btn-next")
            p.wait_for_timeout(500)
            assert get_debug_state(p)["step"] == i + 1
            seen.append(p.inner_text("#step-title"))
        assert len(set(seen)) == steps and p.locator("#btn-next").is_disabled()
        assert p.inner_text("#step-joints") == "Mối hàn: 124/124"
        p.wait_for_timeout(2500)
        dbg = get_debug_state(p)
        assert dbg["visibleWires"] == 62 and dbg["visibleParts"] > 20, dbg

        p.click('button[data-view="wiring"]')
        p.wait_for_timeout(1000)
        p.click('[data-group="motor"]')
        wait_frames(p, 2)
        assert get_debug_state(p)["visibleWires"] == 54
        p.click('[data-group="motor"]')
        close = capture_canvas_image(p)
        p.locator("#sl-split").fill("100")
        p.wait_for_timeout(500)
        assert get_debug_state(p)["split"] == 1 and p.inner_text("#val-split") == "100%"
        assert pixel_diff_ratio(close, capture_canvas_image(p)) > 0.02, "Layers did not move apart"
        parts = get_debug_state(p)["visibleParts"]
        p.click('[data-layer="top"]')
        wait_frames(p, 2)
        dbg = get_debug_state(p)
        assert dbg["visibleParts"] == parts - 4 and dbg["visibleWires"] < 62, dbg
        p.click('[data-layer="top"]')
        width = p.locator("#gl-canvas").bounding_box()["width"]
        p.click("#btn-wide")
        p.wait_for_timeout(600)
        assert p.locator("#gl-canvas").bounding_box()["width"] > width + 200
        p.click("#btn-wide")
        p.wait_for_timeout(600)
        everything = capture_canvas_image(p)
        p.click('.wire-row[data-wire="31"]')
        wait_frames(p, 3)
        dbg = get_debug_state(p)
        assert dbg["net"] == "R_IN1" and p.locator(".dim-tag:visible").count() == 2, dbg
        assert pixel_diff_ratio(everything, capture_canvas_image(p)) > 0.02

        p.click("#btn-gnd")
        wait_frames(p, 3)
        assert get_debug_state(p)["net"] == "GND" and p.locator("#part-card tr:has(td)").count() == 12
        assert p.locator(".dim-tag:visible").count() == 14
        p.click('.wire-row[data-wire="31"]')

        p.click('button[data-view="schematic"]')
        wait_frames(p, 2)
        assert p.locator("#schematic svg .net.on").count() == 1  # the same wire stays chosen
        p.locator('#schematic [data-part="tof"] rect.body').click(position={"x": 12, "y": 12})
        assert get_debug_state(p)["part"] == "tof" and p.locator(".wire-row:visible").count() == 4
        assert p.locator("#part-card svg").is_visible() and p.locator("#part-card tr.nc").count() == 2
        p.click("#btn-gnd")
        assert p.locator("#schematic svg .net.gnd.on").count() == 12
        p.click("#btn-gnd")
        box = p.locator("#schematic svg").get_attribute("viewBox")
        p.click("#sheet-in")
        assert p.locator("#schematic svg").get_attribute("viewBox") != box
        p.click("#sheet-fit")
        assert p.locator("#schematic svg").get_attribute("viewBox") == box
        with p.expect_download() as got:
            p.click("#sheet-save")
        assert got.value.suggested_filename.endswith(".svg")
        p.click('button[data-view="robot"]')
        assert p.locator("#touch-joystick").is_visible()
        tp.assert_clean_runtime()
    finally:
        session.close_page(tp)


TIER4_TESTS: list[TestCase] = [
    TestCase("T4-01", 4, "Scenario", "Mechanical Engineer Hardware Fit Audit", t4_01),
    TestCase("T4-02", 4, "Scenario", "Galaxy Tab S10 FE Portrait Offline Multi-Touch Session", t4_02),
    TestCase("T4-03", 4, "Scenario", "Galaxy Tab S10 FE Landscape AI & Long-Drive Shadow Test", t4_03),
    TestCase("T4-04", 4, "Scenario", "Designer Visual & Inspection Showcase", t4_04),
    TestCase("T4-05", 4, "Scenario", "HTTP vs file:// Single-File Parity Verification", t4_05),
    TestCase("T4-06", 4, "Scenario", "PC Keyboard Full Mecanum Arena Maneuver", t4_06),
    TestCase("T4-07", 4, "Scenario", "UI Rapid-Change Resilience & Stability Stress", t4_07),
    TestCase("T4-08", 4, "Scenario", "Smallest robot: first visit, taken apart, driving", t4_08),
    TestCase("T4-09", 4, "Scenario", "Assembly steps, wiring and schematic on a tablet", t4_09),
]
