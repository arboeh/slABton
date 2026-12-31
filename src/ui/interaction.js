// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Pointer-event gesture handling for a handle (or switch) element:
 * tap, double tap, hold and drag along the bar axis, plus keyboard control.
 * The controller is mode-agnostic; it only reports gestures through callbacks.
 */

import { pointerToFraction } from "../core/util.js";

export const DRAG_THRESHOLD_PX = 8;
export const LONG_PRESS_MS = 500;
export const DOUBLE_TAP_MS = 300;

/**
 * @typedef {object} InteractionOptions
 * @property {HTMLElement} handle - element receiving the pointer events
 * @property {HTMLElement} [rail] - travel area used to convert pointer to position;
 *   required whenever `isDraggable()` can return true
 * @property {boolean} [horizontal] - bar orientation, default true
 * @property {boolean} [reversed] - rtl mapping
 * @property {number} [handleLength] - handle size along the axis in px
 * @property {() => boolean} [isDraggable]
 * @property {() => boolean} [hasDoubleTap] - a double tap action is configured
 * @property {() => boolean} [hasHold] - a hold action is configured
 * @property {boolean} [holdDropsTap] - a tap still waiting for a second one stops waiting at the next press: held, it is dropped
 * @property {() => void} [onTap] - single tap (delayed while a double tap is possible), Enter / Space
 * @property {() => void} [onDoubleTap]
 * @property {() => void} [onHold] - long press, fired once while the pointer is held
 * @property {() => void} [onDragStart]
 * @property {(frac: number) => void} [onDrag] - logical position 0..1 while dragging
 * @property {(frac: number) => void} [onDragEnd] - final position on release
 * @property {() => void} [onDragCancel] - pointercancel during a drag
 * @property {(step: 1 | -1) => void} [onStep] - arrow keys, direction already mapped
 * @property {(event: Event) => boolean} [ignore] - true for an event that belongs to a control inside `handle` (it takes no part)
 */

/** Single tap with optional double-tap detection. */
function createTapDetector(opts) {
  let timer = null;
  // A waiting tap put aside while the next press is down (`holdDropsTap`).
  let parked = false;
  return {
    park() {
      if (!timer) return;
      clearTimeout(timer);
      timer = null;
      parked = true;
    },
    drop() {
      parked = false;
    },
    /** The press ended without a tap or a hold: the tap put aside counts after all. */
    release() {
      if (!parked) return;
      parked = false;
      opts.onTap?.();
    },
    tap() {
      if (!opts.hasDoubleTap?.()) {
        opts.onTap?.();
        return;
      }
      if (timer || parked) {
        clearTimeout(timer);
        timer = null;
        parked = false;
        opts.onDoubleTap?.();
        return;
      }
      timer = setTimeout(() => {
        timer = null;
        opts.onTap?.();
      }, DOUBLE_TAP_MS);
    },
    destroy() {
      clearTimeout(timer);
      timer = null;
      parked = false;
    },
  };
}

/**
 * Keyboard handler: Enter / Space tap, arrow keys step along the axis. A control without `onStep` leaves the arrow keys alone
 * (the page scrolls), so a plain button such as the handle text does not trap them.
 */
function createKeyHandler(opts, horizontal) {
  const forward = horizontal ? "ArrowRight" : "ArrowUp";
  const backward = horizontal ? "ArrowLeft" : "ArrowDown";
  return (event) => {
    if (opts.ignore?.(event)) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      opts.onTap?.();
    } else if (opts.onStep && (event.key === forward || event.key === backward)) {
      event.preventDefault();
      // A held key repeats: one press is one step, otherwise every repeat would call a service.
      if (event.repeat) return;
      const step = event.key === forward ? 1 : -1;
      opts.onStep(opts.reversed ? -step : step);
    }
  };
}

/** Pointer gesture tracking: down / move / up / cancel with hold and drag detection. */
function createPointerTracker(opts, horizontal, tapDetector) {
  const { handle } = opts;
  let gesture = null;

  function toFraction(event) {
    const rect = opts.rail.getBoundingClientRect();
    return pointerToFraction({
      coord: horizontal ? event.clientX : event.clientY,
      start: horizontal ? rect.left : rect.top,
      size: horizontal ? rect.width : rect.height,
      handleLen: opts.handleLength ?? 0,
      horizontal,
      reversed: Boolean(opts.reversed),
    });
  }

  function finish() {
    if (!gesture) return null;
    const done = gesture;
    clearTimeout(done.holdTimer);
    try {
      handle.releasePointerCapture?.(done.id);
    } catch {
      /* capture already released */
    }
    gesture = null;
    return done;
  }

  function startHoldTimer() {
    const current = gesture;
    current.holdTimer = setTimeout(() => {
      if (gesture === current && !current.dragging && !current.cancelled) {
        current.held = true;
        tapDetector.drop();
        opts.onHold?.();
      }
    }, LONG_PRESS_MS);
  }

  function onDown(event) {
    if (gesture || opts.ignore?.(event) || (event.button != null && event.button !== 0)) return;
    gesture = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      dragging: false, held: false, cancelled: false, frac: null, holdTimer: null,
    };
    try {
      handle.setPointerCapture?.(event.pointerId);
    } catch {
      /* synthetic pointer, no capture */
    }
    if (opts.holdDropsTap) tapDetector.park();
    if (opts.hasHold?.()) startHoldTimer();
  }

  /** Decide whether the movement starts a drag, cancels the gesture or is still a tap. */
  function classifyMove(event) {
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    const along = Math.abs(horizontal ? dx : dy);
    const cross = Math.abs(horizontal ? dy : dx);
    if (opts.isDraggable?.() && along > DRAG_THRESHOLD_PX && along >= cross) return "drag";
    return Math.max(along, cross) > DRAG_THRESHOLD_PX ? "cancel" : "tap";
  }

  function onMove(event) {
    if (!gesture || event.pointerId !== gesture.id) return;
    // A fired hold ends the gesture: moving afterwards must not start a drag on top of it.
    if (gesture.held) return;
    if (!gesture.dragging) {
      const kind = classifyMove(event);
      if (kind === "tap") return;
      clearTimeout(gesture.holdTimer);
      if (kind === "cancel") {
        gesture.cancelled = true;
        return;
      }
      gesture.dragging = true;
      opts.onDragStart?.();
    }
    if (event.cancelable) event.preventDefault();
    gesture.frac = toFraction(event);
    opts.onDrag?.(gesture.frac);
  }

  function onUp(event) {
    if (!gesture || event.pointerId !== gesture.id) return;
    const done = finish();
    if (done.dragging) {
      opts.onDragEnd?.(done.frac ?? toFraction(event));
      return;
    }
    if (done.held) return;
    if (done.cancelled) tapDetector.release();
    else tapDetector.tap();
  }

  function onCancel(event) {
    if (!gesture || event.pointerId !== gesture.id) return;
    const done = finish();
    if (done.dragging) opts.onDragCancel?.();
    else if (!done.held) tapDetector.release();
  }

  return { onDown, onMove, onUp, onCancel, finish };
}

/**
 * Attach gesture handling to `opts.handle`.
 * @param {InteractionOptions} opts
 * @returns {{ cancel: () => void, destroy: () => void }} `cancel` drops a running gesture and a tap that waits for a second one
 */
export function createInteraction(opts) {
  const { handle } = opts;
  const horizontal = opts.horizontal !== false;
  const tapDetector = createTapDetector(opts);
  const pointer = createPointerTracker(opts, horizontal, tapDetector);
  const onKey = createKeyHandler(opts, horizontal);
  const stopMenu = (event) => event.preventDefault();

  const listeners = [
    ["pointerdown", pointer.onDown],
    ["pointermove", pointer.onMove],
    ["pointerup", pointer.onUp],
    ["pointercancel", pointer.onCancel],
    ["keydown", onKey],
    ["contextmenu", stopMenu],
  ];
  for (const [type, listener] of listeners) handle.addEventListener(type, listener);

  const cancel = () => {
    tapDetector.destroy();
    pointer.finish();
  };

  return {
    cancel,
    destroy() {
      cancel();
      for (const [type, listener] of listeners) handle.removeEventListener(type, listener);
    },
  };
}

/** Interval of the repeat while a direction is held, in ms. */
export const REPEAT_MS = 300;

const ARROW_DIRECTION = { ArrowUp: "up", ArrowRight: "right", ArrowDown: "down", ArrowLeft: "left" };

/** Direction of a movement: the dominant axis (screen y grows downwards). */
export function directionOf(dx, dy) {
  return Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? "right" : "left") : (dy >= 0 ? "down" : "up");
}

/**
 * @typedef {object} CrossOptions
 * @property {HTMLElement} handle - the middle handle (dragged)
 * @property {Record<string, HTMLElement>} pieces - the piece of each direction (`up`, `right`, `down`, `left`); tap and keys
 * @property {HTMLElement} root - receives the arrow keys
 * @property {(direction: string) => "repeat" | "once" | "none"} holdMode - what holding a direction does
 * @property {(direction: string | null, dx: number, dy: number) => void} [onPreview] - the handle follows a direction (`null`: back in the middle)
 * @property {(direction: string) => void} onFire - the action of a direction (tap, slide release, repeat)
 * @property {(direction: string) => void} [onHold] - `hold_action` of a direction (holdMode "once")
 * @property {() => void} [onHandleTap] - a press and release on the handle without a slide (a tap on the handle itself)
 * @property {() => void} [onHandleHold] - the handle held without a slide: runs once after `LONG_PRESS_MS`, then every `REPEAT_MS`; the release is no tap
 */

/**
 * Gestures of a traverseshift. A slide of the handle (or a tap / press on a piece) picks a direction; the action runs on release,
 * and the handle falls back. Held long enough, the direction repeats its tap action (`holdMode` "repeat"), or runs its hold action
 * once ("once"); a repeat or hold replaces the action on release. Arrow keys on the cross run a direction, Enter / Space the piece
 * that has the focus. Mode-agnostic: it reports only through the callbacks.
 * @param {CrossOptions} opts
 * @returns {{ destroy: () => void }}
 */
export function createCrossInteraction(opts) {
  const { handle, pieces, root } = opts;
  let gesture = null;
  let lastKeyFire = 0;

  const clearTimers = () => {
    clearTimeout(gesture?.holdTimer);
    clearInterval(gesture?.repeatTimer);
  };

  function startHold(direction) {
    const mode = opts.holdMode(direction);
    if (mode === "none") return;
    gesture.holdTimer = setTimeout(() => {
      if (!gesture || gesture.dir !== direction) return;
      gesture.held = true;
      if (mode === "once") {
        opts.onHold?.(direction);
        return;
      }
      opts.onFire(direction);
      gesture.repeatTimer = setInterval(() => opts.onFire(direction), REPEAT_MS);
    }, LONG_PRESS_MS);
  }

  /** Switch to `direction` (null: back in the middle); the hold starts over for the new direction. */
  function setDirection(direction, dx = 0, dy = 0) {
    if (gesture.dir !== direction) {
      clearTimers();
      gesture.held = false;
      gesture.dir = direction;
      if (direction) gesture.moved = true;
      if (direction) startHold(direction);
    }
    opts.onPreview?.(direction, dx, dy);
  }

  function begin(event, via, direction) {
    if (gesture || (event.button != null && event.button !== 0)) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, via, dir: null, moved: false, held: false, holdTimer: null, repeatTimer: null };
    watchPage(true);
    try {
      event.currentTarget.setPointerCapture?.(event.pointerId);
    } catch {
      /* synthetic pointer, no capture */
    }
    if (direction) setDirection(direction, 0, 0);
    if (via === "handle" && opts.onHandleHold) startHandleHold();
  }

  /** Holding the handle still repeats `onHandleHold`, after the same delay as a held piece. */
  function startHandleHold() {
    gesture.holdTimer = setTimeout(() => {
      if (!gesture || gesture.dir || gesture.moved) return;
      gesture.held = true;
      opts.onHandleHold();
      gesture.repeatTimer = setInterval(() => opts.onHandleHold(), REPEAT_MS);
    }, LONG_PRESS_MS);
  }

  function end(fire) {
    if (!gesture) return;
    const done = gesture;
    clearTimers();
    gesture = null;
    watchPage(false);
    if (fire && done.dir && !done.held) opts.onFire(done.dir);
    else if (fire && !done.dir && !done.moved && !done.held && done.via === "handle") opts.onHandleTap?.(done.x, done.y);
    opts.onPreview?.(null, 0, 0);
  }

  function onHandleMove(event) {
    if (!gesture || gesture.via !== "handle" || event.pointerId !== gesture.id) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) <= DRAG_THRESHOLD_PX && !gesture.dir) return;
    if (event.cancelable) event.preventDefault();
    // Back inside the threshold: no direction (the release does nothing).
    const direction = Math.max(Math.abs(dx), Math.abs(dy)) <= DRAG_THRESHOLD_PX ? null : directionOf(dx, dy);
    setDirection(direction, dx, dy);
  }

  const onUp = (event) => {
    if (gesture && event.pointerId === gesture.id) end(true);
  };
  const onCancel = (event) => {
    if (gesture && event.pointerId === gesture.id) end(false);
  };

  function onKey(event) {
    const arrow = ARROW_DIRECTION[event.key];
    const piece = Object.entries(pieces).find(([, el]) => el === event.target)?.[0];
    const direction = arrow ?? ((event.key === "Enter" || event.key === " ") ? piece : null);
    if (!direction) return;
    event.preventDefault();
    // A held key repeats like a held pointer, but only when the direction repeats its tap action, and not faster than REPEAT_MS.
    if (event.repeat && (opts.holdMode(direction) !== "repeat" || Date.now() - lastKeyFire < REPEAT_MS)) return;
    lastKeyFire = Date.now();
    opts.onFire(direction);
  }

  const listeners = [];
  const listen = (target, type, listener) => {
    target.addEventListener(type, listener);
    listeners.push([target, type, listener]);
  };
  listen(handle, "pointerdown", (event) => begin(event, "handle", null));
  listen(handle, "pointermove", onHandleMove);
  for (const target of [handle, ...Object.values(pieces)]) {
    listen(target, "pointerup", onUp);
    listen(target, "pointercancel", onCancel);
    // Capture lost without a pointerup (element re-rendered, browser took the pointer): the gesture is over, a held repeat must stop.
    listen(target, "lostpointercapture", onCancel);
    listen(target, "contextmenu", (event) => event.preventDefault());
  }
  for (const [direction, el] of Object.entries(pieces)) listen(el, "pointerdown", (event) => begin(event, "piece", direction));
  listen(root, "keydown", onKey);

  // Losing focus, leaving the page or hiding it ends a gesture without firing: no pointerup arrives, so a held repeat would never stop.
  // These listeners sit on window/document, so they only live while a gesture runs (a card HA drops for good never reaches destroy()).
  const doc = root.ownerDocument;
  const win = doc?.defaultView;
  const abort = () => end(false);
  const onHidden = () => {
    if (doc.hidden) abort();
  };
  const watchPage = (on) => {
    const method = on ? "addEventListener" : "removeEventListener";
    win?.[method]("blur", abort);
    win?.[method]("pagehide", abort);
    doc?.[method]("visibilitychange", onHidden);
  };

  return {
    /** End a running gesture without firing (card removed from the page, focus lost). */
    cancel: abort,
    destroy() {
      clearTimers();
      gesture = null;
      watchPage(false);
      for (const [target, type, listener] of listeners) target.removeEventListener(type, listener);
    },
  };
}
