"""Record the slABton promo video (about 70 s) from the real card.

Usage (after `npm run build`; needs playwright and ffmpeg on PATH):
    python scripts/promo/make-promo.py

Renders scripts/promo/promo.html with docs/demo-app/slabton.js and the mock Home
Assistant, drives the handles with real mouse drags and writes
docs/assets/promo/slabton-promo.{mp4,webm,gif} plus a poster image.
"""

import functools
import http.server
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from typing import Any

from playwright.sync_api import Page, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
OUT = ROOT / "docs" / "assets" / "promo"
WIDTH, HEIGHT = 1280, 720
GIF_FILTER = (
    "fps=11,scale=800:-1:flags=lanczos,split[a][b];"
    "[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=bayer:bayer_scale=4"
)


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        """Silence per-request logging."""


def serve() -> tuple[http.server.ThreadingHTTPServer, str]:
    handler = functools.partial(QuietHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_address[1]}/scripts/promo/promo.html"


def box(page: Page, selector: str) -> Any:
    result = page.locator(selector).bounding_box()
    if result is None:
        raise RuntimeError(f"not visible: {selector}")
    return result


def drag(page: Page, scene: str, fraction: float, duration_ms: int = 600, card: int = 0) -> None:
    """Drag the handle of the `card`-th card in `scene` to `fraction` (0..1) of the bar in `duration_ms`."""
    handle = box(page, f"#{scene} .handle >> nth={card}")
    bar = box(page, f"#{scene} .bar >> nth={card}")
    start_x, y = handle["x"] + handle["width"] / 2, handle["y"] + handle["height"] / 2
    half = handle["width"] / 2
    target_x = bar["x"] + half + fraction * (bar["width"] - 2 * half)
    page.mouse.move(start_x, y)
    page.mouse.down()
    began = time.monotonic()
    while (progress := (time.monotonic() - began) * 1000 / duration_ms) < 1:
        eased = 1 - (1 - progress) ** 3  # ease-out; mouse calls pace the frames
        page.mouse.move(start_x + (target_x - start_x) * eased, y)
    page.mouse.move(target_x, y)
    page.mouse.up()


def set_value(page: Page, entity_id: str, value: float) -> None:
    page.evaluate("(a) => call('input_number', 'set_value', { value: a[1] }, { entity_id: a[0] })", [entity_id, value])


def arm(page: Page, selector: str, direction: str) -> None:
    """Click the outer end of an arm (the handle covers its middle) in `direction`."""
    area = box(page, selector)
    inset = 6
    x = area["x"] + (inset if direction == "left" else area["width"] - inset if direction == "right" else area["width"] / 2)
    y = area["y"] + (inset if direction == "up" else area["height"] - inset if direction == "down" else area["height"] / 2)
    page.mouse.click(x, y)


def set_values(page: Page, entity_id: str, values: tuple[float, ...], wait_ms: int) -> None:
    for value in values:
        set_value(page, entity_id, value)
        page.wait_for_timeout(wait_ms)


def scene_rotary(page: Page) -> None:
    page.evaluate("show('s-rotary')")  # the dial turns one option per tap on the long arm
    page.wait_for_timeout(900)
    for _ in range(4):
        arm(page, "#s-rotary .pc-on", "right")
        page.wait_for_timeout(900)
    arm(page, "#s-rotary .pc-back", "left")
    page.wait_for_timeout(900)
    arm(page, "#s-rotary .pc-back", "left")
    page.wait_for_timeout(800)


def slide(page: Page, scene: str, direction: str, move_ms: int = 450, hold_ms: int = 300) -> None:
    """Drag the handle of a cross card towards the arm in `direction`, hold, and let it fall back."""
    handle = box(page, f"#{scene} .knob")
    target = box(page, f"#{scene} .pc-{direction}")
    x, y = handle["x"] + handle["width"] / 2, handle["y"] + handle["height"] / 2
    end_x = x if direction in ("up", "down") else target["x"] + (0 if direction == "left" else target["width"])
    end_y = y if direction in ("left", "right") else target["y"] + (0 if direction == "up" else target["height"])
    page.mouse.move(x, y)
    page.mouse.down()
    began = time.monotonic()
    while (progress := (time.monotonic() - began) * 1000 / move_ms) < 1:
        eased = 1 - (1 - progress) ** 3
        page.mouse.move(x + (end_x - x) * eased, y + (end_y - y) * eased)
    page.mouse.move(end_x, end_y)
    page.wait_for_timeout(hold_ms)
    page.mouse.up()


# Six levels on the ring: the ring turns when the cross arms switch the level, the long arm steps the dial.
# Slides along the bar step the dial, slides across it switch the level.
ROTIFERA_SLIDES = ("right", "up", "right", "up", "down", "down")


def tap(page: Page, selector: str) -> None:
    area = box(page, selector)
    page.mouse.click(area["x"] + area["width"] / 2, area["y"] + area["height"] / 2)


def scene_rotifera(page: Page) -> None:
    page.evaluate("show('s-rotifera')")  # slide the handle across the bar to switch the level, or tap one on the ring
    page.wait_for_timeout(900)
    for direction in ROTIFERA_SLIDES:
        slide(page, "s-rotifera", direction)
        page.wait_for_timeout(700 if direction in ("up", "down") else 500)
    for pick in (1, 2):  # tap another level on the ring
        tap(page, f"#s-rotifera .rf-place:not(.rf-arm):not(.rf-active) .rf-hit >> visible=true >> nth={pick}")
        page.wait_for_timeout(1000)
    page.wait_for_timeout(200)


def scene_planum(page: Page) -> None:
    page.evaluate("show('s-planum')")  # one level per camera: the dial turns, the ring switches
    page.wait_for_timeout(1000)
    for slot in (0, 1):
        tap(page, f"#s-planum .pl-ph[data-slot='{slot}'] .pl-ic")
        page.wait_for_timeout(700)
    arm(page, "#s-planum .pc-on", "right")
    page.wait_for_timeout(1000)
    for slot in (1, 3, 4):
        tap(page, f"#s-planum .pl-ph[data-slot='{slot}'] .pl-ic")
        page.wait_for_timeout(650)
    arm(page, "#s-planum .pc-on", "right")
    page.wait_for_timeout(1000)
    for slot in (1, 2):
        tap(page, f"#s-planum .pl-ph[data-slot='{slot}'] .pl-ic")
        page.wait_for_timeout(800)
    page.wait_for_timeout(300)


def scene_orbis(page: Page) -> None:
    page.evaluate("show('s-orbis')")  # tap a place to send its option, tap the handle for the next one, double tap for the previous
    page.wait_for_timeout(900)
    for slot in (3, 1, 4):
        tap(page, f"#s-orbis .ob-ph[data-slot='{slot}'] .ob-tx")
        page.wait_for_timeout(900)
    for _ in range(2):
        tap(page, "#s-orbis .knob")
        page.wait_for_timeout(1000)
    handle = box(page, "#s-orbis .knob")
    page.mouse.dblclick(handle["x"] + handle["width"] / 2, handle["y"] + handle["height"] / 2)
    page.wait_for_timeout(1200)


def scene_stickshift(page: Page) -> None:
    page.evaluate("show('s-new')")  # tap a point to jump straight to its state
    page.wait_for_timeout(700)
    for index in (2, 0, 1, 2, 0):
        page.locator("#s-new .sx-pt").nth(index).click()
        page.wait_for_timeout(750)
    page.wait_for_timeout(500)


def scene_traverse(page: Page) -> None:
    page.evaluate("show('s-traverse')")  # slide the handle into an arm: its action runs, the handle falls back
    page.wait_for_timeout(900)
    for direction in ("up", "right", "down", "left"):
        slide(page, "s-traverse", direction)
        page.wait_for_timeout(550)
    page.wait_for_timeout(300)


def scene_value(page: Page) -> None:
    page.evaluate("show('s-value')")
    page.wait_for_timeout(500)
    set_values(page, "sensor.battery_soc", (72, 81, 90, 98, 78, 55, 87), 260)
    page.wait_for_timeout(250)


def scene_double(page: Page) -> None:
    page.evaluate("show('s-double')")
    page.wait_for_timeout(900)
    for battery, power in ((30, 1500), (82, 4200), (55, 5800), (12, 900), (64, 3200)):
        set_value(page, "sensor.battery_soc", battery)
        set_value(page, "sensor.home_power", power)
        page.wait_for_timeout(900)
    page.wait_for_timeout(300)


def scene_thresholds(page: Page) -> None:
    page.evaluate("show('s-thresholds')")
    page.wait_for_timeout(800)
    set_values(page, "sensor.home_power", (1200, 2600, 4800, 9400, 3200), 750)
    set_values(page, "sensor.battery_soc", (22, 90, 64), 600)
    page.wait_for_timeout(300)


def scene_segments(page: Page) -> None:
    page.evaluate("show('s-segments')")  # segmented cover and a bare power bar
    page.wait_for_timeout(700)
    drag(page, "s-segments", 0.3, 900, card=0)
    page.wait_for_timeout(300)
    set_values(page, "sensor.home_power", (7800, 10400, 2600, 5900), 420)
    drag(page, "s-segments", 1.0, 900, card=0)
    page.wait_for_timeout(500)


# Double bar with a log side (discharging, 1 to 10000 W) and a linear side (charging, 0 to 11000 W): (discharging, charging) in W.
DOUBLE_LOG_VALUES = ((3, 0), (60, 0), (900, 0), (7500, 0), (0, 2500), (0, 9500))


def scene_log(page: Page) -> None:
    page.evaluate("show('s-log')")  # logarithmic bar: every decade gets the same width, also per side of the double bar
    page.wait_for_timeout(800)
    set_values(page, "sensor.home_power", (1500, 12000, 80000, 4000), 850)
    for discharging, charging in DOUBLE_LOG_VALUES:
        set_value(page, "sensor.ev_discharge_power", discharging)
        set_value(page, "sensor.battery_charge_limit", charging)
        page.wait_for_timeout(800)
    page.wait_for_timeout(300)


def timeline(page: Page) -> None:
    page.evaluate("show('intro')")
    page.wait_for_timeout(1500)
    for scene in (scene_rotary, scene_rotifera, scene_planum, scene_orbis, scene_stickshift, scene_traverse, scene_value, scene_double,
                  scene_thresholds, scene_segments, scene_log):
        scene(page)
    page.evaluate("show('outro')")
    page.wait_for_timeout(1300)


def ffmpeg(raw: pathlib.Path, *args: str, start: str) -> None:
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-ss", start, "-i", str(raw), *args], check=True)


def encode(raw: pathlib.Path, trim: str) -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    ffmpeg(raw, "-vf", "format=yuv420p", "-c:v", "libx264", "-crf", "17", "-preset", "slow",
           "-movflags", "+faststart", "-an", str(OUT / "slabton-promo.mp4"), start=trim)
    ffmpeg(raw, "-c:v", "libvpx-vp9", "-crf", "30", "-b:v", "0", "-an", str(OUT / "slabton-promo.webm"), start=trim)
    # From the mp4, not the raw recording: its noise would grow the gif past 10 MB.
    ffmpeg(OUT / "slabton-promo.mp4", "-vf", GIF_FILTER, str(OUT / "slabton-promo.gif"), start="0")
    ffmpeg(raw, "-frames:v", "1", str(OUT / "slabton-promo-poster.png"), start=f"{float(trim) + 5.0:.2f}")


def main() -> None:
    if not shutil.which("ffmpeg"):
        sys.exit("ffmpeg not found on PATH")
    built = ROOT / "dist" / "slabton.js"
    if not built.exists():
        sys.exit("dist/slabton.js missing, run `npm run build` first")
    shutil.copyfile(built, ROOT / "docs" / "demo-app" / "slabton.js")
    server, url = serve()
    tmp = pathlib.Path(tempfile.mkdtemp(prefix="slabton-promo-"))
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
            context = browser.new_context(
                viewport={"width": WIDTH, "height": HEIGHT}, record_video_dir=str(tmp),
                record_video_size={"width": WIDTH, "height": HEIGHT},
                locale="en-US", color_scheme="dark",
            )
            page = context.new_page()
            # The mock fetches icons.json next to the page; serve the demo's copy.
            page.route("**/icons.json", lambda route: route.fulfill(path=str(ROOT / "docs" / "demo-app" / "icons.json")))
            started = time.monotonic()
            page.goto(url)
            page.wait_for_selector("slabton-card", state="attached")
            page.wait_for_timeout(600)
            trim = f"{time.monotonic() - started - 0.1:.2f}"  # skip the blank load phase
            timeline(page)
            context.close()
            browser.close()
        encode(next(tmp.glob("*.webm")), trim)
    finally:
        server.shutdown()
        shutil.rmtree(tmp, ignore_errors=True)
    print(f"wrote promo to {OUT}")


if __name__ == "__main__":
    main()
