import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DRAG_THRESHOLD_PX, LONG_PRESS_MS, REPEAT_MS, createCrossInteraction, directionOf } from "../../src/ui/interaction.js";
import { pointer } from "../helpers/mock-hass.js";

const DIRECTIONS = ["up", "right", "down", "left"];
let root;
let handle;
let pieces;
let cb;
let cross;
let holdMode;

function setup() {
  cb = { onPreview: vi.fn(), onFire: vi.fn(), onHold: vi.fn() };
  cross = createCrossInteraction({ handle, pieces, root, holdMode: (direction) => holdMode(direction), ...cb });
}

beforeEach(() => {
  vi.useFakeTimers();
  root = document.createElement("div");
  handle = document.createElement("div");
  pieces = Object.fromEntries(DIRECTIONS.map((direction) => [direction, document.createElement("button")]));
  root.append(...Object.values(pieces), handle);
  holdMode = () => "repeat";
  setup();
});

afterEach(() => {
  cross?.destroy();
  vi.useRealTimers();
});

const slide = (dx, dy) => {
  pointer(handle, "pointerdown", { clientX: 100, clientY: 100 });
  pointer(handle, "pointermove", { clientX: 100 + dx, clientY: 100 + dy });
};
const key = (target, name, extra = {}) => {
  const event = new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...extra });
  target.dispatchEvent(event);
  return event;
};

describe("directionOf", () => {
  it("takes the dominant axis, screen y grows downwards", () => {
    expect(directionOf(30, 5)).toBe("right");
    expect(directionOf(-30, 5)).toBe("left");
    expect(directionOf(5, 30)).toBe("down");
    expect(directionOf(5, -30)).toBe("up");
  });
});

describe("slide of the handle", () => {
  it.each([[30, 0, "right"], [-30, 0, "left"], [0, 30, "down"], [0, -30, "up"]])("dx %i dy %i runs %s on release", (dx, dy, direction) => {
    slide(dx, dy);
    expect(cb.onPreview).toHaveBeenLastCalledWith(direction, dx, dy);
    expect(cb.onFire).not.toHaveBeenCalled();
    pointer(handle, "pointerup", { clientX: 100 + dx, clientY: 100 + dy });
    expect(cb.onFire).toHaveBeenCalledExactlyOnceWith(direction);
    expect(cb.onPreview).toHaveBeenLastCalledWith(null, 0, 0);
  });

  it("does nothing below the threshold", () => {
    slide(DRAG_THRESHOLD_PX, 0);
    pointer(handle, "pointerup", { clientX: 100, clientY: 100 });
    expect(cb.onFire).not.toHaveBeenCalled();
  });

  it("runs nothing when the handle comes back to the middle before release", () => {
    slide(30, 0);
    pointer(handle, "pointermove", { clientX: 102, clientY: 100 });
    pointer(handle, "pointerup", { clientX: 102, clientY: 100 });
    expect(cb.onFire).not.toHaveBeenCalled();
  });

  it("runs nothing after pointercancel and falls back", () => {
    slide(30, 0);
    pointer(handle, "pointercancel", {});
    expect(cb.onFire).not.toHaveBeenCalled();
    expect(cb.onPreview).toHaveBeenLastCalledWith(null, 0, 0);
  });
});

describe("tap on a piece", () => {
  it("runs the direction of the piece on release", () => {
    pointer(pieces.left, "pointerdown", {});
    expect(cb.onPreview).toHaveBeenCalledWith("left", 0, 0);
    pointer(pieces.left, "pointerup", {});
    expect(cb.onFire).toHaveBeenCalledExactlyOnceWith("left");
  });
});

describe("hold", () => {
  it("repeats the direction while held and runs nothing more on release", () => {
    pointer(pieces.up, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS);
    expect(cb.onFire).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(REPEAT_MS * 3);
    expect(cb.onFire).toHaveBeenCalledTimes(4);
    pointer(pieces.up, "pointerup", {});
    expect(cb.onFire).toHaveBeenCalledTimes(4);
    vi.advanceTimersByTime(REPEAT_MS * 3);
    expect(cb.onFire).toHaveBeenCalledTimes(4);
  });

  it("runs the hold action once in mode once, and nothing on release", () => {
    holdMode = () => "once";
    pointer(pieces.down, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS + REPEAT_MS * 3);
    expect(cb.onHold).toHaveBeenCalledExactlyOnceWith("down");
    pointer(pieces.down, "pointerup", {});
    expect(cb.onFire).not.toHaveBeenCalled();
  });

  it("does not hold in mode none", () => {
    holdMode = () => "none";
    pointer(pieces.down, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS * 3);
    pointer(pieces.down, "pointerup", {});
    expect(cb.onFire).toHaveBeenCalledExactlyOnceWith("down");
    expect(cb.onHold).not.toHaveBeenCalled();
  });

  it("stops the repeat on pointercancel", () => {
    pointer(pieces.up, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS);
    pointer(pieces.up, "pointercancel", {});
    vi.advanceTimersByTime(REPEAT_MS * 5);
    expect(cb.onFire).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["cancel()", () => cross.cancel()],
    ["window blur", () => window.dispatchEvent(new Event("blur"))],
    ["pagehide", () => window.dispatchEvent(new Event("pagehide"))],
  ])("stops the repeat and the preview on %s without firing", (_name, trigger) => {
    pointer(pieces.up, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS);
    trigger();
    vi.advanceTimersByTime(REPEAT_MS * 5);
    expect(cb.onFire).toHaveBeenCalledTimes(1);
    expect(cb.onPreview).toHaveBeenLastCalledWith(null, 0, 0);
  });

  it("stops the repeat when the page gets hidden, not when it becomes visible", () => {
    pointer(pieces.up, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS);
    const hidden = vi.spyOn(document, "hidden", "get");
    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event("visibilitychange"));
    vi.advanceTimersByTime(REPEAT_MS);
    expect(cb.onFire).toHaveBeenCalledTimes(2);
    hidden.mockReturnValue(true);
    document.dispatchEvent(new Event("visibilitychange"));
    vi.advanceTimersByTime(REPEAT_MS * 5);
    expect(cb.onFire).toHaveBeenCalledTimes(2);
    hidden.mockRestore();
  });

  it("stops the repeat when the pointer capture is lost without a pointerup", () => {
    pointer(pieces.up, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS);
    pointer(pieces.up, "lostpointercapture", {});
    vi.advanceTimersByTime(REPEAT_MS * 5);
    expect(cb.onFire).toHaveBeenCalledTimes(1);
    expect(cb.onPreview).toHaveBeenLastCalledWith(null, 0, 0);
  });

  it("stops the repeat when destroyed", () => {
    pointer(pieces.up, "pointerdown", {});
    vi.advanceTimersByTime(LONG_PRESS_MS);
    cross.destroy();
    vi.advanceTimersByTime(REPEAT_MS * 5);
    expect(cb.onFire).toHaveBeenCalledTimes(1);
  });

  it("starts the hold over when the slide changes direction", () => {
    slide(30, 0);
    vi.advanceTimersByTime(LONG_PRESS_MS - 10);
    pointer(handle, "pointermove", { clientX: 100, clientY: 130 });
    vi.advanceTimersByTime(20);
    expect(cb.onFire).not.toHaveBeenCalled();
    vi.advanceTimersByTime(LONG_PRESS_MS);
    expect(cb.onFire).toHaveBeenCalledWith("down");
    expect(cb.onFire).not.toHaveBeenCalledWith("right");
  });
});

describe("keys", () => {
  it("runs the direction of an arrow key anywhere on the cross", () => {
    key(pieces.up, "ArrowLeft");
    key(handle, "ArrowDown");
    expect(cb.onFire.mock.calls).toEqual([["left"], ["down"]]);
  });

  it("runs the focused piece on Enter and Space", () => {
    key(pieces.right, "Enter");
    key(pieces.down, " ");
    expect(cb.onFire.mock.calls).toEqual([["right"], ["down"]]);
  });

  it("ignores Enter on the handle and other keys", () => {
    const enter = key(handle, "Enter");
    key(pieces.up, "a");
    expect(cb.onFire).not.toHaveBeenCalled();
    expect(enter.defaultPrevented).toBe(false);
  });

  it("repeats a held key no faster than the repeat interval, and only in mode repeat", () => {
    key(pieces.up, "ArrowUp");
    key(pieces.up, "ArrowUp", { repeat: true });
    expect(cb.onFire).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(REPEAT_MS);
    key(pieces.up, "ArrowUp", { repeat: true });
    expect(cb.onFire).toHaveBeenCalledTimes(2);
    holdMode = () => "once";
    vi.advanceTimersByTime(REPEAT_MS);
    key(pieces.up, "ArrowUp", { repeat: true });
    expect(cb.onFire).toHaveBeenCalledTimes(2);
  });
});
