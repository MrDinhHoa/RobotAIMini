"""Shared constants, viewports, targets, and requirement contracts for E2E tests."""

import os
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]

# The suite was written for the Ø60 robot in the lab scene; T4-08 and T4-09 open the real defaults
BASELINE_QUERY = "?xe=60&canh=lab"
DEFAULT_HTTP_URL = os.environ.get("E2E_TARGET_URL", "http://localhost:5173/" + BASELINE_QUERY)
_SINGLE_HTML = REPO_ROOT / "dist-single" / "robot_mecanum_3d_studio.html"
SINGLE_HTML_PATH = str(_SINGLE_HTML)
DEFAULT_FILE_URL = _SINGLE_HTML.as_uri() + BASELINE_QUERY
DOCS_MD_PATH = str(REPO_ROOT / "THIET_KE_KHUNG_VO_VA_BO_TRI_LINH_KIEN.md")

CHROME_PATH = os.environ.get("CHROME_PATH") or (
    r"C:\Program Files\Google\Chrome\Application\chrome.exe"
    if sys.platform == "win32"
    else "/usr/bin/google-chrome"
)
# E2E_GPU=1 renders on the real GPU (much faster); the default is CPU SwiftShader, which works anywhere.
CHROME_ARGS = ["--enable-webgl", "--ignore-gpu-blocklist"]
if os.environ.get("E2E_GPU") != "1":
    CHROME_ARGS += ["--use-gl=angle", "--use-angle=swiftshader"]

# Viewports (PC & Samsung Galaxy Tab S10 FE + narrow edge)
PC_1440x900 = {
    "name": "PC_1440x900",
    "viewport": {"width": 1440, "height": 900},
    "has_touch": False,
    "is_mobile": False,
    "device_scale_factor": 1,
}

TAB_PORTRAIT_720x1152 = {
    "name": "TAB_PORTRAIT_720x1152",
    "viewport": {"width": 720, "height": 1152},
    "has_touch": True,
    "is_mobile": True,
    "device_scale_factor": 2,
}

TAB_LANDSCAPE_1152x720 = {
    "name": "TAB_LANDSCAPE_1152x720",
    "viewport": {"width": 1152, "height": 720},
    "has_touch": True,
    "is_mobile": True,
    "device_scale_factor": 2,
}

MOBILE_390x844 = {
    "name": "MOBILE_390x844",
    "viewport": {"width": 390, "height": 844},
    "has_touch": True,
    "is_mobile": True,
    "device_scale_factor": 2,
}

# Mechanical & Contract Constants (PROJECT.md § Interface Contracts & Feature Inventory)
LEN_MIN = 180
LEN_DEFAULT = 220
LEN_MAX = 280
LEN_STEP = 10

BODY_W_MM = 156
WALL_THICKNESS_RANGE = (2.5, 3.0)
FDM_TOLERANCE_RANGE = (0.3, 0.4)
VISOR_TILT_RANGE = (8.0, 12.0)

WHEEL_60_SPEC = {
    "wheelR": 30,
    "wheelW": 30,
    "groundClearance": (16, 20),
    "totalH": (122, 130),
    "minTotalW": 220,
    "minSideGap": 6,
}

WHEEL_80_SPEC = {
    "wheelR": 40,
    "wheelW": 38,
    "groundClearance": (24, 28),
    "totalH": (132, 142),
    "minTotalW": 236,
    "minSideGap": 7,
}

REQUIRED_PART_IDS = [
    "shell",
    "chassis",
    "mecanum",
    "battery",
    "buck",
    "driver",
    "esp32",
    "s3",
    "oled",
    "audio",
    "hcsr04",
]

SHELL_MODES = {
    "solid": "Vỏ kín",
    "xray": "X-Ray",
    "cutaway": "Tách lớp",
    "skeleton": "Khung trần",
}

QUALITY_MODES = {
    "high": "Cao",
    "eco": "Tiết kiệm",
}

CAMERA_PRESETS = ("iso", "front", "side", "top")

REQUIRED_VIETNAMESE_STRINGS = [
    "DỪNG KHẨN CẤP",
    "XIAOZHI SẴN SÀNG",
    "Vỏ kín",
    "X-Ray",
    "Tách lớp",
    "Khung trần",
    "Cao",
    "Tiết kiệm",
    "Cận linh kiện",
]

BANNED_ENGLISH_STRINGS = [
    "E-STOP ACTIVE",
    "XIAOZHI READY",
    "DIAG FL",
    "STRAFE RIGHT",
    "SPIN 360",
    "AI ACTIVE",
]

DOCS_REQUIRED_TOKENS = [
    "220",
    "156",
    "126",
    "136",
    "TB6612FNG",
    "ESP32",
    "ESP32-S3",
    "LM2596",
    "18650",
    "OLED",
    "INMP441",
    "MAX98357A",
    "HC-SR04",
    "Mecanum",
]
