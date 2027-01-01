"""Playwright + SwiftShader WebGL harness, CDP multi-touch driver, and image analysis helpers."""

from __future__ import annotations

import io
import math
import re
from dataclasses import dataclass, field
from typing import Any, Callable

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import Browser, BrowserContext, Page, Playwright, sync_playwright

from .config import CHROME_ARGS, CHROME_PATH, PC_1440x900


@dataclass
class TrackedPage:
    """Wraps a Playwright Page + BrowserContext with runtime error/network telemetry."""

    page: Page
    context: BrowserContext
    url: str
    owns_context: bool = False
    pageerrors: list[str] = field(default_factory=list)
    console_errors: list[str] = field(default_factory=list)
    console_warnings: list[str] = field(default_factory=list)
    pcf_soft_warnings: list[str] = field(default_factory=list)
    http_errors: list[str] = field(default_factory=list)
    external_requests: list[str] = field(default_factory=list)

    def assert_clean_runtime(self) -> None:
        """Enforce zero pageerrors, zero console errors, zero PCFSoftShadowMap warnings, and network hygiene."""
        if self.pageerrors:
            raise AssertionError(f"Uncaught pageerror(s): {self.pageerrors[:5]}")
        if self.console_errors:
            raise AssertionError(f"Console error(s): {self.console_errors[:5]}")
        if self.pcf_soft_warnings:
            raise AssertionError(
                f"Legacy PCFSoftShadowMap warning(s) detected (must use PCFShadowMap): {self.pcf_soft_warnings[:3]}"
            )
        if self.http_errors:
            raise AssertionError(f"HTTP >= 400 response(s): {self.http_errors[:5]}")
        if self.url.startswith("file://") and self.external_requests:
            raise AssertionError(
                f"External HTTP/HTTPS requests made on offline file:// target: {self.external_requests[:5]}"
            )


class E2ESession:
    """Manages headless Chrome with per-test fresh Pages, cached viewport contexts, and periodic recycling."""

    _MAX_PAGES_PER_BROWSER = 15

    def __init__(self) -> None:
        self._pw: Playwright | None = None
        self._browser: Browser | None = None
        self._contexts: dict[str, BrowserContext] = {}
        self._pages_opened: int = 0

    def _launch_browser(self) -> None:
        assert self._pw is not None
        self._browser = self._pw.chromium.launch(
            executable_path=CHROME_PATH,
            headless=True,
            args=CHROME_ARGS,
        )
        self._contexts = {}
        self._pages_opened = 0

    def _close_browser(self) -> None:
        for ctx in list(self._contexts.values()):
            try:
                ctx.close()
            except Exception:
                pass
        self._contexts = {}
        if self._browser is not None:
            try:
                self._browser.close()
            finally:
                self._browser = None

    def __enter__(self) -> "E2ESession":
        self._pw = sync_playwright().start()
        self._launch_browser()
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self._close_browser()
        if self._pw is not None:
            try:
                self._pw.stop()
            finally:
                self._pw = None

    def _get_or_create_context(
        self, viewport_cfg: dict[str, Any], fresh_context: bool
    ) -> tuple[BrowserContext, bool]:
        assert self._browser is not None, "E2ESession must be entered as a context manager"
        if fresh_context:
            ctx = self._browser.new_context(
                viewport=viewport_cfg["viewport"],
                has_touch=viewport_cfg["has_touch"],
                is_mobile=viewport_cfg["is_mobile"],
                device_scale_factor=viewport_cfg["device_scale_factor"],
            )
            return ctx, True
        key = str(viewport_cfg.get("name", viewport_cfg["viewport"]))
        ctx = self._contexts.get(key)
        if ctx is None:
            ctx = self._browser.new_context(
                viewport=viewport_cfg["viewport"],
                has_touch=viewport_cfg["has_touch"],
                is_mobile=viewport_cfg["is_mobile"],
                device_scale_factor=viewport_cfg["device_scale_factor"],
            )
            self._contexts[key] = ctx
        return ctx, False

    def open_page(
        self,
        url: str,
        viewport_cfg: dict[str, Any] = PC_1440x900,
        wait_for_ready: bool = True,
        ready_timeout_ms: int = 30000,
        fresh_context: bool = False,
    ) -> TrackedPage:
        if self._pages_opened >= self._MAX_PAGES_PER_BROWSER:
            self._close_browser()
            self._launch_browser()

        context, owns_ctx = self._get_or_create_context(viewport_cfg, fresh_context)
        page = context.new_page()
        page.set_default_timeout(15000)
        self._pages_opened += 1

        tp = TrackedPage(page=page, context=context, url=url, owns_context=owns_ctx)

        def on_pageerror(err: Any) -> None:
            tp.pageerrors.append(str(err))

        def on_console(msg: Any) -> None:
            txt = msg.text
            if msg.type == "error":
                tp.console_errors.append(txt)
            elif msg.type == "warning":
                tp.console_warnings.append(txt)
                if "PCFSoftShadowMap" in txt:
                    tp.pcf_soft_warnings.append(txt)

        def on_response(resp: Any) -> None:
            if resp.status >= 400:
                tp.http_errors.append(f"{resp.status} {resp.url}")

        def on_request(req: Any) -> None:
            req_url = req.url
            if url.startswith("file://") and (
                req_url.startswith("http://") or req_url.startswith("https://")
            ):
                tp.external_requests.append(req_url)

        page.on("pageerror", on_pageerror)
        page.on("console", on_console)
        page.on("response", on_response)
        page.on("request", on_request)

        page.goto(url, wait_until="domcontentloaded", timeout=ready_timeout_ms)
        if wait_for_ready:
            wait_ready(page, timeout_ms=ready_timeout_ms)
            wait_frames(page, 1)
        return tp

    @staticmethod
    def close_page(tp: TrackedPage | None) -> None:
        if tp is not None:
            try:
                tp.page.close()
            except Exception:
                pass
            if tp.owns_context:
                try:
                    tp.context.close()
                except Exception:
                    pass


def wait_ready(page: Page, timeout_ms: int = 20000) -> None:
    """Wait for WebGL canvas and Vietnamese #hud-dims banner to initialize."""
    try:
        page.locator("#gl-canvas").wait_for(state="visible", timeout=timeout_ms)
        page.wait_for_function(
            """() => {
                const hud = document.querySelector('#hud-dims');
                return Boolean(hud && hud.textContent && hud.textContent.includes('Khung:'));
            }""",
            timeout=timeout_ms,
        )
    except Exception as exc:
        raise AssertionError(f"App failed to become ready within {timeout_ms}ms: {exc}") from exc


def wait_frames(page: Page, count: int = 3, timeout_ms: int = 15000) -> None:
    """Wait for `count` requestAnimationFrame ticks under SwiftShader."""
    page.evaluate(
        """(n) => new Promise((resolve) => {
            let i = 0;
            function tick() {
                if (++i >= n) resolve(true);
                else requestAnimationFrame(tick);
            }
            requestAnimationFrame(tick);
        })""",
        count,
    )


def require_locator(page: Page, selector: str, timeout_ms: int = 2500, visible: bool = False):
    """Locate a required contract selector, failing fast with clear diagnostic if absent."""
    loc = page.locator(selector).first
    state = "visible" if visible else "attached"
    try:
        loc.wait_for(state=state, timeout=timeout_ms)
    except Exception as exc:
        raise AssertionError(
            f"Missing required interface contract selector {selector!r} (state={state}, timeout={timeout_ms}ms)"
        ) from exc
    return loc


def get_debug_state(page: Page) -> dict[str, Any]:
    """Read window.__ROBOT_STUDIO_DEBUG__ without altering simulation logic."""
    state = page.evaluate("() => window.__ROBOT_STUDIO_DEBUG__ ?? null")
    if not isinstance(state, dict):
        raise AssertionError(
            "Missing read-only telemetry hook window.__ROBOT_STUDIO_DEBUG__ "
            "(required by PROJECT.md § Interface Contracts)"
        )
    return state


def get_dims(debug: dict[str, Any]) -> dict[str, Any]:
    dims = debug.get("dims")
    if not isinstance(dims, dict):
        raise AssertionError(f"window.__ROBOT_STUDIO_DEBUG__.dims missing or invalid: {dims!r}")
    return dims


def get_validation(debug: dict[str, Any]) -> dict[str, Any]:
    val = debug.get("validation")
    if not isinstance(val, dict):
        raise AssertionError(f"window.__ROBOT_STUDIO_DEBUG__.validation missing or invalid: {val!r}")
    if not isinstance(val.get("valid"), bool):
        raise AssertionError(f"validation.valid must be boolean, got: {val.get('valid')!r}")
    if not isinstance(val.get("warnings"), list):
        raise AssertionError(f"validation.warnings must be array, got: {val.get('warnings')!r}")
    if not isinstance(val.get("clearances"), dict):
        raise AssertionError(f"validation.clearances must be object, got: {val.get('clearances')!r}")
    return val


def get_wheel_speeds(debug: dict[str, Any]) -> dict[str, float]:
    ws = debug.get("wheelSpeeds")
    if not isinstance(ws, dict):
        ws = debug.get("speeds")
    if not isinstance(ws, dict):
        raise AssertionError(f"window.__ROBOT_STUDIO_DEBUG__.wheelSpeeds missing: {debug.keys()}")
    out: dict[str, float] = {}
    for k in ("fl", "fr", "rl", "rr"):
        v = ws.get(k)
        if not isinstance(v, (int, float)) or not math.isfinite(float(v)):
            raise AssertionError(f"Invalid wheelSpeeds[{k!r}]: {v!r}")
        out[k] = float(v)
    return out


def get_fps(debug: dict[str, Any]) -> float:
    fps = debug.get("fps")
    if fps is None and isinstance(debug.get("renderer"), dict):
        fps = debug["renderer"].get("fps")
    if not isinstance(fps, (int, float)) or not math.isfinite(float(fps)):
        raise AssertionError(f"window.__ROBOT_STUDIO_DEBUG__.fps missing or non-finite: {fps!r}")
    return float(fps)


def get_pose(debug: dict[str, Any]) -> dict[str, Any]:
    pose = debug.get("pose")
    if not isinstance(pose, dict):
        pose = debug.get("robot")
    if not isinstance(pose, dict):
        raise AssertionError(f"window.__ROBOT_STUDIO_DEBUG__.pose missing: {list(debug.keys())}")
    return pose


def get_oled_text(debug: dict[str, Any]) -> str:
    for container in (debug, debug.get("pose") or {}, debug.get("robot") or {}, debug.get("oled") or {}):
        if isinstance(container, dict):
            for key in ("oledText", "text", "label"):
                if isinstance(container.get(key), str) and container[key].strip():
                    return container[key]
    raise AssertionError(f"OLED text missing from __ROBOT_STUDIO_DEBUG__: {debug!r}")


def get_oled_mood(debug: dict[str, Any]) -> str:
    for container in (debug, debug.get("pose") or {}, debug.get("robot") or {}, debug.get("oled") or {}):
        if isinstance(container, dict):
            for key in ("oledMood", "mood"):
                if isinstance(container.get(key), str) and container[key].strip():
                    return container[key]
    raise AssertionError(f"OLED mood missing from __ROBOT_STUDIO_DEBUG__: {debug!r}")


def get_shell_mode(debug: dict[str, Any]) -> str:
    mode = debug.get("shellMode")
    if not isinstance(mode, str) or not mode:
        raise AssertionError(f"window.__ROBOT_STUDIO_DEBUG__.shellMode missing: {mode!r}")
    return mode


def get_quality(debug: dict[str, Any]) -> str:
    q = debug.get("quality")
    if not isinstance(q, str) or not q:
        raise AssertionError(f"window.__ROBOT_STUDIO_DEBUG__.quality missing: {q!r}")
    return q


def get_selected_part(debug: dict[str, Any]) -> str:
    p = debug.get("selectedPart")
    if not isinstance(p, str) or not p:
        raise AssertionError(f"window.__ROBOT_STUDIO_DEBUG__.selectedPart missing: {p!r}")
    return p


def get_shadow_map_type(debug: dict[str, Any]) -> Any:
    smt = debug.get("shadowMapType")
    if smt is None and isinstance(debug.get("renderer"), dict):
        smt = debug["renderer"].get("shadowMapType")
    return smt


def set_range_value(page: Page, selector: str, value: int | float) -> None:
    """Set range input value and fire input+change events cleanly."""
    require_locator(page, selector)
    page.evaluate(
        """({ sel, val }) => {
            const el = document.querySelector(sel);
            if (!el) throw new Error('Missing range ' + sel);
            el.value = String(val);
            el.dispatchEvent(new Event('input', { bubbles: true }));
            el.dispatchEvent(new Event('change', { bubbles: true }));
        }""",
        {"sel": selector, "val": value},
    )
    wait_frames(page, 2)


def select_option_strict(page: Page, selector: str, value: str) -> None:
    """Select an option on a <select> after verifying the option value exists."""
    loc = require_locator(page, selector)
    has_opt = page.evaluate(
        """({ sel, val }) => {
            const el = document.querySelector(sel);
            if (!el) return false;
            return Array.from(el.options).some(o => o.value === val);
        }""",
        {"sel": selector, "val": value},
    )
    if not has_opt:
        raise AssertionError(f"Select {selector!r} missing required option value {value!r}")
    loc.select_option(value)
    wait_frames(page, 2)


def read_pwm_values(page: Page) -> dict[str, int]:
    """Read signed PWM integers from #pwm-fl, #pwm-fr, #pwm-rl, #pwm-rr."""
    result: dict[str, int] = {}
    for wheel in ("fl", "fr", "rl", "rr"):
        sel = f"#pwm-{wheel}"
        txt = require_locator(page, sel).inner_text().strip()
        m = re.search(r"(-?\d+)", txt)
        if not m:
            raise AssertionError(f"Could not parse integer PWM from {sel}: {txt!r}")
        result[wheel] = int(m.group(1))
    return result


def blur_active_element(page: Page) -> None:
    page.evaluate("() => { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); }")


def keys_down(page: Page, keys: list[str]) -> None:
    blur_active_element(page)
    for k in keys:
        page.keyboard.down(k)


def keys_up(page: Page, keys: list[str]) -> None:
    for k in keys:
        try:
            page.keyboard.up(k)
        except Exception:
            pass


def get_part_chips_info(page: Page) -> list[dict[str, Any]]:
    require_locator(page, "#part-chips")
    chips = page.evaluate(
        """() => Array.from(document.querySelectorAll('#part-chips button')).map((btn, idx) => ({
            index: idx,
            id: btn.dataset.part || btn.dataset.id || btn.getAttribute('data-part') || '',
            text: (btn.textContent || '').trim(),
            active: btn.classList.contains('active')
        }))"""
    )
    return chips


def click_part_chip(page: Page, part_id: str) -> None:
    require_locator(page, "#part-chips")
    found = page.evaluate(
        """(pid) => {
            const btns = Array.from(document.querySelectorAll('#part-chips button'));
            const match = btns.find(b =>
                b.dataset.part === pid ||
                b.dataset.id === pid ||
                b.getAttribute('data-part') === pid ||
                (b.textContent || '').toLowerCase().includes(pid.toLowerCase())
            );
            if (!match) return false;
            match.click();
            return true;
        }""",
        part_id,
    )
    if not found:
        raise AssertionError(f"Part chip {part_id!r} not found inside #part-chips")
    wait_frames(page, 2)


def run_ai_command(page: Page, text: str) -> None:
    inp = require_locator(page, "#cmd-input")
    btn = require_locator(page, "#btn-send")
    inp.fill(text)
    btn.click()
    wait_frames(page, 2)


def get_bbox(page: Page, selector: str) -> dict[str, float]:
    loc = require_locator(page, selector, visible=True)
    box = loc.bounding_box()
    if not box:
        raise AssertionError(f"Element {selector!r} has no bounding box")
    return {
        "x": float(box["x"]),
        "y": float(box["y"]),
        "width": float(box["width"]),
        "height": float(box["height"]),
        "cx": float(box["x"] + box["width"] / 2.0),
        "cy": float(box["y"] + box["height"] / 2.0),
    }


class CdpMultiTouch:
    """Genuine Chrome multi-touch injector via CDP Input.dispatchTouchEvent."""

    def __init__(self, page: Page) -> None:
        self._page = page
        self._cdp = page.context.new_cdp_session(page)
        self._active: dict[int, tuple[float, float]] = {}

    def touch_start(self, touch_id: int, x: float, y: float) -> None:
        pt = {"x": round(float(x), 2), "y": round(float(y), 2), "id": int(touch_id)}
        self._active[int(touch_id)] = (pt["x"], pt["y"])
        self._cdp.send(
            "Input.dispatchTouchEvent",
            {"type": "touchStart", "touchPoints": [pt]},
        )

    def touch_move(self, touch_id: int, x: float, y: float) -> None:
        tid = int(touch_id)
        if tid not in self._active:
            raise RuntimeError(f"touch_move called for inactive touch_id={tid}")
        self._active[tid] = (round(float(x), 2), round(float(y), 2))
        pts = [{"x": px, "y": py, "id": pid} for pid, (px, py) in self._active.items()]
        self._cdp.send(
            "Input.dispatchTouchEvent",
            {"type": "touchMove", "touchPoints": pts},
        )

    def touch_end(self, touch_id: int) -> None:
        tid = int(touch_id)
        if tid not in self._active:
            return
        px, py = self._active.pop(tid)
        self._cdp.send(
            "Input.dispatchTouchEvent",
            {"type": "touchEnd", "touchPoints": [{"x": px, "y": py, "id": tid}]},
        )

    def touch_cancel(self) -> None:
        self._active.clear()
        self._cdp.send(
            "Input.dispatchTouchEvent",
            {"type": "touchCancel", "touchPoints": []},
        )

    def release_all(self) -> None:
        for tid in list(self._active.keys()):
            try:
                self.touch_end(tid)
            except Exception:
                pass


def capture_canvas_image(page: Page) -> Image.Image:
    """Capture #gl-canvas PNG screenshot into an RGB PIL Image."""
    canvas = require_locator(page, "#gl-canvas", visible=True)
    png_bytes = canvas.screenshot(type="png")
    return Image.open(io.BytesIO(png_bytes)).convert("RGB")


def image_std_dev(img: Image.Image) -> float:
    stat = ImageStat.Stat(img)
    return sum(stat.stddev) / 3.0


def pixel_diff_ratio(img_a: Image.Image, img_b: Image.Image, threshold: int = 18) -> float:
    """Return fraction of pixels [0..1] whose max RGB channel delta exceeds `threshold`."""
    if img_a.size != img_b.size:
        img_b = img_b.resize(img_a.size, Image.Resampling.BILINEAR)
    diff = ImageChops.difference(img_a, img_b)
    raw = diff.tobytes()
    total_pixels = img_a.size[0] * img_a.size[1]
    changed = 0
    for i in range(0, len(raw), 3):
        if raw[i] > threshold or raw[i + 1] > threshold or raw[i + 2] > threshold:
            changed += 1
    return changed / max(1, total_pixels)


def count_color_pixels(img: Image.Image, predicate: Callable[[int, int, int], bool]) -> int:
    raw = img.tobytes()
    count = 0
    for i in range(0, len(raw), 3):
        if predicate(raw[i], raw[i + 1], raw[i + 2]):
            count += 1
    return count


def is_orange_visor_pixel(r: int, g: int, b: int) -> bool:
    return r > 175 and 45 <= g <= 155 and b < 95 and (r - b) > 95


def is_cyan_led_pixel(r: int, g: int, b: int) -> bool:
    return b > 135 and g > 125 and r < 145 and (b - r) > 40
