// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Shared constants: action and mode identifiers (no string literals scattered
 * over the modules), sizing defaults and a few state lists.
 */

/** Action identifiers understood by the card. */
export const ACTION = Object.freeze({
  NONE: "none",
  TOGGLE: "toggle",
  PERFORM: "perform-action",
  CALL_SERVICE: "call-service", // legacy alias of PERFORM
  MORE_INFO: "more-info",
  NAVIGATE: "navigate",
  URL: "url",
  CYCLE: "cycle",
  CYCLE_BACK: "cycle_back",
});

/** Actions the HA action picker offers that this card does not implement. */
export const IGNORED_HA_ACTIONS = Object.freeze(["default", "assist", "fire-dom-event"]);

export const ACTION_TYPES = Object.freeze(Object.values(ACTION));

export const MODE = Object.freeze({
  STATE: "state",
  LOCK: "lock",
  VALUE: "value",
  COUNTER: "counter",
  TIMER: "timer",
  CLOCK: "clock",
  TRAVERSE: "traverse",
  ROTARY: "rotary",
  ROTIFERA: "rotifera",
  PLANUM: "planum",
  ORBIS: "orbis",
});
export const MODES = Object.freeze(Object.values(MODE));

/**
 * Modes that only display information (the handle cannot be dragged). The value
 * mode is not listed: it is draggable for the domains in VALUE_SETTABLE_DOMAINS.
 */
export const READ_ONLY_MODES = Object.freeze([MODE.COUNTER, MODE.TIMER, MODE.CLOCK]);

/** Traverseshift: the four directions in focus order (up, right, down, left) and their default icons. */
export const TRAVERSE_DIRECTIONS = Object.freeze(["up", "right", "down", "left"]);
export const TRAVERSE_ICONS = Object.freeze({
  up: "mdi:chevron-up", right: "mdi:chevron-right", down: "mdi:chevron-down", left: "mdi:chevron-left",
});

/**
 * `bar_length` (rotaryshift, horizontal): the bar is as long as handle and arms make it (`auto`) or as wide as the card (`full`; the long
 * arm takes the surplus, handle and short arm keep their place).
 */
export const BAR_LENGTHS = Object.freeze(["auto", "full"]);
export const DEFAULT_BAR_LENGTH = "auto";
/** `handle_effect` (rotaryshift, traverseshift): a flat handle (default) or a raised, half-round one (light spot, shade, softer shadow). */
export const HANDLE_EFFECTS = Object.freeze(["flat", "raised"]);
export const DEFAULT_HANDLE_EFFECT = "flat";

/** `handle_content` a mode starts with: read-only modes and value show their text, the others an icon. */
export const defaultHandleContent = (mode) => (READ_ONLY_MODES.includes(mode) || mode === MODE.VALUE ? "text" : "icon");

/** Domains whose number the value mode can set by dragging (`<domain>.set_value`). */
export const VALUE_SETTABLE_DOMAINS = Object.freeze(["input_number", "number"]);

/**
 * Cover entities (value mode): the position 0 (closed) .. 100 (open) is the attribute `current_position`, set with
 * `cover.set_cover_position`. `COVER_FEATURE` are the `supported_features` bits of Home Assistant's cover entity.
 */
export const COVER_DOMAIN = "cover";
export const COVER_POSITION_ATTRIBUTE = "current_position";
export const COVER_POSITION_UNIT = "%";
export const COVER_FEATURE = Object.freeze({ OPEN: 1, CLOSE: 2, SET_POSITION: 4, STOP: 8 });
/** Cover states the card knows (the HA `cover` states). */
export const COVER_STATE = Object.freeze({ OPEN: "open", CLOSED: "closed", OPENING: "opening", CLOSING: "closing" });
/** Handle icon of a cover without `icon` (own icon of the entity wins), per state. */
export const COVER_ICONS = Object.freeze({
  [COVER_STATE.OPEN]: "mdi:window-shutter-open",
  [COVER_STATE.CLOSED]: "mdi:window-shutter",
  [COVER_STATE.OPENING]: "mdi:arrow-up",
  [COVER_STATE.CLOSING]: "mdi:arrow-down",
});
export const COVER_DEFAULT_ICON = COVER_ICONS[COVER_STATE.CLOSED];

/** State of a switched-off light or media player. */
export const STATE_OFF = "off";
export const LIGHT_DOMAIN = "light";
export const MEDIA_PLAYER_DOMAIN = "media_player";
/** Brightness steps per percent (`brightness` is 0..255). */
const BRIGHTNESS_PER_PERCENT = 2.55;
/** Percentage points a reported value may be off a held one (`pendingTolerance`): light, player (steps of 0.05). */
const LIGHT_PENDING_TOLERANCE = 1;
const PLAYER_PENDING_TOLERANCE = 5;
/** `supported_features` bit of `media_player.volume_set`. */
export const MEDIA_PLAYER_VOLUME_SET = 4;
/** The only color mode of a light that cannot be dimmed. */
const LIGHT_ONOFF_MODE = "onoff";
/** `supported_features` bits of a media player that decide the tap: pause, play, turn on, turn off. */
const MEDIA_PLAYER_PAUSE = 1;
const MEDIA_PLAYER_TURN_ON = 128;
const MEDIA_PLAYER_TURN_OFF = 256;
const MEDIA_PLAYER_PLAY = 16384;
/** `supported_features` bits of the media keys that have no tap role: previous track, next track, stop. */
const MEDIA_PLAYER_PREVIOUS_TRACK = 16;
const MEDIA_PLAYER_NEXT_TRACK = 32;
const MEDIA_PLAYER_STOP = 4096;

/** `supported_features` of a media player as a number, 0 when missing or not a number. */
export const playerFeatures = (stateObj) => {
  const features = Number(stateObj?.attributes?.supported_features);
  return Number.isFinite(features) ? features : 0;
};

/**
 * Media keys (stickshift on a `media_player` without `states`): the points of the gate, in this order. Per key:
 *  - `value`: the point's state value; `service`: the `media_player` service a tap calls on the entity
 *  - `feature`: the `supported_features` bit the player needs for the key (a key it does not support is not drawn)
 *  - `icon`, `labelKey` (dictionary key of its name)
 *  - `playerStates`: states of the player that make the key the active point; none for an action key
 *  - `momentary`: an action point (previous / next track): it never becomes active, the handle never rests on it
 */
const mediaKey = (fields) => Object.freeze({ momentary: false, playerStates: Object.freeze([]), ...fields });
export const MEDIA_KEYS = Object.freeze([
  mediaKey({
    value: "previous", service: "media_previous_track", feature: MEDIA_PLAYER_PREVIOUS_TRACK, icon: "mdi:skip-previous",
    labelKey: "media_key.previous", momentary: true,
  }),
  mediaKey({
    value: "stop", service: "media_stop", feature: MEDIA_PLAYER_STOP, icon: "mdi:stop", labelKey: "media_key.stop",
    playerStates: Object.freeze(["idle", "standby", "off", "on"]),
  }),
  mediaKey({
    value: "pause", service: "media_pause", feature: MEDIA_PLAYER_PAUSE, icon: "mdi:pause", labelKey: "media_key.pause",
    playerStates: Object.freeze(["paused"]),
  }),
  mediaKey({
    value: "play", service: "media_play", feature: MEDIA_PLAYER_PLAY, icon: "mdi:play", labelKey: "media_key.play",
    playerStates: Object.freeze(["playing", "buffering"]),
  }),
  mediaKey({
    value: "next", service: "media_next_track", feature: MEDIA_PLAYER_NEXT_TRACK, icon: "mdi:skip-next",
    labelKey: "media_key.next", momentary: true,
  }),
]);

/**
 * Tap service of a media player: `toggle` needs turn on and turn off (a Sonos has neither and would answer with an
 * error), `turn_on` for an off player that has no turn off, then play / pause, else null (the tap opens more-info).
 */
function playerTapService(stateObj) {
  const features = playerFeatures(stateObj);
  const turnOn = (features & MEDIA_PLAYER_TURN_ON) !== 0;
  if (turnOn && (features & MEDIA_PLAYER_TURN_OFF) !== 0) return "toggle";
  // A player that can only be switched on (no turn off) and is off: the tap switches it on.
  if (turnOn && stateObj?.state === STATE_OFF) return "turn_on";
  if ((features & (MEDIA_PLAYER_PAUSE | MEDIA_PLAYER_PLAY)) !== 0) return "media_play_pause";
  return null;
}

/**
 * Settable attributes (value mode with `bar.attribute` on the card's own entity): the bar shows the attribute as a
 * percent and sets it with a service. One entry per domain and attribute:
 *  - `toPercent(raw)`: attribute value -> percent 0..100; `data(percent)`: service data for a percent
 *  - `supported(stateObj)`: the entity can be set at all (dimmable light, volume feature of a player)
 *  - `dragWhenOff`: the bar can be dragged while the entity is off (a light switches on, a player refuses `volume_set`)
 *  - `tapService(stateObj)`: service a tap calls on the entity, null when the entity supports none (the tap opens more-info)
 *  - `serviceFor(percent)` (optional): service for a percent, else `service` (a light at 0 % is switched off)
 *  - `pendingTolerance`: percentage points by which the reported value may differ from a held value and still count as
 *    reached (a player moves in coarse steps and reports the value next to the one asked for)
 * An entity that is off without the attribute counts as 0 %.
 */
export const SETTABLE_ATTRIBUTES = Object.freeze([
  Object.freeze({
    domain: LIGHT_DOMAIN,
    attribute: "brightness",
    service: "turn_on",
    serviceFor: (percent) => (percent === 0 ? "turn_off" : "turn_on"),
    pendingTolerance: LIGHT_PENDING_TOLERANCE,
    icon: "mdi:lightbulb",
    dragWhenOff: true,
    tapService: () => "toggle",
    // A light that is on never shows 0 %: brightness 1 of 255 rounds to 0.
    toPercent: (raw) => (raw > 0 ? Math.max(1, Math.round(raw / BRIGHTNESS_PER_PERCENT)) : 0),
    data: (percent) => (percent === 0 ? {} : { brightness_pct: percent }),
    supported: (stateObj) => {
      const modes = stateObj?.attributes?.supported_color_modes;
      return Array.isArray(modes) && modes.some((mode) => mode !== LIGHT_ONOFF_MODE);
    },
  }),
  Object.freeze({
    domain: MEDIA_PLAYER_DOMAIN,
    attribute: "volume_level",
    service: "volume_set",
    pendingTolerance: PLAYER_PENDING_TOLERANCE,
    icon: "mdi:volume-high",
    dragWhenOff: false,
    tapService: playerTapService,
    toPercent: (raw) => Math.round(raw * 100),
    data: (percent) => ({ volume_level: percent / 100 }),
    supported: (stateObj) => (playerFeatures(stateObj) & MEDIA_PLAYER_VOLUME_SET) !== 0,
  }),
]);

/** The settable attribute entry for `domain` and `attribute`, or null. */
export function settableAttribute(domain, attribute) {
  return SETTABLE_ATTRIBUTES.find((entry) => entry.domain === domain && entry.attribute === attribute) ?? null;
}

/** Interval of the local clock tick (timer and clock modes), in ms. */
export const TICK_MS = 1000;

/** Domains whose on/off state is switched with turn_on / turn_off. */
export const TOGGLE_DOMAINS = Object.freeze(["switch", "input_boolean", "light", "fan", "automation", "siren", "humidifier"]);
/** State values that count as "off". */
export const OFF_VALUES = Object.freeze(["off", "unavailable", "unknown", "none", "closed"]);

/** Domains whose states come from an entity attribute (options / hvac_modes): nothing to cycle without it. */
export const ATTRIBUTE_STATE_DOMAINS = Object.freeze(["select", "input_select", "climate"]);

/** Handle icon shown while the entity is unavailable. */
export const UNAVAILABLE_ICON = "mdi:alert-circle-outline";

/** Matches "domain.object_id" (entities) and "domain.service" (actions). */
export const DOT_ID_RE = /^[a-z0-9_]+\.[a-z0-9_]+$/;

/** Default icon of a switch without `icon`. */
export const DEFAULT_SWITCH_ICON = "mdi:circle-outline";

/**
 * Dashboard grid sizing (sections view): the width in columns, the height from the content (`rows: "auto"`, like
 * HA's compact cards). `min_rows` is left out: it only acts on a number of rows. A `grid_options:` of the user
 * overrides each key.
 */
export const GRID = Object.freeze({
  horizontal: Object.freeze({ columns: 6, rows: "auto", min_columns: 3 }),
  vertical: Object.freeze({ columns: 3, rows: "auto", min_columns: 2 }),
});
/** Legacy masonry card size in units (`getCardSize`). */
export const CARD_SIZE = Object.freeze({ horizontal: 2, vertical: 4 });
/** One masonry card-size unit, in px. */
export const CARD_UNIT_PX = 50;
/** Card height besides the bar (and the handle's excess over it): ha-card padding (2 x 12) plus its border, in px. */
export const CARD_CHROME_PX = 26;
/** Border of `ha-card` on one side, in px: it goes with `card_frame: false` (the padding stays). */
export const CARD_BORDER_PX = 1;
/** `card_frame` default: the card keeps its border, shadow and background. */
export const DEFAULT_CARD_FRAME = true;
/** Most entries of `thresholds` (a color per value range of the bar). */
export const MAX_THRESHOLDS = 20;
/** `bar.gradient` (a color at a value of the bar): the most points it keeps and the fewest that make a gradient. */
export const MAX_GRADIENT_STOPS = 20;
export const MIN_GRADIENT_STOPS = 2;
/**
 * CSS variable (`styles:`, size with unit, e.g. "24px") for the size of the handle text. Set: it replaces the button size, the 45 %
 * cap of the handle width is gone, and a handle without a shape lets the text stand over the bar.
 */
export const HANDLE_TEXT_SIZE_VAR = "--slabton-handle-text-size";
/** `bar_track_from_fill`: share of the active color in the track, in %, the rest is the card background (opaque, no see-through). */
export const TRACK_FROM_FILL_PERCENT = 20;
/** The unit of a value (`%`, `°C`) next to the number: its size as a share of the text size and its opacity (`styles:` overrides both). */
export const DEFAULT_UNIT_SIZE = 0.667;
export const DEFAULT_UNIT_OPACITY = 0.7;
/** Air between a handle that sticks out of the stage and the card edge, on top of the card padding, in px. */
export const HANDLE_EDGE_GAP_PX = 4;
/** Card padding plus border on one side, in px (half of `CARD_CHROME_PX`). */
export const CARD_SIDE_CHROME_PX = CARD_CHROME_PX / 2;
/** Width of one dashboard grid column and the gap between columns in the sections view, in px (HA default theme, measured). */
export const GRID_COLUMN_PX = 34;
export const GRID_COLUMN_GAP_PX = 8;
/** Columns in a section of the sections view. */
export const GRID_MAX_COLUMNS = 12;
/** Overshoot of the content over the masonry size that still counts as fitting (rounding, theme differences), in px. */
export const GRID_FIT_TOLERANCE_PX = 2;

const cssList = (...names) => Object.freeze(names);
/** Font options of the value text of one side of `double:` (in or beside the bar). */
const doubleSideText = (key) => Object.freeze({
  font_size: Object.freeze({ css: `--slabton-double-${key}-size`, unit: "px" }),
  color: Object.freeze({ css: `--slabton-double-${key}-color` }),
  font_weight: Object.freeze({ css: `--slabton-double-${key}-weight` }),
  opacity: Object.freeze({ css: `--slabton-double-${key}-opacity` }),
});
/**
 * The `text:` block: every area with its options and the CSS variable(s) each one
 * sets (`css`: one name, or a list when one option styles several elements). Options with a `unit` are sizes; their
 * values are limited to MIN/MAX_FONT_SIZE. Single source for config, styles and editor.
 */
export const TEXT_OPTIONS = Object.freeze({
  header: Object.freeze({
    font_size: Object.freeze({ css: "--slabton-header-size", unit: "px" }),
    color: Object.freeze({ css: "--slabton-header-color" }),
    font_weight: Object.freeze({ css: "--slabton-header-weight" }),
    icon_color: Object.freeze({ css: "--slabton-header-icon-color" }),
  }),
  // The value text wherever it stands: in the bar, in the handle, beside the bar. Unset: the card text color.
  value: Object.freeze({
    font_size: Object.freeze({ css: cssList("--slabton-bar-text-size", "--slabton-button-size", "--slabton-handle-label-size"), unit: "px" }),
    color: Object.freeze({ css: cssList("--slabton-bar-text-color", "--slabton-button-color", "--slabton-handle-label-color") }),
    font_weight: Object.freeze({ css: "--slabton-handle-label-weight" }),
    opacity: Object.freeze({ css: "--slabton-handle-label-opacity" }),
  }),
  // Value text of the sides of `double:`; unset: the value text.
  start: doubleSideText("start"),
  end: doubleSideText("end"),
  // The label text (`label_text`, always beside the bar) of the sides of `double:`; unset: the value text.
  label_start: doubleSideText("label-start"),
  label_end: doubleSideText("label-end"),
  info: Object.freeze({
    font_size: Object.freeze({ css: "--slabton-info-size", unit: "px" }),
    color: Object.freeze({ css: "--slabton-info-color" }),
  }),
  scale: Object.freeze({
    font_size: Object.freeze({ css: "--slabton-scale-label-size", unit: "px" }),
    color: Object.freeze({ css: "--slabton-scale-label-color" }),
  }),
});
export const TEXT_AREAS = Object.freeze(Object.keys(TEXT_OPTIONS));
/** Areas of the two sides of `double:` (they only count on a double card). */
export const DOUBLE_TEXT_AREAS = Object.freeze(["start", "end", "label_start", "label_end"]);
/**
 * Areas of 1.4.x that `value` replaced: still read (the first one that sets an option wins after `value` itself),
 * with a console hint. The areas `double_start` / `double_end` of 1.5.0 are gone (they are `start` / `end` now).
 */
export const LEGACY_TEXT_AREAS = Object.freeze(["handle_label", "button", "bar"]);
export const VALUE_TEXT_AREA = "value";

/**
 * The `value_text:` block of a single bar: where the value text stands and how it is placed. `position`: in the handle (`inside`),
 * beside the bar next to the handle (`outside`) or beside it at a fixed place (`outside-fixed`); `align` / `valign`: place along / across
 * the bar (screen sides); `side`: side of the bar for a text outside; `gap`: air to the bar in px; `template`: the text in the bar with
 * placeholders; `*_action`: actions of the text outside the bar.
 */
export const VALUE_TEXT_OPTIONS = Object.freeze([
  "position", "align", "valign", "side", "gap", "template", "tap_action", "double_tap_action", "hold_action",
]);
/** `double.value_text:` (the block of both sides) and `double.<side>.value_text:` (own place and text of one side). */
export const DOUBLE_VALUE_TEXT_OPTIONS = Object.freeze(["position", "align", "valign", "side", "gap", "baseline"]);
export const DOUBLE_SIDE_VALUE_TEXT_OPTIONS = Object.freeze(["align", "gap", "template"]);
/**
 * `double.label_text:` (the block of both sides) and `double.<side>.label_text:` (own text and place of one side): a second text of a
 * side that always stands beside the bar (name, other value), next to the value text in the bar. `side`: side of the bar (`start` =
 * above a horizontal bar, left of a vertical one); `align` / `valign`: place along / across the bar within the half of the side; `gap`: air
 * to the bar in px; `template`: the text (default `{name}`).
 */
export const DOUBLE_LABEL_TEXT_OPTIONS = Object.freeze(["side", "align", "gap"]);
export const DOUBLE_SIDE_LABEL_TEXT_OPTIONS = Object.freeze(["template", "side", "align", "gap"]);
/** Text of a label without `label_text.template`: the name of the side. */
export const DEFAULT_DOUBLE_LABEL_TEMPLATE = "{name}";
/** Keys of 1.4.x (flat) that `value_text` replaced: the old key and the `value_text` option it stands for (still read, with a console hint). */
export const LEGACY_VALUE_TEXT_KEYS = Object.freeze({
  handle_text_position: "position",
  handle_text_align: "align",
  handle_text_side: "side",
  handle_text_gap: "gap",
  handle_text_tap_action: "tap_action",
  handle_text_double_tap_action: "double_tap_action",
  handle_text_hold_action: "hold_action",
  bar_text_align: "align",
  bar_text_halign: "align",
  bar_text_valign: "valign",
});
export const MIN_FONT_SIZE = 8;
export const MAX_FONT_SIZE = 48;

/**
 * Placement of `bar_text` in the bar (`bar_text_align`, `bar_text_valign`): the screen sides, `start` is left (align) or top
 * (valign), `end` right or bottom, in both orientations and whatever `direction` says. Default: centered.
 */
export const TEXT_PLACEMENTS = Object.freeze(["start", "center", "end"]);
export const DEFAULT_TEXT_PLACEMENT = "center";
/**
 * Where the handle's text (`handle_content` text or position) stands: in the handle, beside the bar next to the handle (it follows the
 * handle), or beside the bar at a fixed place along it (`outside-fixed`, set by `handle_text_align`).
 */
export const HANDLE_TEXT_POSITIONS = Object.freeze(["inside", "outside", "outside-fixed"]);
export const DEFAULT_HANDLE_TEXT_POSITION = "inside";
/**
 * Side of the bar a handle text outside stands on (`handle_text_side`): `start` is above (horizontal) or left (vertical), `end` below or
 * right. `auto` (default): the horizontal bar's top, the vertical bar's right side, unless scale ticks, labels or the target mark use it.
 */
export const HANDLE_TEXT_SIDES = Object.freeze(["auto", "start", "end"]);
export const DEFAULT_HANDLE_TEXT_SIDE = "auto";
/** Place of a handle text at `outside-fixed` along the bar (screen sides like `bar_text_align`): left / top, middle, right / bottom. */
export const DEFAULT_HANDLE_TEXT_ALIGN = "end";
/** Default font size (px) of the bar text and of the handle text outside the bar (`text.bar.font_size` overrides). */
export const DEFAULT_BAR_TEXT_SIZE = 13;
/** Gap between a handle text outside the bar and the bar (plus the handle's reach), in px. */
export const OUTSIDE_TEXT_GAP_PX = 3;
/** Characters of a handle text outside a vertical bar that the room beside it holds (estimate; a longer text is cut). */
export const OUTSIDE_TEXT_CHARS = 6;
/**
 * Actions of the handle text outside the bar: the gesture and the config key of its action (like `tap_action`, none by default).
 * They need `handle_text_position` "outside" or "outside-fixed".
 */
export const HANDLE_TEXT_ACTION_KEYS = Object.freeze({
  tap: "handle_text_tap_action",
  double_tap: "handle_text_double_tap_action",
  hold: "handle_text_hold_action",
});
/** Smallest side of the touch target around a handle text outside the bar (it has an action), in px. */
export const TEXT_HIT_MIN_PX = 44;

/**
 * The `scale:` block (tick marks in the bar). Positions are across the bar:
 * `start` is the top (horizontal) or left (vertical) edge, `end` the opposite one.
 * `top`/`bottom` (horizontal) and `left`/`right` (vertical) are aliases of those.
 */
export const SCALE_AXIS_POSITIONS = Object.freeze(["start", "center", "end"]);
export const SCALE_ALIASES = Object.freeze({
  horizontal: Object.freeze({ top: "start", bottom: "end" }),
  vertical: Object.freeze({ left: "start", right: "end" }),
});
export const SCALE_OPTIONS = Object.freeze(["ticks", "ticks_placement", "position", "size", "color", "labels", "labels_placement"]);
/**
 * Where the ticks stand: in the bar, outside it (on the side `scale.position` points to, between bar and labels),
 * or not at all ("none": only the labels show, on the track the ticks would have had).
 */
export const SCALE_TICK_PLACEMENTS = Object.freeze(["inside", "outside", "none"]);
export const DEFAULT_SCALE_TICK_PLACEMENT = "inside";
/** Where the labels stand: in the bar next to the ticks, or outside the bar (above/below, left/right of it). */
export const SCALE_LABEL_PLACEMENTS = Object.freeze(["inside", "outside"]);
export const DEFAULT_SCALE_LABEL_PLACEMENT = "inside";
/** Label font size in px without `text.scale.font_size` (also the CSS fallback). */
export const DEFAULT_SCALE_LABEL_SIZE = 10;
/** Gap between a label and its tick (inside) or between a label and the handle's reach (outside), in px. */
export const SCALE_LABEL_GAP_PX = 3;
/** Smallest bar thickness (px) that has room for a tick plus its label (labels inside only). */
export const MIN_LABEL_THICKNESS = 28;
/**
 * `scale.labels` modes (value and counter scales): the range ends, the zero point only, both, or a label at every tick.
 * `true` means "ends" (the older boolean option), `false` / missing off. `SCALE_LABELS_OFF` is the editor's name for off.
 */
export const SCALE_LABEL_MODES = Object.freeze(["ends", "zero", "ends_zero", "all"]);
export const DEFAULT_SCALE_LABEL_MODE = "ends";
export const SCALE_LABELS_OFF = "off";
/** Smallest gap between two scale labels the card keeps when it thins the labels of the mode "all", in px. */
export const LABEL_MIN_GAP_PX = 4;
/** Kinds of a scale label that follows the range of the bar entity at runtime (`bound`, see `updateBoundLabels`). */
/** A label closer than this many ticks to the zero label gives way to it (the end labels of a range). */
export const ZERO_COLLISION_TICKS = 0.5;
export const SCALE_BOUND = Object.freeze({ MIN: "min", MAX: "max", TICK: "tick", ZERO: "zero" });
/** Share of the range a value may differ from 0 and still count as the zero point (float noise of `min + i * step`). */
const ZERO_TOLERANCE = 1e-9;
/** True when `value` is the zero point of the range `min`..`max` (an empty range has none). */
export const isZeroPoint = (value, min, max) => Math.abs(value) < (max - min) * ZERO_TOLERANCE;
/** Clock scale labels: every n-th hour of the 24 h day (the bar always shows 24 h, whatever `hour_format` says). */
export const CLOCK_LABEL_STEP = 6;
export const DEFAULT_SCALE_POSITION = "end";
/** Segments of a scale (ticks = segments + 1): default, limits and the clock's hours. */
export const DEFAULT_SCALE_TICKS = 10;
export const MIN_SCALE_TICKS = 1;
export const MAX_SCALE_TICKS = 100;
export const CLOCK_SCALE_TICKS_24 = 24;
export const CLOCK_SCALE_TICKS_12 = 12;
/** Tick length in px: default and lower limit (the upper limit is the bar thickness). */
export const DEFAULT_SCALE_SIZE = 8;
export const MIN_SCALE_SIZE = 2;

/** `target:` marker: block options and the limits of its size in px (the default is the tick size, `DEFAULT_SCALE_SIZE`). */
export const TARGET_OPTIONS = Object.freeze(["entity", "attribute", "placement", "position", "color", "size"]);
/**
 * Where the mark stands: in the bar at its edge, outside it beside the bar (like the scale ticks), or in the middle of the bar
 * across it, with two arms at a right angle to the bar that reach to its edges (`position` has no meaning there).
 */
export const TARGET_PLACEMENTS = Object.freeze(["inside", "outside", "center"]);
export const TARGET_CENTER = "center";
/**
 * How far the arms of the crosshair reach beyond the ring, in px, and the default size (the ring diameter) as a multiple of the
 * tick size. Whole numbers of pixels at the default tick size (8 px: ring 12, mark 16): half pixels would blur the lines.
 */
export const TARGET_ARM_PX = 2;
export const TARGET_SIZE_FACTOR = 1.5;
export const MIN_TARGET_SIZE = 6;
export const MAX_TARGET_SIZE = 60;

/**
 * `double:` block (value mode): two entities as two bars on one bar, `start` (left, vertical: bottom) and `end` (right, vertical: top),
 * that meet at a movable zero point (`zero`, percent of the bar from its start side). Display only; each side has its own range,
 * thresholds and actions. `value_text.position` puts the value text of a side in the bar or outside beside it, `value_text.side` picks
 * the side of the bar for the outside text (`start` = above a horizontal bar, left of a vertical one).
 */
export const DOUBLE_OPTIONS = Object.freeze(["zero", "value_text", "label_text", "start", "end"]);
export const DOUBLE_SIDES = Object.freeze(["start", "end"]);
export const DOUBLE_SIDE_OPTIONS = Object.freeze([
  "entity", "attribute", "name", "min", "max", "scale", "unit", "decimals", "color", "thresholds", "gradient", "value_text", "label_text",
  "tap_action", "double_tap_action", "hold_action",
]);
export const DOUBLE_TEXT_POSITIONS = Object.freeze(["inside", "outside"]);
export const DOUBLE_TEXT_SIDES = Object.freeze(["start", "end"]);
/**
 * Place of the text of a side within its half of the bar (`value_text.align` left / center / right, `value_text.valign` top / center / bottom,
 * screen sides). `auto` (default): along the bar the text of an inside text stands at the outer end of its half, an outside
 * text is centered; across the bar it is centered. Across the bar the place only counts for a text inside.
 */
export const DOUBLE_TEXT_ALIGNS = Object.freeze(["auto", "start", "center", "end"]);
export const DEFAULT_DOUBLE_TEXT_ALIGN = "auto";
/**
 * Outside a horizontal bar the two texts stand on a common line: `baseline` (default) puts their baselines on one line, `center` centers
 * them on it. `value_text.gap` is the air between bar and text in px. The baseline of a text with `line-height: 1` lies about 0.84 em below its
 * top (an estimate, the fonts differ a little).
 */
export const DOUBLE_TEXT_BASELINES = Object.freeze(["baseline", "center"]);
export const DEFAULT_DOUBLE_TEXT_BASELINE = "baseline";
/** Largest air between a bar and its text outside (`value_text.gap` of a single bar, of `double:` and of a side), in px. */
export const MAX_TEXT_GAP_PX = 40;
export const TEXT_BASELINE_EM = 0.84;
export const DEFAULT_DOUBLE_ZERO = 50;
export const MIN_DOUBLE_ZERO = 1;
export const MAX_DOUBLE_ZERO = 99;
/** Range of a side without `min` / `max`. */
export const DOUBLE_DEFAULT_MIN = 0;
export const DOUBLE_DEFAULT_MAX = 100;

/**
 * Analog clock face (`clock.face`). Numbers: none, the quarters (12, 3, 6, 9) or all hours.
 * The handle needs a minimum cross size (`handle_size`, px) for the dial and for each numbers level.
 */
export const CLOCK_FACE_NUMBERS = Object.freeze(["none", "quarters", "all"]);
export const CLOCK_FACE_OPTIONS = Object.freeze(["numbers", "ticks"]);
export const MIN_ANALOG_HANDLE_SIZE = 32;
export const MIN_DIAL_QUARTERS_SIZE = 48;
export const MIN_DIAL_NUMBERS_SIZE = 72;
/** `clock.face.ticks` default (the editor does not store a value that equals it). */
export const DEFAULT_FACE_TICKS = true;

/**
 * Smallest accepted `step` (value mode); smaller values are rejected. Matches the tolerance used
 * when counting steps, and keeps `toFixed` far below its limit of 100 digits.
 */
export const MIN_STEP = 1e-9;
/** Upper limit of the decimals `snap` rounds to (`toFixed` throws above 100). */
export const MAX_SNAP_DECIMALS = 20;

/** Positions the `scale.position` option accepts for an orientation (editor list). */
export function scalePositionsFor(orientation) {
  return [...Object.keys(SCALE_ALIASES[orientation] ?? SCALE_ALIASES.horizontal), ...SCALE_AXIS_POSITIONS];
}

/**
 * Stickshift (state mode): a fixed gate with one directly clickable point per state. The point defaults to 80 % of
 * the handle (never larger), the gate is a thin line between the points.
 */
export const STICKSHIFT_OPTIONS = Object.freeze(["enabled", "shape", "point_size", "point_opacity", "active_color", "gate"]);
export const STICKSHIFT_POINT_RATIO = 0.8;
export const STICKSHIFT_MIN_POINT_SIZE = 8;
export const STICKSHIFT_DEFAULT_OPACITY = 0.55;
export const STICKSHIFT_DEFAULT_GATE_SIZE = 4;
export const STICKSHIFT_MIN_GATE_SIZE = 1;
export const STICKSHIFT_MAX_GATE_SIZE = 40;

/**
 * Segmented bar (`bar.segments`): the bar is cut into `count` equal segments across the bar, `gap` px apart. Whole
 * segments are active (`on_color`) or inactive (`off_color`). The basis for later level-meter looks.
 */
/** `bar.origin`: the fill starts at the start of the bar (default) or in the middle of the range; else a number. */
export const BAR_ORIGIN_MIN = "min";
export const BAR_ORIGIN_CENTER = "center";
export const SEGMENT_OPTIONS = Object.freeze(["count", "gap", "on_color", "off_color"]);
export const DEFAULT_SEGMENT_COUNT = 10;
export const MIN_SEGMENT_COUNT = 2;
export const MAX_SEGMENT_COUNT = 50;
export const DEFAULT_SEGMENT_GAP_PX = 3;
export const MIN_SEGMENT_GAP_PX = 0;
export const MAX_SEGMENT_GAP_PX = 20;

/** Bar thickness limits in px (the upper one is also the longest tick of a scale). */
export const MIN_THICKNESS = 12;
export const MAX_THICKNESS = 200;

/**
 * Handle text fit: mean glyph width in em and the width kept free for the padding, in px. The font size of a handle text
 * shrinks until `characters * HANDLE_CHAR_WIDTH_EM` em fit into the handle width minus `HANDLE_TEXT_SPACE_PX` (never
 * below `MIN_FONT_SIZE`; a longer text is cut with an ellipsis). The width is an estimate, not measured.
 */
export const HANDLE_CHAR_WIDTH_EM = 0.7;
export const HANDLE_TEXT_SPACE_PX = 8;

/** Handle and bar geometry. */
export const OVAL_RATIO = 1.6;
export const DEFAULT_VERTICAL_LENGTH = 160;
export const SQUARE_BAR_RADIUS_RATIO = 0.25;
export const SQUARE_HANDLE_RADIUS_RATIO = 0.2;
export const PILL_RADIUS = "999px";

/** Actions of modes that only show information. */
export function infoActions() {
  return {
    tap_action: { action: ACTION.MORE_INFO },
    double_tap_action: { action: ACTION.NONE },
    hold_action: { action: ACTION.NONE },
  };
}

/** True when `action` is a configured action other than "none". */
export function hasAction(action) {
  return Boolean(action) && action.action !== ACTION.NONE;
}

/** Predefined bar animations (names only; CSS lives in `ui/animations.js`). */
export const ANIMATIONS = ["none", "slide", "fade", "pulse", "shimmer"];
export const DEFAULT_ANIMATION = "slide";
/** Animation a travelling cover opts into. */
export const ANIMATION_PULSE = "pulse";
/**
 * Charge flow (`bar.charging_entity`): a light band runs over the fill while the charging entity reports charging
 * (forward, in the direction of rising values) or discharging (backwards). `on` is a binary sensor (device class
 * battery_charging), `charging` / `discharging` the states of a battery state sensor. Every other state is calm.
 */
export const CHARGE_FLOW = Object.freeze({ CHARGING: "charging", DISCHARGING: "discharging" });
export const CHARGING_STATES = Object.freeze(["on", "charging"]);
export const DISCHARGING_STATES = Object.freeze(["discharging"]);
/** `handle_position` value: the handle follows the value freely (the only one that can be dragged). */
export const HANDLE_FLEX = "flex";

/** Timer states as shown by the timer mode (the first three equal the HA `timer.*` states). */
export const TIMER_STATUS = Object.freeze({
  IDLE: "idle", ACTIVE: "active", PAUSED: "paused", EXPIRED: "expired", UNKNOWN: "unknown",
});
/** Where the timer mode takes its time from. */
export const TIMER_SOURCE = Object.freeze({ HA: "ha", TARGET: "target", UNSUPPORTED: "unsupported" });
/** Keys of one-time console notices a mode view can report (texts live in the card). */
export const NOTICE = Object.freeze({
  TIME_ONLY: "time_only", UNSUPPORTED_ENTITY: "unsupported_entity", INVALID_RANGE: "invalid_range",
  INVALID_VALUE_RANGE: "invalid_value_range",
});
