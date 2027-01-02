# Reference

## Languages

Texts (editor labels, timer status, units) are English or German, taken from the Home Assistant
language of the user. Other languages fall back to English. Config errors and console warnings stay English.

## Reserved names

`shape` and `control` are reserved for later releases. They are accepted, ignored
and logged with a warning. Several bars or buttons in one card (`bars:`) are not part of the schema.


## Unit marks and card frame

- `formatValue` (`src/core/util.js`) wraps the unit of a value in the private-use characters U+E000 and U+E001. The renderer sets the part between them as `span.unit`. `stripUnitMarks` removes the marks for the aria text, the title, the character count and the timer info. `renderTemplate` (`src/core/placeholders.js`) removes them from the template and from every value except `{value}`; `normalizeText` (`src/core/config.js`) removes them from configured text.
- `card_frame` accepts booleans only. Other values are ignored with a console warning; the default `true` applies.
- Height: `cardChromePx(config)` in `src/ui/styles.js` gives 26 px with a frame and 24 px with `card_frame: false`; the side share goes from 13 to 12 px. Only `card_frame === false` counts as no frame, so partial configs in tests keep their frame.
- `ha-card.no-frame` sets the `--ha-card-*` variables and `border-width`, `box-shadow` and `background` (see [Card frame](appearance.md#card-frame)).
- Visual editor: no switch for it (`src/ui/editor.js` shows core fields only); `card_frame` is YAML only. An explicit `card_frame: true` in YAML stays.

## Bar attribute

Details of `bar.attribute` (see [Bar value](appearance.md#bar-value-from-an-attribute)):

- Name: letters, digits, `_`, 1 to 64 characters. Invalid names are ignored with a console warning. Without any
  entity (clock) the attribute is ignored with a warning.
- Value: a number, or text that reads as a number like the state (`"1e5"` counts). Everything else is invalid.
- `scale.ticks` counts sections: `ticks: 7` draws 8 marks.
- The bar is read-only, except for the settable attributes below. The gesture lock only follows the main entity; a broken attribute shows the hint and keeps
  taps, double taps and hold working.
- `mode: value` with an attribute follows the state of the main entity for handle and lock. For climate keep
  the default mode; for a cover see [Covers](#covers).
- In the `state` mode the handle sits on the measured value (not draggable) when the bar measures the main entity; with
  a separate `bar.entity` it stays on the state. In `timer`, `counter` and `lock` the handle keeps following the mode
  and only fill and scale show the attribute.

## Settable attributes

Details of [Setting an attribute](configuration.md#setting-an-attribute). With `mode: value` and `bar.attribute` on the card's own entity (no `bar.entity`), the bar sets these attributes:

| Domain | Attribute | Shown as | Service | Set when |
| --- | --- | --- | --- | --- |
| `light` | `brightness` | `brightness / 2.55`, whole percent, at least 1 % while on | `light.turn_on` with `brightness_pct`; `light.turn_off` at 0 % (no data) | `supported_color_modes` has a mode other than `onoff`; also while off (switches the light on) |
| `media_player` | `volume_level` | `volume_level * 100`, whole percent | `media_player.volume_set` with `volume_level` | `supported_features` has bit 4 (volume set); not while off |

- Defaults: `min: 0`, `max: 100`, `step: 1`, `unit: "%"`, `decimals: 0`. Explicit options win, but an explicit `min` or `max` outside 0 to 100 is limited to 0 or 100 with a console warning (flat and `bar.` form alike). `max` not greater than `min` after that is a configuration error. The `config.drag` and `handle_position: flex` rules of the value mode apply. `preset` does not apply to a settable attribute (ignored with a console warning).
- An entity that is `off` without the attribute (a light reports `brightness: null`, a player no `volume_level`) counts as 0 %. `unavailable` and `unknown` are invalid like in every value bar. An active entity without the attribute shows "–", cannot be dragged and keeps its tap.
- Default actions: tap toggles (`light.toggle`, `media_player.toggle`; a player that can only turn on and is off: `media_player.turn_on`; a player without turn-on and turn-off: `media_player.media_play_pause`, else more-info), hold opens more-info, double tap does nothing. Configured actions win.
- The optimistic value waits up to 10 s for the entity, like a cover, and stays while the entity reports other values first. A reported value within a tolerance of the held one (light 1 point, player 5) counts as reached once it differs from the value before the input, and only at or beyond the held one as seen from the old value; a value that stops short keeps the bar pending until the timeout. Without a change an update of another attribute does not clear it. Percent and `brightness` round-trip without drift (Home Assistant stores `round(255 * pct / 100)`).
- Not covered: a separate `bar.entity` that is written, other attributes (color temperature, color), group volume, relative volume steps (`volume_up` / `volume_down` without volume set).
- The quick start tiles Volume and Light only filter by domain. The card checks the feature at runtime and stays read-only without it.

## Covers

Details of the cover support (see [Mode value](modes.md#covers)):

- A cover without `mode:` runs in the `value` mode. Before this release it ran in the `state` mode. A cover config with `states`, `bar.entity` or `bar.attribute` and no `mode:` keeps the `state` mode, and so does an explicit `mode: state`.
- The handle can be set when `supported_features` has bit 4 (set position) and `current_position` is a number. Without it the cover shows its state, no dragging.
- Tilt, switches at the ends and cover groups are not supported.
- `animation: pulse` also makes the handle pop on every step while dragging, in every mode, not only for covers (it plays whenever the shown value changes). Use `slide` to avoid it.
- Known limit: the dragged position is kept until the cover reports a movement. If the cover entity gets a new state object before it starts moving (for example an attribute update), the handle can briefly return to the reported position.

## Stickshift

Details of `stickshift:` (see [Mode state](modes.md#stickshift)):

- Config keys: `enabled`, `shape`, `point_size`, `point_opacity`, `active_color`, `gate`. Unknown keys are ignored with a warning; an invalid `shape` is an error, like `handle_shape`.
- The points are built at runtime from the states the card uses (`states:`, else `options` / `hvac_modes`), so entity states appear without any config. Fewer than two states show no points.
- The `tap_action`, `double_tap_action` and `hold_action` of a state are read from `states:` only. States derived from the entity have none.
- A state change through a point, a drag or a key presses the state first and runs the `tap_action` of the new state afterwards. The service call of the state change is not changed by it.
- Not supported: stickshift in the other modes, with `bar.attribute` on the main entity, with a handle that does not follow the state (`handle_position` other than `flex` is set back to `flex`).
- Known limit: the point size is the only guard against overlap; with `length` unset the bar has its natural width and the card cannot warn.

### Media keys

Details of the media keys (see [Mode state](modes.md#media-keys)):

- Derived at runtime from `supported_features` of a `media_player` with `stickshift` and no `states`. Bits: 16 previous track, 32 next track, 1 pause, 4096 stop, 16384 play. Keys without their bit are not drawn and never called.
- Key values `previous`, `stop`, `pause`, `play`, `next` are internal. A configured state with such a value is an ordinary state.
- Active key from the player state: `playing`, `buffering` = play; `paused` = pause; `idle`, `standby`, `off`, `on` = stop; any other state = no active key. A pending value wins as usual.
- Action points (previous, next): no pending value, never active, `aria-label` = their name, not a snap target for drag. A drag release over them runs the service like a tap.
- Service: `media_player.<service>` with `target.entity_id` of the card entity, no `data`.
- Default tap of the keys: `none`. Double tap and hold work on the active point only, as for other states.
- The `momentary` marker is set at runtime only; YAML cannot set it (ignored).

## Charge flow

Details of [Charge flow](appearance.md#charge-flow):

- Key `bar.charging_entity`: a string `domain.object_id`. Invalid values, `stickshift` and modes without a value bar warn and give no flow.
- Flow states, compared case-insensitively after trimming: `on` and `charging` = charging (root class `chg`), `discharging` = discharging (root class `dchg`). Every other state, `unavailable` and a missing entity = no class.
- The class is set only with a readable value and a visible fill (empty bar = no class). A card without the option never gets the classes.
- The band is the `::before` of the fill, or of the segment layer with `bar.segments`; its CSS is generated from constants in `src/ui/animations.js`. No config value reaches the stylesheet.
- The card observes the charging entity: a change of its state redraws the bar.
- The fixed state lists are the only check: a manufacturer state other than those listed is calm, there is no config list for it.

## Target marker and handle without shape

Details of [Target marker](appearance.md#target-marker) and [Handle without shape](appearance.md#handle-without-shape):

- `target` keys: `entity`, `attribute`, `placement`, `position`, `color`, `size`. Unknown keys are ignored with a warning.
- `target.placement`: `inside` (default), `outside` or `center`. Any other value is a configuration error. With `center`, `target.position` is ignored (console warning when set).
- `target.position`: `start` / `end` and the side names of the orientation, as for `scale.position`. An unknown value warns and takes the side opposite the scale.
- `target.size`: number, limited to 6 to 60 px. Default: 1.5 times the tick size.
- The target value is read like the bar value: a number, or text that reads as a number. Anything else hides the mark.
- The card observes the target entity: a change of its state or attribute redraws the mark.
- `handle_shape` accepts `none`; `stickshift.shape` does not and reports an error, like an invalid shape.
- `none` with `stickshift` or `handle_position: switch`: warning, shape back to `round`. With `none` `drag` is off.

## Threshold colors and track

- `thresholds` is no longer reserved. `normalizeThresholds` (`src/core/config.js`) checks the list, the mode and `stickshift`, keeps at most `MAX_THRESHOLDS` (20, `src/core/constants.js`) and sorts by `from` (stable: with equal `from` the later entry wins). A missing `from` counts as the bottom; put that entry first in the list.
- `thresholdEntry(thresholds, value)` (`src/core/modes/value.js`): the merged `{ color, textColor }` of the entries up to the value, a field an entry leaves out comes from the one below; `null` without a hit. `thresholdColor` is its `color`. `buildView` sets `color` and `textColor` from it (nothing when unavailable). `normalizeThresholdEntry` (`src/core/config.js`) reads `text_color` through `safeCss`; an unsafe `color` drops the entry.
- `_barTextColor` (`src/ui/slabton-card.js`): the `textColor` of the bar value like `_barColor`. `render.js` `updateView` sets `--slabton-threshold-text` on the root, or removes it. The chain in `styles.js`: explicit variable (`--slabton-handle-label-color`, `--slabton-bar-text-color`), then `--slabton-threshold-text`, then `--slabton-text-color`. Not in the handle text inside the bar.
- `thresholdColor(thresholds, value)` (`src/core/modes/value.js`): the color of the last entry whose `from` is at or below the value, else `null`. The `buildView` gets `color` from it; an unavailable view has none.
- `_barColor` (`src/ui/slabton-card.js`): the threshold of the bar value (`bar.valid`) when it reads, else the view color. The bar and fill read `--slabton-active-color` (`render.js` `updateView`). The handle takes the threshold color in the value mode only; other modes keep the state color.
- `bar_track_from_fill`: `normalizeTrackFromFill` (`src/core/config.js`) turns it off with a warning when `bar_color`, `styles` `bar-color` or `bar_state_color` is set. Root class `track-fill` (`render.js`); `styles.js` sets `--slabton-bar-color` to `color-mix` with `TRACK_FROM_FILL_PERCENT` (20) under `@supports`. The card sets that variable on its root, so a host or card-mod `--slabton-bar-color` is overridden while the option is on (undocumented before 1.5.0; use `bar_color` or `styles: bar-color` for a fixed track, both switch the option off).
- `--slabton-header-gap`: no config field, a `styles:` variable only (default 8px, `.root` `gap`). `.header` carries `margin-bottom: calc(var(--slabton-header-gap, 8px) - 8px)`, so only the header-to-content distance changes and the other children of `.root` keep the fixed 8px (a value below 8px pulls the content closer through the negative margin).
- `--slabton-handle-text-size`: `normalizeStyles` appends `px` to a bare number. Root class `ht-size` (set by `render.js` only when `styles:` carries the variable): `handleTextSizeCss` (`src/ui/styles.js`) drops the 45 % cap, and with `handle_shape: none` anchors `.content` to the handle box by `--slabton-e`, with `TEXT_END_GAP_PX` (12) less the handle box inset `--slabton-pad` from the bar end. A card-mod variable lifts the cap but gets no class, so no anchoring.
- Tests: `tests/core/config.test.js`, `tests/core/modes/value.test.js`, `tests/ui/card.test.js`, `tests/ui/styles.test.js`, `tests/ui/render.test.js`, `tests/ui/editor.test.js`.

## Gradient

Details of [Gradient](appearance.md#gradient):

- Config: `normalizeGradient` (`src/core/config.js`) reads a list of `{ value, color }` (value through `thresholdFrom`, color through `safeCss`), keeps at most `MAX_GRADIENT_STOPS` (20, `src/core/constants.js`), sorts by `value` and needs `MIN_GRADIENT_STOPS` (2) usable points. `normalizeBarGradient` blocks it with `stickshift` and without the value mode or `bar.entity` (same rule as `thresholds`). The result is `config.bar_gradient` (`null` without it); a side of `double:` keeps it as `side.gradient` (`DOUBLE_SIDE_OPTIONS`, `deps.normalizeGradient`). `bar.gradient` is in `DOUBLE_CONFLICT_BAR_KEYS`.
- Conflicts: `withGradientLook` turns `bar_state_color` and `bar_track_from_fill` off with a warning and warns once that `thresholds` then only color handle and text; `withGradientSegments` sets `bar_segments.on_color` to `null` with a warning; `warnGradientConflicts` (`src/core/double.js`) warns about `thresholds` and `color` of a side. `thresholds` and `color` stay in the config.
- Geometry (`src/core/double.js`, pure): `gradientCss(stops, range, { direction, base, span })` puts each point at `base + share * span` of the line (share of the value on `min`..`max`, clamped to 0..1); `scaleDirection(horizontal, reversed)` gives the direction the values rise; `doubleGradientLine(place, horizontal)` gives the line of a side from the zero point to its outer end (`base` is `from`, or `1 - to` towards the low edge, `span` the half); `segmentGradientCss` gives one hard-stop color per segment, the gradient color at the segment middle (`color-mix(in srgb, ...)` between the two points around it), with stops written as `calc(n * var(--slabton-seg-pitch) - var(--slabton-seg-gapx) / 2)`.
- DOM (`src/ui/render.js`): root class `grad`; `updateGradient` sets `--slabton-grad` on the root and `--slabton-seg-grad` on `.segs` on every update (range: `view.gradientRange` — the bar entity's own `min` / `max` —, else `view.scaleRange`, else `config.min` / `config.max`). A side of `double:` gets the class `d-grad` on its `.d-fill` and `--slabton-d-grad` from `updateDoubleGradient` (range `side.min` / `side.max`).
- CSS (`src/ui/styles.js`): `.root.grad .fill` takes `--slabton-grad` (fallback the old color); the clip-path of the fill does the value binding. `.segs` defines `--slabton-seg-gapx` and `--slabton-seg-pitch`; `.root.grad .segs` lays the off color (transparent up to the edge) over `--slabton-seg-grad`, with an origin too. `.d-fill.d-grad` is the whole bar cut to its span by `clip-path` (instead of `left` / `right`), the rounded outer end of `bar_fill_rounded` is a `round` in that clip.
- Limits: configured `min` / `max` win; without them the gradient uses the range of the entity (e.g. an `input_number`), for `double:` sides the side's own `min` / `max`. The text color in the bar (`--slabton-fill-surface`) follows the plain fill color, not the gradient.
- Tests: `tests/core/config.test.js`, `tests/core/double.test.js`, `tests/ui/render.test.js`, `tests/ui/styles.test.js`.

## Double bar

Details of [Double bar](appearance.md#double-bar):

- `double` keys: `zero`, `value_text`, `label_text`, `start`, `end`. Unknown keys are ignored with a warning.
- `label_text` (block): `side`, `align`, `gap`; a side takes `label_text` with `template`, `side`, `align`, `gap` (`DOUBLE_LABEL_TEXT_OPTIONS`, `DOUBLE_SIDE_LABEL_TEXT_OPTIONS` in `src/core/constants.js`, default template `DEFAULT_DOUBLE_LABEL_TEMPLATE` = `{name}`). `normalizeDouble` (`src/core/double.js`) keeps the block options as `label_align` / `label_gap` only when a side has a label; `value_text.position` defaults to `inside` then. The label side defaults to the other bar side with the value text outside, else to `value_text.side`; `withLabelSide` warns when label and value text beside the bar overlap on one side. `doubleLabelSides` gives the used sides, `_withDouble` (`src/ui/slabton-card.js`) passes `labelText` to the view.
- Label markup: `render.js` `doubleMarksHtml` adds `span.d-text.d-lbl.lb-start|lb-end` with `d-s|d-e` per label; `doubleLabelPlaces` sets the placement of the label. Labels have no `valign` (removed in review). Stage classes `dl-start` / `dl-end` reserve room (`doubleLabelCss`, `src/ui/styles.js`). CSS: `--slabton-double-label-gap` (block) and `--slabton-double-label-<start|end>-gap`; `text.label_start` / `label_end` give `--slabton-double-label-<side>-size|color|weight|opacity` (flat areas, `DOUBLE_TEXT_AREAS`). `dbl-baseline` is not applied to labels.
- Label click: `_bindDouble` binds the label's own `.d-lbl > span` to the side's actions, same as `.d-out`.
- Keys: `value_text` takes `position`, `side`, `gap`, `baseline`, `align`, `valign`. A side takes `entity`, `attribute`, `name`, `min`, `max`, `scale`, `unit`, `decimals`, `color`, `thresholds`, `value_text` (`align`, `gap`, `template`), `tap_action`, `hold_action`, `double_tap_action`.
- `double.zero`: number 1 to 99, default 50. `value_text.position`: `inside` or `outside`, `value_text.side`: `start` or `end`, `value_text.align` and `value_text.valign`: `auto`, `start`, `center` or `end` (default `auto`). Anything else warns and takes the default. `text_scale` is removed and ignored with a warning; `doubleTextPlaces` (`src/ui/render.js`) turns the two placements into `data-ax` (along the bar) and `data-cx` (across) on each text.
- `double.value_text.gap`: number 0 to 40 (px), default 3 (`OUTSIDE_TEXT_GAP_PX`), clamped; written as `--slabton-double-text-gap` (a `styles:` entry wins). `double.<side>.value_text.gap`: same range; `normalizeSide` (`src/core/double.js`) sets the key only when given, `buildVars` (`src/ui/styles.js`) writes `--slabton-double-<start|end>-text-gap` only for such a side. CSS `doubleSideGap(key)` falls back to the block variable; `doubleCss` uses it for the margin of `.d-out.d-s` / `.d-e`, `handleTextOutsideCss` takes the larger side gap for the stage padding (`.root.dbl`), `outsideHandleTextPx` the same maximum for the card height. `double.value_text.baseline`: `baseline` (default) or `center`, root class `dbl-baseline` / `dbl-center`; the CSS shifts the smaller text by `(room - own size) * 0.84` (`TEXT_BASELINE_EM`, an estimate) so the baselines meet. `double.<side>.value_text.align`: `auto`, `start`, `center`, `end` or unset (then the block's value); a wrong value is an error like `double.text_align`.
- Without an `entity` of its own a `double:` card takes the mode `value` (`normalizeConfig`); an ignored `double` block without an entity throws `entity is required`. `handleExtra` and the card height ignore `handle_size` for a double card.
- `text:` areas `start` and `end` (`font_size`, `color`, `font_weight`, `opacity`) are only turned into CSS variables on a double card (`textVars`); `value` has `font_weight` and `opacity` too. `opacity`: `textOpacity` (`src/core/config.js`), number 0 to 1 or `var(--name)`.
- `scale.labels`: `off`, `ends`, `zero`, `ends_zero`, `all` (`true` is `ends`, `false` or blank is `off`); label model `{ index, text, zero?, optional?, bound?, tick? }` (`src/core/config.js`). `all` marks every tick but the ends and the zero as `optional`; `thinLabels` (`src/ui/render.js`) hides what does not fit by measured layout (class `thin`, a `ResizeObserver` in `src/ui/slabton-card.js` runs it again on a resize, no run without layout). The extra tick at 0 is `.tick-zero` (`placeZeroTick`).
- A side needs an `entity`; `max` must be above `min` (else the range 0 to 100 is used, with a warning); `attribute` must be a plain attribute name (else a configuration error).
- Only in `mode: value`; other modes ignore `double` with a warning. With `double`, the options of the single bar (scale, `target`, `stickshift`, `states`, `switches`, `handle_zones`, `bar.entity`, `bar.attribute`, `bar.origin`, `bar.segments`, `bar.charging_entity`, `thresholds` of the card) are ignored with a warning.
- The card observes both side entities: a change of either redraws the bar.
- Touch area of a side's text: `.d-out > span` in `doubleCss` (`src/ui/styles.js`), bound in `_bindDouble` (`src/ui/slabton-card.js`) with the side's actions. `.d-text` keeps `pointer-events: none`, so the empty strip beside the text takes no tap.
- Code: `src/core/double.js` (`normalizeDouble`, `measureSide`, `doubleGeometry`), markup in `src/ui/render.js` (`.d-fill`, `.d-zero`, `.d-text`, `.d-hit`), rules in `doubleCss` (`src/ui/styles.js`).

## Value text

- Model: `value_text:` on a single bar; `double.value_text:` and `double.<side>.value_text:` on `double:`. Keys: see [Value text](appearance.md#value-text).
- `normalizeValueText` (`src/core/config.js`) maps the block onto the internal fields that render, styles and interaction read: `bar_text`, `bar_text_align|valign`, `handle_text_*`, `double.text_*`, side `text|text_align|text_gap`. The internal names keep the 1.4.x spelling.
- `LEGACY_VALUE_TEXT_KEYS` (`src/core/constants.js`) lists the flat keys and their `value_text` option. A new key wins over the flat one; each flat key that is set gives a console hint.
- `bar_text` is read as `value_text.template` without a hint. `src/core/templates.js` (thermostat) uses it.
- `value_text.align` sets the bar text (default center) and the fixed text beside the bar (default end); unset, both keep their default.
- Enum sets: `side` `auto` only on a single bar; `align` and `valign` `auto` only on `double`. On `double` only `template`, `align` and `valign` count: `position`, `side`, `gap` and the actions warn and are ignored.
- `text:` areas `bar`, `button`, `handle_label` feed `value`: `withLegacyTextAreas` (`src/core/config.js`) keeps one value per option, order `value` > `handle_label` > `button` > `bar`. Lossy when several are set.
- Editor: no form fields for `value_text` or `text` (`buildSchema` in `src/ui/editor.js`, core fields only). Keys stay as written when the form saves.
- Tests: `tests/core/value-text.test.js`, `tests/core/config.test.js`, `tests/ui/editor.test.js`.

## Handle text gap

- `value_text.gap` (1.4.x `handle_text_gap`, single bar, `config.js`): number 0 to `MAX_TEXT_GAP_PX` (40, `constants.js`), default `OUTSIDE_TEXT_GAP_PX` (3), clamped. A non-number warns and takes the default. Written as `--slabton-handle-text-gap` only when it differs from 3; a `styles:` entry wins.
- `outsideHandleTextPx` (`src/ui/styles.js`) reads the same value for the card height.
- With `double:` the key is ignored with a console warning (`config.js`, the check after the `double` block).

## Visual editor

Details of [Visual editor](configuration.md#visual-editor). Code: `src/ui/editor.js`.

- `buildSchema` gives the form fields, core only: `entity`, `mode` (section Advanced), `name`, `icon`, `min` / `max` / `unit` (mode `value`), `thickness`, `fill_color`, `scale` (switch, label `editor.scale_enabled`). Traverse, rotary and rotifera have their own forms.
- `traverseSchema` (mode `traverse`): `entity` (optional), `mode`, `handle_size`, `thickness`, `handle_shape`.
- `rotarySchema` (mode `rotary`): `entity` (required, `select` / `input_select`), `mode`, `orientation`, `handle_size`, `thickness` (`dialFields`, shared with `rotiferaSchema`). Everything else is YAML only.
- `valueFields` drops `min`, `max` and `unit` when the `bar:` block sets the same key (`bar:` wins, `config.js`).
- `cleanConfig` removes only top-level keys the form cleared (undefined, `null`, empty string). Nested blocks stay as written.
- `formData` and `resolveScale`: the switch maps a scale map or `true` to `true`; on keeps an existing map, off removes `scale`. Map options survive.
- `validationHints`: notes for `fill_color` (`safeCss`) and `scale.size` (above the thickness or below `MIN_SCALE_SIZE`), as text only (`textContent`).
- Note under the form: `docsUrl(lang)` (`/de/configuration/` for German, else the EN page), `target="_blank"`, `rel="noopener noreferrer"`; texts `editor.more_options` and `editor.more_options_link`, rewritten only on a language change (`_noteLang`).
- Tests: `tests/ui/editor.test.js` (core fields, no loss of YAML options), `tests/core/locales.test.js` (keys).

## Traverseshift

Details of [Mode traverse](modes.md#mode-traverse):

- Config: `normalizeTraverse` (`src/core/traverse.js`) reads the card options and the `traverseshift:` block (`arms`, `knob`, and the directions `up`, `right`, `down`, `left` with `tap_action`, `hold_action`, `icon`, `text`, `name`). Unknown keys warn and are dropped. Defaults `handle_size` 60, `thickness` 30, `arm_length` 20 (`TRAVERSE_DEFAULTS`); `arm_length` is limited to 8 to 120 (`MIN_ARM_LENGTH`, `MAX_ARM_LENGTH`).
- `handle_shape` accepts `round`, `square` and `oval`. `handle_effect` (`HANDLE_EFFECTS`, `src/core/constants.js`): `flat` (default) or `raised`, an unknown value is a configuration error; shared with the rotaryshift (see [Rotaryshift](#rotaryshift)).
- Keys of other modes are listed in `UNUSED_KEYS` (`src/core/traverse.js`) and warn once. Mode `traverse` is read early in `config.js` (`TRAVERSE_DEPS`, no import cycle).
- Geometry: `crossSize` and `crossWidth` (`src/core/traverse.js`): handle plus an arm on each side; an oval handle is `OVAL_RATIO` wider (`knobWidth`).
- Hold: `holdModeOf` (`src/ui/traverse.js`) gives `once` (with `hold_action`), `repeat` (only `tap_action`) or `none`. `REPEAT_MS` 300 (`src/ui/interaction.js`), flash `FIRE_MS` 350 (`src/ui/traverse.js`).
- Gestures: `createCrossInteraction` (`src/ui/interaction.js`), direction by the dominant axis (`directionOf`), threshold `DRAG_THRESHOLD_PX`. Window and document listeners exist only during a gesture (`watchPage`). `cancel()` on blur, `pagehide`, hidden tab (`visibilitychange`) and on disconnect (`_traverse?.cancel()` in `slabton-card.js`); no action runs then.
- DOM and CSS: `mountTraverse` (`src/ui/traverse.js`). Sizes as `--tr-*` variables (`traverseVars`); colors as `--slabton-*`; the user's `styles:` win last. The handle moves by `transform` only; reduced motion removes its transition.
- Lock: `blocked` only with `config.entity` and without `allow_unavailable_actions` (`isUnavailable`, `util.js`); a locked cross runs no action and holds nothing.
- Sections grid: `traverseGridOptions` takes the width of the cross, `traverseCardSize` the height.
- Known limits: the keyboard has no `hold_action`; touch behaviour (slide against page scroll, `touch-action: none` on arms and handle) is checked only on a real device.
- Tests: `tests/core/traverse.test.js`, `tests/ui/cross-interaction.test.js`, `tests/ui/traverseshift.test.js`; changed: `templates`, `template-picker`, `editor`.

## Rotaryshift

Details of [Mode rotary](modes.md#mode-rotary):

- Config: `normalizeRotary` (`src/core/rotary.js`) reads the card options and the `rotaryshift:` block (`direction`, `wrap`, `show`, `sign`, `labels`, `icons`, `dial_font_size`, `arm_font_size`, `sign_color`, `direct_select`) plus `bar_length` and `handle_effect`. Unknown keys warn and are dropped. Defaults from `ROTARY_SIZES` (`handle_size` 140, `thickness` 44, `arm_length` 110) and `BACK_ARM_PX` (30 for `back_arm_length`); `thickness` is never above `handle_size`.
- Entity: `ROTARY_DOMAINS` (`select`, `input_select`); another domain is a configuration error. `mode: rotary` must be set; the domain does not imply it.
- Options: `optionsOf` (non-empty strings, at most `MAX_OPTIONS` = 8); `ignoredOptions` warns once in `mountRotary` (`src/ui/rotary.js`).
- Steps: `stepOption` (wrap, or no step with one option). The sent option stands in for the state until the entity reports it, at most `PENDING_MS` (3000, `src/ui/rotary.js`).
- Dial: `dialAngle` spreads the options evenly over 360°. The face turns (`--rt-rot`) the short way to the long arm (`anchorOf`); a wrap keeps turning in the same direction. `.k-dial` carries `aria-hidden="true"`; the text of `.k-sr` in the `role="status"` handle tells the active option.
- Direction: `armsOf` (`src/ui/rotary.js`) puts the long arm to the right (horizontal) or up (vertical) with `direction: right`, the other way with `left`; the dial turns clockwise with `right` in both orientations. `AXIS` keeps its order (start = left / up, end = right / down), so the DOM order, `--rt-start` / `--rt-end` and the geometry of `preview` do not depend on the direction.
- Icons upright: an option icon (`ha-icon.o-i`) gets `--mark-rot` (angle of its mark, plus 180° when it reads inwards) and turns back by `--rt-rot` and `--mark-rot` in CSS, on the same 320 ms curve as the face (`rotaryCss`). The sign arrow and the texts keep turning with the dial.
- `bar_length`: `BAR_LENGTHS` (`auto`, `full`; `src/core/constants.js`). `normalizeBarLength` (`src/core/rotary.js`): `full` on a vertical bar warns and gives `auto`. `full` only sets CSS: class `tr-full` plus `tr-full-right` or `tr-full-left` (side of the long arm) on `.tr`; the width is `100%` with `--tr-cross-w` as the minimum, the long arm is stretched between the handle and the edge. Reach of the handle (`reachOf`, `--rt-path-*`) stays `arm_length`; `rotaryWidth` and `rotaryGridOptions` keep the width of `auto` as the minimum.
- Edge and effect (shared with traverseshift, `src/ui/traverse.js`): `.tr-edge` is an own layer over the arms and under the handle (the arms sit in a group with `--slabton-track-opacity`, which would dim a border on them), border `var(--slabton-bar-border, none)`; the handle takes `var(--slabton-handle-border, none)` (`box-sizing: border-box`). Both come from `styles:` (`bar-border`, `handle-border`), no config key. `handle_effect: raised` sets the class `raised` on `.knob` (`raisedCss`): radial light spot, inner shade and drop shadow from the handle color with `color-mix`, flatter on `.dragging` and `:active`; `--slabton-handle-shadow` still wins. Reduced motion removes the transitions.
- Gestures: `createCrossInteraction` (`src/ui/interaction.js`) with `onHandleTap` (`DOUBLE_TAP_MS` 280 in `src/ui/rotary.js`) and `onHandleHold` (`LONG_PRESS_MS` 500, then `REPEAT_MS` 300). The gesture code is shared with traverseshift; `onHandleTap` runs only when the handle never reached a direction.
- Lock: `blocked` when `isUnavailable` (`util.js`) applies without `allow_unavailable_actions`, or when there are no options. A locked dial runs no action.
- Direct select: `dialHit` (`src/core/rotary.js`, pure) maps a point relative to the centre of the handle, the option count, `spin` and the turn of the face to an option index, or `null` inside `directCenterRadius(size)` = max(22, 0.18 x size). Active with `direct_select` and `handle_size >= DIRECT_MIN_HANDLE_PX` (80). `onHandleTap` gets the client coordinates of the pointer down. `handleTap` (`src/ui/rotary.js`) sends a mark at once and drops a waiting tap; the sector of the active option steps like the middle. For `SPIN_MS` (320, also the CSS transition of the face) after a turn a tap outside the middle does nothing. Class `pick` on `.knob` gives the pointer cursor.
- Sizes and CSS: `rotaryVars`, `rotaryGridOptions`, `rotaryCardSize`, `rotaryMarkup`, `dialMark`, `fillFrom`, `armsOf` and `anchorOf` live in `src/ui/rotary-view.js` (`src/ui/rotary.js` re-exports the three sizing functions). `rotaryVars` sets the `--tr-*` variables of the cross plus `--rt-start`, `--rt-end`, `--rt-path-*`. `rotaryCss` stays in `src/ui/rotary.js`. `gridOptionsForWidth(barWidth)` (`src/core/rotary.js`) is the one sections grid of a dial, used by rotary and rotifera.
- Fill: `fillFrom(config, sideways)` runs from the edge of the round handle (at rest the arm meets the circle) to the corner of the crossing (`thickness / 2 - 1`) as the handle moves sideways, smoothly, and is there at `thickness / 2`. Rest and `rotary` unchanged.
- Editor: `rotarySchema` in `src/ui/editor.js`; tile `rotaryshift` in `src/core/templates.js` (domains `select`, `input_select`).
- Tests: `tests/core/rotary.test.js`, `tests/ui/rotaryshift.test.js`; changed: `tests/core/templates.test.js`, `tests/ui/template-picker.test.js`, `tests/ui/editor.test.js`.
- `levels`, `start_level`, `level_arm_length`, `level_wrap`, `level_direction`, `level_arm_side`, `level_ring`, `level_values`, `level_dots` and `level_dots_side` on `mode: rotary` are ignored with a warning (`ROTIFERA_ONLY_KEYS`, `src/core/rotary.js`).
- Known limits: long texts on the dial shrink to 9 px and are then cut at the edge. Touch behaviour (slide against page scroll) is checked only on a real device, as for traverseshift.

## Rotifera

Details of [Mode rotifera](modes.md#mode-rotifera):

- Config: `normalizeRotifera` (`src/core/rotifera.js`) reads `levels` (2 to `MAX_LEVELS` = 10; more are dropped with a warning), `start_level` (`normalizeStartLevel`, a whole number in range, else 0 with a warning), `remember_level` (`normalizeRememberLevel`, see [Remembered level](#remembered-level)), `level_wrap`, `level_direction` (`ltr`, `rtl`), `level_arm_side` (`start`, `end`), `level_ring` (`follow`, `fixed`), `level_values` (`show`, `hide`), `level_arm_length` and `back_arm_length` (both default `LEVEL_ARM_PX` = 40, limits `MIN_ARM_LENGTH` / `MAX_ARM_LENGTH`, shared with traverse; `level_arm_length` is at least `MIN_LEVEL_ARM_PX` = 16, a shorter value warns and is raised) and the `rotiferashift:` block (`BLOCK_KEYS`, read by `normalizeBlock` as in rotary). Enum values are checked by `pickEnum` / `pickOrWarn`. The card has `entity: null`; each level has its own, checked with `checkEntity` and `ROTARY_DOMAINS`.
- Level keys: `name`, `icon`, `entity`, `show`, `labels`, `icons`, `hold_action`, `states` (`LEVEL_KEYS`); other keys warn. Rules: [Rules (states)](#rules-states).
- Ends (2.1.0): a cross arm that leads past the first or last level is not drawn, with its groove and the corner rounding of that side; the arm of the active level stays, dimmed. Before 2.1.0 the arm of that side stayed dimmed. `color`, `level_dots` and `level_dots_side` are removed and warn (the colours are `--slabton-ring-color-1..4`, set in `styles:`). `hold_action` `toggle` / `more-info` without an entity get the level's entity (`levelAction`). Card-level `UNUSED_KEYS` lists the rotary keys and `entity`, `hold_action`, `rotaryshift`, `labels`, `icons`, `show`, `sign`.
- Level state: a closure variable of `mountRotary` (`src/ui/rotary.js`), not stored. `CROSS_AXIS` maps the orientation to the arm directions (`previous`, `next`): horizontal down / up, vertical left / right. `level_wrap` decides at the ends (no wrap: the arm is dimmed and runs nothing).
- Ring: `ringLayout` (`src/core/rotifera.js`) gives the radius and the ten places; level *i* sits on place *i* at the start. The ring turns as one piece in a `.rf-spin` group (Web Animations, 320 ms; off with reduced motion); the cross arms sit above it in the mask `.rf-under`. `ringTurn` counts the turns, `spinRing` and `pickLevel` (`src/ui/rotary.js`) move the ring and choose the place of a level. `renderRing` and `renderCross` draw it. `level_ring: fixed` keeps the ring at the rest place of the handle instead of moving with it (`--rt-kx`, `--rt-ky`).
- Ring markup and text (`src/ui/rotifera.js`): `ringHtml` and `crossPiecesHtml` build the markup from numbers, ids and enum classes only; names and icons go in by `textContent` and `setAttribute`. Ring text is an SVG `textPath` on the arc (lower half reversed, so it reads upright); `fitRingText` shortens it to the place, with a tolerance of 0.01 px.
- Colour: four groups, `--slabton-ring-color-1` (levels 1 to 3), `-2` (4, 5), `-3` (6 to 8), `-4` (9, 10); they turn with the levels. Separator `--slabton-ring-separator-color` (1 px), band and separator turn with the ring.
- Value arms (`level_values: show`): one arm per inactive level with a value, drawn outside its place with `--slabton-petal-*`.
- Changing the level clears the pending step and the tap timer and rebuilds the dial (`faceKey`); the arm text animates with `arrive`; the screen reader text (`.k-sr`) names the level and the option. Changing the level is allowed while the entity is blocked.
- Removed in 2.0.0: the half-circle marks (`levelDotLayout`, `bandPath`, `levelMarkPx`, `LEVEL_DOTS`, `LEVELS_PER_QUARTER` and the `LEVEL_DOT_*` / `LEVEL_BAND_*` constants) and `level_dots` / `level_dots_side`. The ring replaces them.
- Markup and CSS: `src/ui/rotifera.js` (`crossPiecesHtml`, `ringHtml`, `rotiferaCss`, `rotiferaGridOptions` = `gridOptionsForWidth(rotiferaWidth(config))`). Cross arm slide: `.pc-x` / `.k-path-x` with 160 ms, not under reduced motion; `rf-ready` after the first paint. The cross arms take no hover tint.
- Long-arm text and cross-arm icons (rotary and rotifera, same code): the icon box of each arm is square, as thick as the arm, at its outer end (`--rt-end-box` = 2 x `--rt-icon-in`; icon centre `--rt-icon-in` from the end, default half a thickness, override with the `styles:` variable `--slabton-arm-icon-inset`; the text end uses `--slabton-arm-text-inset`). `fitArmText` (`src/ui/rotary.js`) ends the long-arm text `--rt-text-end` (default half a thickness) before the end; when it does not fit it sets `.wide` (padding to the handle edge), then `.tight` (6 px from the end). It measures on mount, per animation frame, on update, and on a size change of the card: a `ResizeObserver` on the root, disconnected by `cancel()` and `destroy()`, observed again by `resume()` (called from `connectedCallback`). The observer acts only on a changed size, so the class change does not loop.
- Width and height: `rotiferaWidth` / `rotiferaHeight` (`src/core/rotifera.js`) add the room of the ring and the value arms around the cross (padding `rotiferaPad`, also used by `.tr-pad` in `src/ui/rotary-view.js`); `src/ui/rotary.js` (`rotaryCardSize`) uses `rotiferaHeight`.
- Dispatch: `MODE.ROTIFERA` (`src/core/constants.js`), the mode switch in `config.js`, `isCrossMode` / `isDialMode` in `slabton-card.js`; the entity list for `hass` updates holds all level entities.
- Editor: `rotiferaSchema` in `src/ui/editor.js` (no `entity`): mode (Advanced), `orientation`, `handle_size`, `thickness` and the select `level_values` (label `editor.level_values`; `editor.level_dots` is removed). The `level_*` options other than `level_values` are YAML only. Tile `rotiferashift` in `src/core/templates.js`.
- Tests: `tests/core/rotifera.test.js`, `tests/ui/rotifera.test.js`; changed: `tests/core/rotary.test.js`, `tests/core/templates.test.js`, `tests/ui/template-picker.test.js`.
- Known limits: the `allow_unavailable_actions` option is not verified for this mode in this release; touch behaviour of the ring and the cross arms is checked only on a real device. The active level and the level on the opposite cross arm have no value arm. Names on the ring are cut at small handles (`handle_size` 56 to 100), long values on the value arms too. The active cross arm is dimmed at the end of the levels. A rule icon (`states:`) reaches the ring place only, not the cross arms. The width of the band is the block option `ring_width` (`ringWidth` in `src/core/rotifera.js`, 26 to 48 px, config `ring_band`), not a CSS variable: the layout and the card size are computed from it.

## Planumshift

Details of [Mode planum](modes.md#mode-planum):

- Config: `normalizePlanum` (`src/core/planum.js`, called from `normalizeConfig` in `config.js`) reads `levels` (`MIN_LEVELS` 2 to `MAX_PLANUM_LEVELS` = `MAX_OPTIONS` 8; more are dropped with a warning), `start_level` (`normalizeStartLevel`), `remember_level` (see [Remembered level](#remembered-level)), `level_ring` (`follow`, `fixed`), `back_arm_length` and the `planumshift:` block (`BLOCK_KEYS`, `normalizeBlock`; `ring_width` through `ringWidth`, 26 to 48 px, config `ring_band`). The card has `entity: null`. `center_icon` was removed in 2.1.0: `REMOVED_KEYS` warns "center_icon was removed in 2.1.0 ... and was ignored" whatever the value, and the config has no such key.
- Levels and items: a level has `name`, `icon`, `color`, `hold_action`, `items`, `states` (`LEVEL_KEYS`; `ITEM_PLACES` = 10 places, `null` = empty). An item has `entity` or `entities` (`ITEM_KEYS`, `MAX_ITEM_ENTITIES` = 20), `name`, `icon`, `icon_off`, `tap_action`, `color`, `states`.
- Rules and badge: `itemRule`, `levelBadge`, `levelColor` and `levelIcon` in `src/core/planum.js`, `levelRule` in `src/core/rotifera.js`; see [Rules (states)](#rules-states). Colour order: item rule, item `color`, level rule, level `color`. Unknown keys warn. `kind` is `switch` when every entity is in `SWITCH_DOMAINS` (`switch`, `input_boolean`, `light`), else `display`.
- Pure logic (`src/core/planum.js`): `statusOf` (on, off, mixed, unavailable), `itemView`, `itemActions` (a switch taps `homeassistant.turn_on` / `turn_off` on its usable entities; otherwise more-info; hold is more-info), `expectedStatus` for the pending state. `PENDING_MS` = 3000.
- Dial: `ui/rotary.js` takes the planum sources (`planumSources`, the options are the texts `"0"` to `"n-1"` of the levels, `planumOptions`); `selectLevel` sends nothing and calls `items.setLevel`. `current()` returns the active level on this mode.
- Fan (2.1.0): `fanPath(angle, count)` (`src/core/planum.js`, pure) gives the path of one piece in a box of 100 units (the handle) round the middle: radii `FAN_INNER` 0.055 and `FAN_OUTER` 0.115 of the handle, width 360° / `count` less `FAN_GAP_DEG` (5°), `angle` clockwise from the top. `rotaryMarkup` writes `svg.k-fan` (`viewBox="-50 -50 100 100"`, planum only, after `.k-dial`); `paintBadges` (`src/ui/rotary.js`) builds one `path` per level with `angle = -spin * dialAngle(index, count)` (where `dialMark` puts the mark) and sets `hidden` and `--bd` per level from `levelBadge`. `.k-fan` turns with `--rt-rot` on the same curve as `.k-dial` (`rotaryCss`); the look is `.k-fan path` in `planumCss` (fill `--bd`, else `--slabton-badge-color`, else `--error-color`; stroke `#fff` 0.5 px, `non-scaling-stroke`). There is no icon of the card in the middle of the handle in any shift mode (`.k-sign` is gone; the dot `.k-axis` always shows).
- Ring: `planumRing` (`halfRingGeometry` in `src/core/ring.js`, shared with rotifera), `placeAngles` with `RING_TURN` (horizontal 0, vertical 270). Markup `planumRingHtml` and CSS `planumCss` (`src/ui/planum.js`); the items are painted by `mountPlanumItems` there and run their actions through `host.run`. Labels and icons go in by `textContent` and `setAttribute`.
- Size: `planumPad` (`ringPad`), `planumWidth`, `planumHeight` (`src/core/planum.js`) feed `rotary-view.js` (`rotaryCardSize`, `rotaryGridOptions`, `padStyle`, `rotaryMarkup`).
- Dispatch: `MODE.PLANUM` (`src/core/constants.js`), `SHIFT_MODES` in `config.js`. Editor: `planumSchema` in `src/ui/editor.js` (mode, `dialFields`). Tile `planumshift` in `src/core/templates.js`, texts `editor.template.planumshift` and `_desc` in the locales.
- Tests: `tests/core/ring.test.js`, `tests/core/planum.test.js`, `tests/ui/planumshift.test.js`; changed: `tests/core/templates.test.js`, `tests/ui/template-picker.test.js`.
- Known limits: no `allow_unavailable_actions` (no card entity). `unknown` counts as off, not grey, on purpose (push-style entities stand on `unknown`). `level_arm_length` has no effect. The touch behaviour of the ring is checked on a real device only. Rule animations run on the segment only, the icon stays still. A rule that fits hides the instant tap feedback until Home Assistant reports the new state.

## Orbisshift

Details of [Mode orbis](modes.md#mode-orbis):

- Config: `normalizeOrbis` (`src/core/orbis.js`, called from `normalizeConfig` in `config.js`) needs an `entity` of `select` / `input_select` and reads the `orbis:` block (`BLOCK_KEYS`: `direction` in `ORBIS_DIRECTIONS`, `show`, `labels`, `icons`, `states`, `ring_width` through `ringWidth`, config `ring_band`, `sign_color`). The block has its own reader. Options of the other shift modes warn once (`UNUSED_KEYS`, `warnUnusedKeys`). `handle_size` defaults to `ORBIS_HANDLE_SIZE` (100), the handle is always round.
- States: `orbis.states` is a map `option -> { color, icon, animation, rules, hold_action }` (`normalizeStates`; `animation` from `RULE_ANIMATIONS`; `rules` through `normalizeRules`). Holding the handle runs `orbisHoldAction`: the action of the shown option, else the card `hold_action`, else more-info. `orbisEntities` lists the select and the rule entities for redraws. `orbis.states` is read with `Object.hasOwn`, so an option called `constructor` or `__proto__` picks up nothing from the prototype. `optionView` gives per option `label`, `icon`, `text`, `color`, `animation`; the state `icon` wins over `orbis.icons`.
- Options: `orbisOptions` (non-empty strings, `ORBIS_PLACES` = 12 at most), `ignoredOrbisOptions`, `placeOptions` (12 slots, `null` for a slot without an option; such a slot is not drawn), `orbisPlaceCount` (number of options, at least 1: the places drawn), `nextOption` / `previousOption` (`stepOption` with wrap), `placeAngle(slot, direction, count)` (`360 / count` degrees per place, by direction), `turnTo` (next angle of the LED, keeps the way of a step). `PENDING_MS` = 3000.
- Ring: `fullRingGeometry`, `fullRingSectors` and `sectorPath` in `src/core/ring.js`: `FULL_RING_PLACES` places of 30°, the first on top, clockwise; the ring grows until one of twelve places is `RING_PLACE_MIN_PX` (24) wide along the arc. `orbisRing` and `orbisDiameter` (`src/core/orbis.js`) give the size, always that of twelve places; `orbisCardSize` and `orbisGridOptions` feed `getCardSize` and `getGridOptions`.
- Full circle (2.2.0): the places share the whole circle. `orbisRingFor(config, count)` (`fullRingForCount` in `src/core/ring.js`) keeps the radius and the band of `orbisRing` and sets `step` = 360° / `count` and the angles of the places (count below 1 counts as 1). `sectorPath` draws a sector of 360° (one option) as two circles that run the other way round (the middle stays open) and sets the large-arc flag from 180° on (two options: half rings). The markup holds twelve slots (`.ob-seg`, `.ob-ph`); `layout(count)` in `createView` (`src/ui/orbis.js`) draws the first `count` of them anew when the number of options changes (`d` of the segment, `--ob-a`, `href` of the text path) and gives the others the class `ob-off` (`display: none`). Without options the ring is one faint, closed place (`ob-empty`) and the card stays blocked. The LED, the text path (above 90° and below 270° the path `-f`) and the text room follow the count.
- UI: `src/ui/orbis.js` (`orbisCss`, `orbisMarkup`, `mountOrbis`, `orbisVars`), mounted by `_setCross` in `slabton-card.js` like the other shift modes. A place is an SVG path `.ob-seg` with its holder `.ob-ph` (icon or text); the path takes the interaction of `createInteraction` (tap), the holder takes no pointer events. A tap on a place drops a handle tap that still waits for a second one. The handle is a `.knob` (`knobClass`) with the dot `.k-axis` and the LED `.k-led` in `.k-hand`, turned by `--ob-led`; a double tap on the handle steps back. Texts of the user go in with `textContent` / `setAttribute`.
- Ring text (2.2.0): as on the rotiferashift, an SVG `textPath` on the arc of the ring. `orbisMarkup` writes two paths into the ring (`#<id>-n` clockwise, `#<id>-f` against it, from `textPath` in `src/ui/ring.js`, shared with `src/ui/rotifera.js`; `<id>` is `ob<n>`, also `data-ring` of `.ob`) and per holder `svg.ob-t > text.ob-tx > textPath`; the holder turns by `--ob-a`, so the text sits on the arc at the top of its frame. A place with an angle above 90° and below 270° (with twelve options slots 4 to 8, both directions) uses the path `-f`, so its text reads upright; the places at 90° and 270° read along the vertical. The icon `.ob-ic` turns back by `--ob-a`. The class `ob-icon` on the holder hides the text of a place with an icon. Room: `orbisTextWidth(config, count)` (`src/core/orbis.js`) = the arc of a place on the middle of the band (`radius * min(step, 2 * TEXT_ARC_HALF_DEG)`, so no more than the 80° of the text path, `src/core/ring.js`) less `TEXT_MARGIN_PX` (4); `fitRingText` fits the text to it (7 px at the least, then an ellipsis). The font size is `min(var(--slabton-ring-font-size, <fitted>px), <fitted>px)`.
- Dispatch: `MODE.ORBIS` (`src/core/constants.js`), `SHIFT_MODES` in `config.js`. Editor: `orbisSchema` in `src/ui/editor.js` (entity, mode, `handle_size`, `orbis.direction`). Tile `orbis` in `src/core/templates.js`, texts `editor.template.orbis` and `_desc`, `editor.orbis`, `editor.orbis_direction` and `orbis.handle` in the locales.
- Tests: `tests/core/orbis.test.js`, `tests/core/ring.test.js`, `tests/ui/orbis.test.js`; changed: `tests/core/templates.test.js`, `tests/ui/template-picker.test.js`, `tests/ui/editor.test.js`.
- Halo and nudge (2.3.0): the dot in the middle of the handle (`.k-axis`) has the dark halo ring of the rotaryshift. A tap on a place (also Enter or Space on a focused place) nudges the handle towards it: 12 % of the handle and back again, about 260 ms in all (`NUDGE_SHARE`, `NUDGE_MS`, `src/ui/orbis.js`). The active place nudges too, but sends nothing. A tap, double tap or hold on the handle, a change from outside and a blocked card do not nudge. Reduced motion turns the nudge off.
- Known limits: the touch behaviour of the ring is checked on a real device only. A select with duplicate options shows the same text on two places and lights both.

## Log scale

Details of [Log scale](configuration.md#log-scale-barscale):

- Config: `normalizeBarScale` (`src/core/config.js`) checks `bar.scale` against `BAR_SCALES` (`src/core/util.js`). `barScaleBlocker` gives the reason for the fallback to `linear`: stickshift, no value mode or `bar.entity`, `bar.origin` other than the start, `min` not above 0; for `double:` it gives no reason, the sides decide. Result: `config.bar_scale` (the raw card value, also with `double:`).
- Per side: `sideScale` (`src/core/double.js`) reads `double.<side>.scale` (`scale` is in `DOUBLE_SIDE_OPTIONS`; the key is written only when set; an invalid value warns and is `linear`). `withSideScales` / `resolveSideScale` give each side its `scale`: its own value, else `bar.scale`; `log` only with a `min` above 0 and a `max` above `min` on that side, else a warning and `linear` for that side. `doubleGeometry` and `measureSide` read `side.scale`; `double.zero` plays no part.
- Mapping: `valueToFraction` / `fractionToValue` (`src/core/util.js`) are the only place for value to position. Users: `measureValue`, `targetFraction`, `valueAt`, `stepRelease` (`src/core/modes/value.js`), `measureSide`, `gradientCss`, `segmentGradientCss`, `colorAt` (`src/core/double.js`). `isLogScale` needs `min` above 0 and `max` above `min`; otherwise linear.
- `LOG_ZERO_SHARE` (0.05, `src/core/util.js`): position of `min` on the bar. 0 to `min` runs linearly over the first share (0 gives 0), `min` to `max` logarithmically.
- Arrow keys: `logKeyValue` (1 % of the bar length, `KEY_STEP_SHARE`) when there is no `step`; `linearKeyValue` otherwise.
- Ticks: `logTickValues` and `logScaleTicks` (`src/core/config.js`) give the values at `min`, every power of ten and `max`; `normalizeScale` adds `scale.positions` (0..1 along the bar) and ignores `scale.ticks`. `tickEdge` (`src/ui/render.js`) uses the positions. `allLabels` reads the tick values (`logValues`). More than `MAX_SCALE_TICKS` ticks or a range without fixed `min` / `max` drop the scale with a warning.
- Warnings: `bar.scale must be one of ...`, `bar.scale "log" ...` (the blocker text), `double.<side>.scale "log" needs double.<side>.min above 0 ... and was ignored` (one per side, also when the side inherits `bar.scale`), `scale.ticks has no effect ...`, `bar.scale is not available in mode ...` (`warnShiftBarScale`, `SHIFT_MODES` in `src/core/config.js`, checked in `normalizeConfig`).
- Editor: `logScaleNeedsMin` (`src/ui/editor.js`) shows `editor.hint_log_min` (de / en locales). No form field.
- Demo: preset `log` in `docs/demo-app/examples.js` (1000 to 150000 W).
- Tests: `tests/core/config.test.js`, `tests/core/double.test.js`, `tests/core/modes/value.test.js`, `tests/ui/editor.test.js`, `tests/ui/render.test.js`.
- Naming: the option `bar.scale` and the block `scale:` (tick marks) are different things; the docs explain the difference, the code keeps both names.

## Rules (states)

Details of `states:` on planumshift items and levels and on rotiferashift levels, and of `orbis.states.<option>.rules` (see [Mode planum](modes.md#mode-planum), [Mode rotifera](modes.md#mode-rotifera) and [Mode orbis](modes.md#mode-orbis)). Code: `src/core/rules.js` (`normalizeRules`, `matchRule`, `ruleEntities`, pure).

- A rule has exactly one of `value` and `from`. `value` compares the text of the state (YAML `on` / `off` as "on" / "off", numbers as their text). `from` needs a numeric state at or above the number; `unavailable`, `unknown` and an empty state never fit.
- `attribute` (needs `entity`): the rule reads that attribute of its entity instead of the state; numbers and booleans compare like a state (`true` / `false` as "on" / "off").
- An orbis rule takes `color`, `icon`, `animation`, needs `entity` and counts while its option is the active one.
- Keys: `entity`, `attribute`, `value` or `from`, `color`, `icon`, `animation` (`pulse` or `blink`), `badge` (boolean, items only). Other keys warn. No templates, nothing is evaluated.
- Effects per place: a planumshift item takes `color`, `icon`, `animation`, `badge`; a planumshift level takes `color` and `icon` and needs its own `entity`; a rotiferashift level takes `color`, `icon`, `animation`, with `entity` optional (default: the level's select). An effect the place does not take warns.
- The first rule that fits wins and gives all its effects. Only a planumshift level looks up each effect on its own, so there an icon rule and a colour rule do not hide each other. Order counts: higher thresholds first. At most 10 rules per list; more warn and are dropped.
- Without `entity`, an item's `value` reads its status (`on`, `off`, `mixed`, `unavailable` for a group; the state of a single entity), and its `from` reads its first entity.
- `color` must be a plain CSS colour (`safeCss`); another value warns and is ignored. A rule's colour fills its segment fully; a fixed colour only changes the tone (on full, off faint, mixed half).
- `animation` stops under reduced motion; colour and badge stay. Entities of rules are watched: a change redraws the card.
- `badge: true` on an item: the level's piece of the fan (see [Planumshift](#planumshift)) takes the colour of the first such item in the order of the places (`levelBadge`). One piece per level, also for the active level; up to eight.

## Hover text

- Places that show only an icon get a native tooltip: `title`, or an SVG `<title>` on ring places. Text is "name: state", the state formatted by Home Assistant in the user's language (`hass.formatEntityState`); the raw state is the fallback.
- Where: dial marks (rotary, rotifera, planumshift levels), ring places (planumshift items), traverse arms, stickshift points, media keys. A place with visible text gets none. An action item without an entity shows its name only.
- One function sets it (`setHint` and `hintText`, `src/ui/hint.js`), with `textContent` and `setAttribute` only. Touch shows no tooltip.

## Remembered level

Details of `remember_level` (see [Mode planum](modes.md#mode-planum) and [Mode rotifera](modes.md#mode-rotifera)). Code: `src/core/remember.js`.

- Stored in `localStorage` per browser. The key is made of the mode and the names of the levels: cards set up alike share the level, renamed levels start over.
- A stored value must be a whole number below the number of levels; otherwise, or with storage blocked, `start_level` applies.
- Only the level is stored. No entity is changed and no helper is created in Home Assistant.

## Development

```bash
npm install
npm run lint
npm test
npm run build
```

`dist/slabton.js` is the only release file. `npm run check-version` compares
`package.json` and `src/version.js`.

Source layout: `src/core/` has no DOM access (config, constants, time, placeholders, i18n, pulse and the
modes in `modes/`). `src/ui/` holds the card, render, styles, interaction, editor and animations.
`core` never imports from `ui`. Tests mirror this layout in `tests/core` and `tests/ui`.

Texts live in `src/core/locales/<language>.json`. To add a language, copy `en.json`, translate the values,
keep keys and `{placeholders}`, and register the file in `src/core/i18n.js`. `tests/core/locales.test.js`
checks that every language has the same keys and placeholders as English.

## Roadmap

Planned as separate follow-ups: setting a counter by dragging;
card lock; circle and 3/4 circle; multiple bars and handles; select dropdown; hour and minute hands on the scale; other calendars.
