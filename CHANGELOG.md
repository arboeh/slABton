# Changelog

All notable changes to this project are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), versioning: [SemVer](https://semver.org/).

## [2.3.0] - 2027-01-02

### Changed

- Orbisshift: the dot in the middle of the handle has the dark halo ring of the rotaryshift.
- Orbisshift: a tap on a place of the ring (also with Enter or Space on a focused place) nudges the handle towards the place (12 % of the handle, about 260 ms) and it springs back. The active place nudges too, and sends nothing. A tap, double tap or hold on the handle, a change from outside and a blocked card do not nudge. Reduced motion turns the nudge off.

## [2.2.0] - 2026-12-31

Orbisshift: a handle with a full ring, one place for each option of a `select` or `input_select` (twelve at most), the places sharing the whole circle. No bar, no cross arms, no swipe, no levels.

### Added

- New mode `orbis` (`mode: orbis`, `entity` a `select` or `input_select`). The ring stands still: the first place is on top. A tap on a place sends its option, a tap on the handle the next option (after the last the first), a double tap the previous one, holding the handle runs a hold action (more-info without one). The active place is lit in the colour of the handle; a LED on the handle points at it. Docs: *Mode orbis*.
- Block `orbis:` with `direction` (`right` default: clockwise, `left`: counter-clockwise), `show` (`text` default or `icon`), `labels`, `icons`, `states`, `sign_color` and `ring_width` (26 to 48 px).
- The text of a place runs on the arc of the ring, as on the rotiferashift: turned with its place, the places in the lower half the other way round, so the text reads upright. Icons stay upright. The room for a text is the length of the arc of its place on the middle of the band (360/N degrees, 30 with twelve options), but no more than the 80 degrees of the arc the text runs on, so it grows with fewer options, a bigger handle and a wider `ring_width`; a longer text gets smaller, then is cut with an ellipsis. `--slabton-ring-font-size` sets the largest text size, as on the other rings.
- `orbis.states`: per option a `color` (tints its place and the handle while it is active), an `icon` and an `animation` (`pulse` or `blink`).
- `orbis.states.<option>.rules`: color, icon and animation of the active option by the state of another entity. Rules (`states:` of all modes) can read an `attribute` of their entity.
- `hold_action` of the handle, per option (`orbis.states.<option>.hold_action`) or for the card.
- The places share the whole circle: with N options each place is 360/N degrees wide, the first centered on top, and there are no empty places (12 options: 30 degrees each, 2: two half rings, 1: one closed ring). The ring and the card keep the size of twelve places; when the select gets or loses options, the ring is drawn again. Without options the ring is one faint, closed place and the card stays blocked. More than twelve options: the first twelve are used and the card warns once in the console.
- Quick-start tile *Orbisshift* and a visual editor form (entity, handle size, direction of rotation); texts in English and German.
- Demo: the example *Orbisshift* with a select of six scenes.

### Changed

- **Behavior change** (rules in `states:`, all modes): a rule with `attribute` but without `entity` is now a configuration error. Version 2.1.0 ignored the key with a console warning.

## [2.1.0] - 2026-12-30

Rules (`states:`) for the planumshift and the rotiferashift: a place of the ring changes its colour, icon or animation with its state, and a fan in the middle of the handle marks the levels with an item that needs attention. The card icon no longer sits in the middle of the handle. Places that show only an icon get a hover text, and `remember_level` keeps the level chosen last after a reload.

### Added

- `states:` rules on planumshift items and levels, and on rotiferashift levels. A rule says when it applies (`value`: a state, or `from`: a number the state reaches) and what it changes: `color`, `icon`, `animation` (`pulse` or `blink`), and on items `badge`. The first rule that fits wins; up to ten rules per list. Animations stop with reduced motion; colour and badge stay. Docs: *Mode planum*, *Mode rotifera*, *Rules (states)*.
- Planumshift fan: each level with an item that needs attention (a rule with `badge: true`) gets one piece of a ring round the centre of the handle, pointing the way its mark on the dial points and turning with the dial. The piece has the colour of the first item rule with `badge: true` (`--slabton-badge-color`, else the theme's error colour, without `color`). It shows on the active level and on the others. At most one piece per level, up to eight; a light line separates the pieces. The option is still `badge: true`.
- Planumshift: fixed `color` on a level (colours its handle and ring while it is active) and on an item (its place). The icon of a level can follow an entity through a rule.
- `remember_level: true` (planumshift and rotiferashift, default `false`): the level chosen last is shown again after a reload. It is kept per browser. Docs: *Mode planum*, *Mode rotifera*.
- Hover texts (native `title`, SVG title on ring places) on places that show only an icon: dial marks, ring places, traverse arms, stickshift points and media keys. The text is "name: state", with the state formatted by Home Assistant in the user's language. Touch shows no text. Docs: *Hover text*.

### Changed

- **Behavior change** (rotiferashift): at the first and the last level the cross arm that would lead past the end is removed, with its groove and rounded corners on that side. The arm that carries the active level stays, dimmed, and runs no action. Version 2.0.0 kept the arm on both sides.
- Ring segments take their opacity one by one, so a rule colour fills its segment fully.
- A cross arm that ends inside the ring: the ring follows its rounded end with a gap of 1 px and closes behind it. Longer arms are unchanged.
- Planumshift dial: a level name too long for its mark (under 9 px) shows the level's icon; without one, the text gets smaller.

### Fixed

- Rotiferashift with six or more levels: the cross arm that carries the opposite level is no longer hidden, so that level shows again.
- A hole in the ring where a cross arm had been removed.
- Planumshift: an action place without an entity shows no state in its hover text.
- Hover text of the replacement icons on a small dial handle: the dead centre for hover is 0.18 times the handle size (at least 22 px). Taps are unchanged.

### Removed

- **Behavior change** (rotaryshift, rotiferashift, planumshift): the card `icon` no longer shows in the middle of the handle. The middle is always the dot of the axis; the icon stays in the header. In the planumshift the fan of alarms uses that place. `center_icon` (planumshift, since 2.0.0) is removed: the card warns in the console and ignores it.

## [2.0.0] - 2026-12-29

Planumshift: a dial of levels with a fixed ring of buttons, for example one level per camera. Rotiferashift with a ring of up to ten levels round the handle. **Behavior change**: the half circle of marks, the colour per level and the `level_dots` options are replaced by the ring. Cards that still set `level_dots`, `level_dots_side` or `levels[].color` load, warn in the console and ignore those keys.

### Added

- Planumshift (`mode: planum`): the handle turns through up to eight levels like a rotaryshift, without a `select` behind it. The ring round the handle has ten places, two half circles of five (above and below a horizontal bar, left and right of a vertical one), and shows the items of the active level: switches, lights and other entities. A tap switches a switch or light; a tap on another item and a hold open more-info. A hold on the long arm runs the level's `hold_action`. Docs: *Mode planum*.
- Planumshift: `level_ring` (`follow` or `fixed`), `center_icon` (`false` hides the card icon in the handle) and the `planumshift:` block (`direction`, `wrap`, `show`, `direct_select`, `dial_font_size`, `arm_font_size`, `ring_width`).
- `ring_width` in the `rotiferashift:` and `planumshift:` blocks: width of the ring band, 26 px (default) to 48 px; a wider ring makes the card bigger. Docs: *Mode rotifera*, *Mode planum*.
- Styles: `--slabton-ring-on-color`, `-off-color`, `-mixed-color`, `-text-color`, `-on-text-color`, `-mixed-opacity` and `-separator-color` for the buttons of the planumshift (`-opacity` is shared with the rotiferashift band). Docs: *Planumshift ring*.
- Visual editor: tile **Planumshift** (asks nothing, writes two empty levels); its form shows mode, orientation, handle size and thickness.
- Rotiferashift: the levels sit on a ring round the handle, up to ten (`levels`, 2 to 10). The whole ring turns: the active level always stands on the active cross arm, highlighted. Each other level shows its icon, else its name as text on the arc. Empty places stay visible. Docs: *Mode rotifera*.
- `level_wrap` (`false` default): at the ends the levels continue, on the cross arms and on the ring, also over empty places. Docs: *Mode rotifera*.
- `level_direction` (`rtl` default, or `ltr`): order of the levels round the ring.
- `level_arm_side` (`start` default, or `end`): which cross arm carries the active level.
- `level_ring` (`follow` default, or `fixed`): the ring moves with the handle when it slides across the bar, or stays in place. The ring turns in both cases.
- `level_values` (`hide` default, or `show`): a small arm outside the place of each inactive level shows the value of that level's select, as its icon or text. A level without a value has no arm.
- A tap on a level in the ring, or on its arm, switches to that level; `rotiferashift.direct_select: false` turns it off, like the tap on a dial option.
- Styles: `--slabton-ring-color-1` to `-4` (colour groups: levels 1 to 3, 4 and 5, 6 to 8, 9 and 10), `--slabton-ring-separator-color`, `--slabton-ring-opacity`, `--slabton-ring-text-color`, `--slabton-ring-font-size` (upper limit of the text size on the ring), `--slabton-level-active-color`, `--slabton-level-active-text-color`, `--slabton-petal-color`, `--slabton-petal-text-color`, `--slabton-petal-width`, `--slabton-petal-length`. Docs: *Styling*.
- Visual editor: `level_values` (show / hide) replaces the `level_dots` field.

### Changed

- **Behavior change:** the cross arms no longer retract. At the first and the last level the arm stays, dimmed, and runs no action.
- The active cross arm shows the active level, filled; before, a cross arm showed the neighbour level.
- **Behavior change** (rotaryshift and rotiferashift): text on the dial is never upside down; an option that would read from right to left is turned round in place.
- Cross arms are as long as `level_arm_length` (default `back_arm_length`), at least to the edge of the ring, with a round outer end; the end towards the ring is flat.
- The ring keeps a minimal distance to the handle and to the cross arms. The card takes the size the ring and the leaves need.

### Fixed

- Texts on the dial and its arms no longer lose the descenders of letters such as g.

### Removed

- `levels[].color`, `level_dots` and `level_dots_side`: ignored with a warning. Colours now come from `styles:` (`--slabton-ring-color-*`), the level markers from the ring itself, and `level_values` shows the values of the other levels.

## [1.9.0] - 2026-12-26

A tap on the mark of a dial selects that option. **Behavior change** for dial cards with `handle_size` 80 or more: a tap on the outer ring selects, it no longer steps to the next option.

### Added

- Rotaryshift and rotiferashift: a tap on the mark of an option selects it directly (from `handle_size: 80`). `direct_select: false` in the `rotaryshift:` / `rotiferashift:` block turns it off. The mouse cursor is a pointer over a mark that a tap would select. Docs: *Mode rotary*.

### Changed

- **Behavior change** for existing dial cards with `handle_size` 80 or more (the default is 140): a tap on the outer ring of the handle selects the option there, before it stepped on to the next one. The middle and the sector of the active option still step (tap next, double tap previous). With four or more options a `handle_size` of at least 120 is easier to hit on a phone.
- Visual editor: the form of rotaryshift shows entity, mode, orientation, handle size and thickness; the form of traverseshift shows entity, mode, handle size, thickness and handle shape. `name`, `icon`, the arm lengths and `bar_length` are set in YAML; values already there are kept.

## [1.8.1] - 2026-12-22

License change: from MPL 2.0 to AGPL-3.0-only. No change in behavior.

### Changed

- License: slABton is under the GNU Affero General Public License v3.0 only (`AGPL-3.0-only`, before MPL 2.0). Versions up to 1.8.0 stay available under MPL 2.0.
- Name and logo: the name *slABton* and the AB logo are not for your own products or forks; rename forks. Naming the project to show where the code comes from stays allowed.
- Source files carry an SPDX identifier and a copyright line.

## [1.8.0] - 2026-12-20

Rotiferashift with six levels, log per side on the double bar.

### Added

- Rotiferashift: up to six levels (`levels`, 2 to 6; before 5). The marks of the levels sit on a half circle round the handle: up to three per quarter, with a faint band (square ends along the arms, softly rounded corners) behind each quarter. Levels 1 to 3 take the quarter that comes first in reading order, the rest the other. Docs: *Mode rotifera*.
- Rotiferashift: `level_dots: icons` shows the icon of each level instead of a dot; the active one is full and larger, the others dimmed. Docs: *Mode rotifera*.
- Rotiferashift: `levels[].color` (a CSS color, e.g. `#e91e63`) tints the active mark and the band of its quarter. Docs: *Mode rotifera*.
- `double:` sides take their own `scale` (`double.start.scale`, `double.end.scale`: `linear` or `log`), so one side can be logarithmic and the other linear. Docs: *Double bar*, *Log scale*.
- Demo and gallery: new presets for the six-level rotiferashift with level icons and for the double bar with a log side; the rotiferashift picture is redrawn (half circle and band). Light and dark.
- New promo video: the six-level rotiferashift with icons and colors, and the double bar with a log side; the other scenes as in 1.7.0.

### Changed

- Rotary and rotifera: while the handle slides across the bar, the fill of the long arm reaches the corner of the crossing; no bare gap is left beside the handle.
- Rotiferashift: the marks of the levels and their band slide with the handle across the bar.
- Rotiferashift: the icons of the cross arms and the arrow of the short arm sit at the outer end of the arm; the cross arms take no tint on hover or click.
- Rotiferashift: the size of the marks and of the band follows the thickness of the bar; the ring comes nearer to a small handle.
- Rotiferashift: `level_arm_length` is at least 16 px; a shorter value warns and is raised to 16.
- Rotiferashift: two marks in a quarter spread over the whole quarter (start and end), with equal gaps; the marks keep clear of the knob.
- Rotary and rotifera: the text of the long arm uses the free room of the arm and ends half a thickness from its end; it is cut only when the room is too short, and is fitted again when the card changes size.
- Rotiferashift: the visual editor shows mode, orientation, handle size, thickness and level dots; `level_arm_length`, `start_level` and `level_dots_side` are set in YAML.
- `bar.scale: log` on `double:`: a moved `double.zero` no longer falls back to linear; each side keeps its own scale. A side whose `min` is not above 0 is linear with a warning, the other side keeps its scale (before: the whole card was linear).

## [1.7.0] - 2026-12-18

The shift modes: Rotaryshift (a dial), Rotiferashift (a dial with levels) and Traverseshift (a cross), and a logarithmic bar.

### Added

- Mode `traverse` (Traverseshift): a cross of four arms (`up`, `right`, `down`, `left`) with the handle in the middle. Slide the handle towards an arm or tap the arm: its action runs and the handle falls back to the middle. Each direction has its own `tap_action`, optional `hold_action` (once; without one a hold repeats the tap action), `icon`, `text` and accessible `name`; the arrow keys run a direction, Enter and Space the focused arm. No entity needed; with an entity an unavailable state locks the cross. Options `arm_length`, `thickness`, `handle_size`, `handle_shape`, `handle_text`, `traverseshift.arms` and `traverseshift.knob`. Docs: *Mode traverse*.
- Quick start tile **Traverseshift** in the visual editor (writes `mode: traverse`; the directions are set in YAML).
- Mode `rotary` (Rotaryshift): a dial with two arms and a big handle that steps through the options of a `select` or `input_select` (up to 8). A slide or tap on an arm, or a tap on the handle (double tap: previous option), picks the next or previous option; wrap-around, arrow keys and changes of the entity are followed. Options `orientation`, `handle_size`, `thickness`, `arm_length`, `back_arm_length` and the `rotaryshift:` block (`direction`, `wrap`, `show`, `sign`, `labels`, `icons`, `dial_font_size`, `arm_font_size`, `sign_color`). Docs: *Mode rotary*.
- Quick start tile **Rotaryshift** in the visual editor (asks for a `select` or `input_select`, writes `mode: rotary`; the `rotaryshift:` block is set in YAML).
- `bar_length` (rotary, horizontal): `auto` (default) keeps the bar as long as handle and arms make it, `full` stretches it to the width of the card; the long arm takes the surplus, handle and short arm keep their place. On a vertical bar `full` warns and stays `auto`. Also a field in the visual editor.
- `styles: bar-border` and `styles: handle-border` (rotary and traverse): an edge for the bar and for the handle, written as a CSS border (`2px solid red`). The edge lies over the arms in its own layer, so the faded bar does not dim it.
- `handle_effect` (rotary and traverse): `flat` (default) or `raised`, a half-round handle with a light spot, a shade and a soft shadow in tones of the handle color; it lies flatter while it is pressed.
- Mode `rotifera` (Rotiferashift): a rotaryshift with a cross. Along the bar it is the dial of the rotaryshift; two more arms across the bar switch between **levels**. Every level (`levels`, 2 to 5) has its own `select` or `input_select` with its own options, and its own `name`, `icon`, `show`, `labels`, `icons` and `hold_action` (on the long arm). A tap, a slide or an arrow key across the bar goes to the next level (up on a horizontal bar, right on a vertical one) or back to the previous one (down, left), like the long and the short arm along the bar; at the first and the last level the arm on that side is gone (it fades out and slides a little towards the handle; not with `prefers-reduced-motion`). The cross arms show the icon of the level behind them (`levels[].icon`, a stock icon without one) on a groove like the one along the bar; an arc of dots around the knob shows which level is on (`level_dots: show | hide`, `level_dots_side: start | end`; shown by default, on the top or left side). The level lives in the browser only: after a reload the card starts at `start_level` (index from 0, default the first). The dial options all levels share (`direction`, `wrap`, `sign`, `dial_font_size`, `arm_font_size`, `sign_color`) go in the `rotiferashift:` block; sizes as on the rotaryshift plus `level_arm_length` (length of a cross arm; default and `back_arm_length` default: 40 px, so the short arm and the cross arms are equally long). No `entity` on the card: every level has its own. Visual editor: sizes, `level_arm_length` and `start_level`; the levels are YAML. Demo preset *Rotiferashift*.
- `bar.scale: log` (value mode): a logarithmic bar for ranges over several decades (for example EV charging power from 1 kW to 150 kW). Every power of ten gets the same length; the scale ticks stand at the powers of ten. Needs a `min` above 0 in the config, otherwise linear. Works on fill, handle, arrow keys, target marker, gradient and segments, and on both sides of `double:` with the same conditions. Default `linear`; not with `stickshift`, `bar.origin` other than the start, traverse, rotary or rotifera (warning). Docs: *Log scale*.

- Demo and gallery: presets *Rotaryshift*, *Rotaryshift, full width with edge and raised handle*, *Rotiferashift*, *Traverseshift* and *Log scale*, with light and dark pictures; the shift modes come first in the demo list and in the README.
- New promo video (about 54 s): Rotaryshift, Rotiferashift, Stickshift, Traverseshift, then value, double, thresholds, segments and the log scale.

### Changed

- Rotary and rotifera: while the handle slides away from the long arm (a slide, a press on the short arm, a step across the bar to another level), the fill of the long arm follows it and reaches under the handle; no gap of bare track is left beside the handle.

## [1.6.0] - 2026-12-13

### Added

- Quick start tiles in the visual editor: `Gradient` and `Thresholds` (a `sensor.*`, range 0 to 100, set `min` / `max` in YAML for another range) and `Power` (a `sensor.*` with `device_class: power`, energy preset 0 to 5000 W, slim bar with the value at its end). Docs: *Quick start in the visual editor*.
- Demo and gallery: new presets *Gradient* (temperature, battery with segments, with a handle), *Size from a theme variable* (`var()`), *Text outside with a large font* (at 0 % and 100 %) and *Threshold colors with text color*; seven new gallery pictures in the README and in *Appearance*.
- `bar.gradient`: the fill of a bar runs through your own color points, a list of `{ value, color }` (at least two, up to 20, sorted by value). The color hangs on the value, not on the fill: the gradient lies over the whole scale from `min` to `max`, so a bar filled to 30 % shows the first 30 % of it. Independent of `thresholds` (hard steps). Works on a horizontal and a vertical bar (also `direction: rtl`), on `bar.segments` (one color per segment, taken at its middle) and per side on `double:` (`double.start.gradient`, `double.end.gradient`, over the half of the side from the zero point outwards). Ignored with a warning with `stickshift`, in other modes without `bar.entity`, and as `bar.gradient` on a `double:` card. With a gradient `bar_state_color` and `bar_track_from_fill` are dropped with a warning, `bar.segments.on_color` and `double.<side>.color` are not used, and `thresholds` color only the handle and the text. YAML only. The points use `min` / `max` of the card; without them the range of the bar entity (e.g. an `input_number`). Docs: *Gradient*.
- `thickness` and `handle_size` take a theme variable: `var(--name)` or `var(--name, 40px)`. The px of the fallback is the number the checks use, the variable goes to the CSS. Docs: *Configuration*.

### Changed

- A gradient point whose color CSS rejects (such as `red 50%`) is dropped with a warning; a gradient left with fewer than two points is dropped too. A threshold with such a color keeps its entry, with a warning, and paints nothing.
- `bar_track_from_fill` on a `double:` card warns when a side has a `gradient`: the track follows that side's `color`.
- Visual editor: `thickness` is a text field while it holds a `var(--name)`; the bar-thickness checks step aside then.

### Fixed

- Handle text outside a horizontal bar (`value_text.position: outside`) is no longer cut off at 0 % and 100 % with a large font: it stays inside the bar ends and slides with the handle.
- Safari before 16: the stage no longer widens the page when the overflow clip is missing; it is cut with `overflow: hidden` instead (not around handle text beside the bar).

## [1.5.1] - 2026-12-12

### Added

- `styles: --slabton-header-gap` (default 8px): distance between the header (`name`/`icon`) and the card content. Only that distance changes. Docs: *Appearance*.

## [1.5.0] - 2026-12-11

### Added

- `value_text:` block: one model for the value text of a single bar (`template`, `position`, `align`, `valign`, `side`, `gap`, `tap_action`, `double_tap_action`, `hold_action`) and of each side of `double:` (`double.value_text:` for both sides; `double.start.value_text:` and `double.end.value_text:` with `align`, `gap`, `template`). Font of the value text: `text.value`; of the sides: `text.start` and `text.end`. Docs: *Value text*.
- `double:` text beside the bar is clickable (`value_text.position: outside`): tap, double tap and hold on a side's value text run that side's actions, as on the bar. Touch area around the text, 44 px high; the bar and the handle keep priority.
- `value_text.gap` (px, 0 to 40, default 3; also `styles: --slabton-handle-text-gap`): distance between the bar and a value text outside it, on a single bar. The card height follows it. Ignored with `double:` (use `double.value_text.gap`). A value that is not a number warns in the console; the same holds for `double.value_text.gap` and `double.<side>.value_text.gap`.
- `double:` two entities as two bars on one bar, meeting at a movable zero point (`double.zero`, 1 to 99 %). Value mode, display only. Per side `entity`, `attribute`, `name`, `min`, `max`, `unit`, `decimals`, `color`, `thresholds` (with `text_color`), `text` and tap, hold and double tap actions. Value text of each side in the bar or beside it (`value_text.position`, `value_text.side`), text placement like a single bar (`value_text.align`, `value_text.valign`), `bar_text` at the zero point, horizontal and vertical, outer ends rounded with `bar_fill_rounded`, `bar_track_from_fill` supported. See [Double bar](docs/appearance.md#double-bar).
- `thresholds`: the bar takes a color by its value range. A list of `{ from, color }` hard steps; each holds from its `from` up to the next one. Value mode or a separate `bar.entity`; ignored with a warning in other modes and with `stickshift`. Docs: *Threshold colors*.
- `value_text.side` (`auto`, `start`, `end`): the side of the bar a value text outside stands on, above / left (`start`) or below / right (`end`). `auto` keeps the automatic choice. Docs: *Text placement*.
- `bar_fill_rounded: true`: the fill's value end is rounded like the bar's corners, horizontal and vertical, with border and radius. Default `false`. Not with `bar.origin`, `bar.segments` or `stickshift`. With `double` it rounds the outer ends of both bars. Docs: *Rounded fill*.
- `bar_track_from_fill: true`: the track takes a fixed share of the active color, opaque on the card background. Works without `thresholds`. Ignored with a warning together with `bar_color`, `styles: bar-color` or `bar_state_color`. Docs: *Track from the fill color*.
- `styles: handle-text-size: 24px`: size of the handle text, replaces the button size and lifts the 45 % cap of the handle width. A bare number counts as px. On a handle without shape the text is anchored to the bar ends and grows inward; it keeps 12 px from the bar ends. Docs: *Styling*, *Handle without shape*.
- `thresholds[].text_color`: colors the text outside the bar (handle text outside) and `bar_text` by the value of the bar. An entry may carry `color`, `text_color` or both; a field the entry leaves out is carried forward from the entry below. Without `text_color` nothing changes; `--slabton-handle-label-color` and `--slabton-bar-text-color` win. `text_color` replaces the automatic contrast color of `bar_text`. Not for the handle text inside the bar, also not on a handle without shape
- `scale.labels` takes a mode: `off`, `ends` (minimum and maximum, as `true` before), `zero` (a label `0` at the value 0), `ends_zero` and `all` (a label at every tick, thinned by the card to the room the bar has, the ends and the zero label stay; it measures again when the card is resized). `zero` and `ends_zero` need `min < 0 < max`, otherwise the zero label is left out with a warning. Docs: *Scale*, *Label modes*.
- Extra tick at 0 when a zero label is shown and 0 does not lie on a tick of the scale, inside or outside the bar, also with a range from `bar.entity`.
- `text.start` and `text.end`: `font_size`, `color`, `font_weight` and `opacity` for the value text of each side of `double:`, so the two sides can have different sizes. CSS variables `--slabton-double-start-*` and `--slabton-double-end-*`. Docs: *Text appearance*.
- `text.value` takes `font_weight` and `opacity` for the value text beside the bar (`--slabton-handle-label-weight`, `--slabton-handle-label-opacity`). `opacity`: a number from 0 to 1 or `var(--name)`.
- `double.value_text.gap` (px, 0 to 40, default 3; also `--slabton-double-text-gap`): the distance between the bar and a text beside it.
- `double.start.value_text.gap` and `double.end.value_text.gap` (px, 0 to 40): the same distance per side. A side without its own value takes `double.value_text.gap`; `styles:` (`--slabton-double-start-text-gap`, `--slabton-double-end-text-gap`) wins. The card height follows the larger of the two sides. Docs: *Text of the sides*.
- `double.value_text.baseline` (`baseline` default, `center`): both texts beside a horizontal bar on one baseline or centered on one line.
- `double.start.value_text.align` and `double.end.value_text.align`: the place of the text along the bar per side; it replaces `double.value_text.align` for that side.
- `double:` needs no `entity` of the card: without one it is a value card. Docs: *Double bar*.
- `double:` label beside the bar: a side can show a second text beside the bar while its value text stays in the bar (or the other way round). Per side `label_text:` with `template` (default `{name}`, placeholders `{name}`, `{value}`), `side`, `align` and `gap`; a `label_text:` map on the `double:` block enables it on both sides. `value_text.position` defaults to `inside` on a card with a label. Font: `text.label_start` and `text.label_end`. Taps on a label run the actions of its side. YAML only. Docs: *Label beside the bar*.

### Changed

- Safari before 16: the touch target of a text beside a `double:` bar stays inside the text along the bar (no `overflow: clip` to hold it at the zero point).
- Handle text outside with `handle_shape: none`: a centered `bar_text` now stands in the middle of the bar. Before, the bar text still dodged a handle that was not there.
- `thresholds`: an entry with a `color` that is set but unsafe is dropped as a whole (with a console warning), it no longer carries a color forward.
- `thresholds` is no longer a reserved name: before it was accepted and ignored with a warning. An entry without `from` after the first one now warns in the console.
- `scale.labels` default is `off` (`false` and a blank value count as `off`, `true` as `ends`: existing cards keep their look).
- A negative zero in a scale label is written `0`, not `-0`.
- A `double:` card has no handle: `handle_size` no longer adds room around the bar and the card is lower than before (about 36 px with the default handle size).
- A `text:` map inside a `double` side is no longer the text template (use `value_text.template` there); it is ignored with a warning.
- Value text keys unified into `value_text:` (single bar and `double:`) and `text.value`, `text.start`, `text.end`. The 1.4.x keys (`bar_text_align`, `handle_text_*`, `text.bar`, `text.button`, `text.handle_label`) still work and give a console hint; `value` keeps one value per option, so a set `button` or `bar` value can be dropped when `value` or `handle_label` also sets it.
- Visual editor shows the core options only: `entity`, `mode` (in Advanced), `name`, `icon`, `thickness`, `fill_color`, `min` / `max` / `unit` in the value mode, and one switch for the scale. Everything else stays in YAML; saving in the editor keeps the YAML options it does not show. A note under the form links to the configuration docs. Docs: *Visual editor*.

### Removed

- Visual editor fields and switches (the config keys stay valid, set them in YAML): `header_*`, `step`, `decimals`, `preset`, `drag`, `hold_reverse`, `allow_unavailable_actions`, `swipe_threshold`, `arm_service`, `style` and stickshift, `bar`, `target`, `text`, actions, `counter` / `timer` / `clock` blocks, layout except `thickness`, colors except `fill_color`, scale details.

## [1.4.0] - 2026-12-06

### Added

- `length: "80%"` (horizontal bar) sets the bar to that share of the card width; a number stays px. Only 1 to 100 %; a vertical bar warns and uses the automatic length. Scale labels at the bar ends keep their room: without `length` the bar is shortened by it, with a fixed `length` the card grows. Docs: *General options*.
- `card_frame: false` draws the card without border, shadow and background (clean look); the padding stays. Default `true`: nothing changes. Without a frame the card is 2 px lower, the grid sizing follows. Visual editor switch in the layout section. Docs: *Card frame*.
- Quick start in the visual editor: a card that is not set up yet (only `type`, `entity`, `name`) offers tiles with a live preview for Clock, Timer, Lock and Thermometer, plus "None". A tile asks at most one question (the entity, filtered by domain) and expands into a normal config; `grid_options`, `layout_options`, `view_layout` and `visibility` are kept. The existing `preset:` option is unchanged. Docs: *Quick start in the visual editor*.
- Quick start, more tiles: Thermostat (`climate.*`, `bar.attribute: current_temperature`), Shutter (`cover.*`, vertical segmented bar) and Battery (`sensor.*` with `device_class: battery`, `preset: soc`). The picker buttons "Back" and "Apply" got the Material 3 state layer (8 % hover, 10 % focus and press).
- `bar.segments` cuts the bar into equal segments across the bar (`count` 2 to 50, `gap` in px, `on_color`, `off_color`; short form `segments: 10`). Whole segments are active (rounded to the nearest segment), the rest inactive; value, handle, gestures, scale and texts stay as they are. A base for later level-meter looks. Without `bar.segments` nothing changes; not combinable with `stickshift`. A horizontal cover with segments runs reversed unless `direction` is set (grey from the left). Docs: *Segmented bar*.
- `header_icon_position: none` hides the header icon (the name stays); the new `header_align` (`start`, `center`, `end`, default `start`) aligns icon and name in the header line. Without the options nothing changes. Visual editor field, docs.

- `bar.origin` (`min`, `center` or a number) starts the fill of the bar at an origin instead of the bar start: the fill runs from the origin to the value, also with `bar.segments` and in vertical, `rtl` and cover layouts. Text in the bar keeps its contrast. Useful for a balance, power draw against feed-in or a temperature around 0 °C. Without the option nothing changes; only the `value` mode and `bar.entity` have an origin (ignored with a warning in other modes and with `stickshift`). A bar without a readable value is empty. Visual editor field, docs: *Fill from an origin*.
- Quick start, new tile Balance (`input_number.*` and `number.*`): `mode: value` with `bar.origin: center`, the range comes from the entity.
- The bar can set an attribute of the card's own entity: `mode: value` with `bar.attribute: brightness` on a `light.*` (service `light.turn_on` with `brightness_pct`) or `bar.attribute: volume_level` on a `media_player.*` (`media_player.volume_set`). The bar shows the attribute in whole percent (0 to 100, step 1, unit `%`); drag the handle or use the arrow keys to set it. Off = empty bar; dragging a light switches it on, a player that is off cannot be dragged. Tap toggles the entity (`light.toggle`, `media_player.toggle`; a player without turn-on / turn-off uses `media_player.media_play_pause`, or opens more-info when it has neither), hold opens more-info. The optimistic value waits up to 10 s for the answer and stays while the entity first reports the old or an intermediate value (Zigbee lights, transitions). Only with an explicit `mode: value`: light and player cards in the state mode, other attributes and a separate `bar.entity` are unchanged. A light without a dimming color mode and a player without the volume feature, or one that reports no volume yet, show "–" read-only; the tap still works. Docs: *Setting an attribute*. Quick start tiles Volume (`media_player.*`) and Light (`light.*`) use it; the entity picker only filters by domain.

- A media player that can be turned on but not off (`TURN_ON` without `TURN_OFF`) and is off: a tap now calls `media_player.turn_on` instead of opening more-info.
- Quick start tile **Player** (`media_player.*`): a stickshift with media keys. Previous track and next track are action points (they call `media_previous_track` / `media_next_track`, never stay active, do not move the handle); stop, pause and play follow the player state (`playing` = play, `paused` = pause, `idle` / `standby` / `off` / `on` = stop). Keys the player does not support are not drawn. Docs: *Media keys*.

- `target:` (mode `value`) shows a second, read-only value as a mark on the bar: a crosshair with a small ring, inside the bar at its edge or outside beside it (`placement`), on the side set by `position`. The value comes from `target.entity` (or one of its attributes) on the range of the bar; a value outside sits on the edge, a missing or non-numeric value hides the mark. Size and color follow the scale unless `target.size` / `target.color` are set; works without `scale:` too. Visual editor section "Target marker", docs: *Target marker*.
- `handle_shape: none` leaves only the handle's text or icon at its position: no surface, ring or shadow, no drag and no arrow keys, no tab stop; screen readers get the card name and value. The bar itself takes the taps: tap, double tap and hold run the card's actions (default: more-info), with a pointer cursor; pointer and touch only, keyboard users do not reach them. Switches in the bar keep their own taps. Not combinable with a stickshift or `handle_position: switch` (warning, the shape falls back to `round`). Docs: *Handle without shape*.
- Text placement: `bar_text_align` and `bar_text_valign` (`start`, `center`, `end`; default `center`) put the bar text left, middle or right and top, middle or bottom, in horizontal and vertical bars; the text color follows the place. `bar_text_halign` is an alias of `bar_text_align`. Visual editor fields under `bar_text`. Docs: *Text placement*.
- Handle text outside the bar: `handle_text_position` (`inside` default, `outside` follows the handle, `outside-fixed` stays at a fixed place set by `handle_text_align`, `start`, `center`, `end`, default `end`). Needs `handle_content` `text` or `position` and no analog clock, else ignored with a warning. The text color and size come from the new `text.handle_label` (`font_size` 8 to 48, `color`), else the bar text size and the card text color. Docs: *Text placement*, *Text appearance*.
- Battery charge flow: `bar.charging_entity` names an entity whose state runs a light band over the fill while the battery charges (`on` / `charging`: forward) or discharges (`discharging`: backward); every other state is calm. Only with `mode: value` or `bar.entity`, not with `stickshift`. Quick start tile Battery asks for it as an optional second question. Visual editor field in section Bar, docs: *Charge flow*.

- `target.placement: center` puts the target mark in the middle of the bar as a crosshair with a ring: the line across the bar reaches both edges (horizontal bar: above and below; vertical: left and right), the second line runs along the bar. `target.position` is ignored there. Docs: *Target marker*.
- Actions on the handle text: `handle_text_tap_action`, `handle_text_double_tap_action` and `handle_text_hold_action` run actions when the handle text stands outside the bar (`handle_text_position: outside` or `outside-fixed`). The text gets an invisible touch area of at least 44 x 44 px without layout shift; for keyboard and screen readers it is a button named after the text. Without these keys nothing changes. YAML only. Docs: *Actions on the handle text*.

### Fixed

- The visual editor's drag switch for a light or player bar also shows when `bar.entity` names the card's own entity (the config already allowed setting then).
- The editor hint color uses the theme's `--error-color` without a hard-coded fallback.
- `preset:` on a settable attribute (light brightness, player volume) no longer bypasses the 0 to 100 range; it is ignored with a console warning.
- `src/version.js` and `package-lock.json` said 1.3.5 while `package.json` said 1.4.0; the CI step `check-version` failed. All three say 1.4.0 now.

### Changed

- **Visible change for all cards:** the unit of a value (`%`, `°C`) next to the number is now 2/3 of the text size with an opacity of 0.7: in the handle text, in `bar_text` with `{value}` and in counters. A unit written as plain text in a `bar_text` template does not change. Set `unit-size` and `unit-opacity` in `styles:` to get the old look. Docs: *Unit next to the value*.
- A card with `mode: value` and `bar.attribute: brightness` (on a `light.*`) or `bar.attribute: volume_level` (on a `media_player.*`) used to be read-only and showed the raw value (0 to 255, 0 to 1). It is now a percent bar that can be set, and `min`, `max`, `step`, `unit` and `decimals` count in percent: an old `max: 1` or `max: 255` no longer fits, remove it (or set `drag: false` to keep the bar read-only).
- Setting an attribute (light brightness, player volume): a value that is next to the one you set and lies at or beyond it, seen from the old value, counts as reached once the entity has moved (tolerance 1 point for a light, 5 for a player, whose steps of 0.05 report e.g. 55 for 53), so the bar no longer holds your value for 10 s and then jumps. A value that stops short of the target keeps the bar pending until the 10 s timeout; the handle stays on the target. An update that leaves the entity at its old value still keeps the value (arrow key steps of 1 %).
- Setting an attribute: dragging a light to 0 % now calls `light.turn_off` instead of `light.turn_on` with `brightness_pct: 0`, which integrations treat differently. A player is never turned off by the volume bar.
- Setting an attribute: an explicit `min` or `max` outside 0 to 100 is limited to 0 or 100 with a console warning (before, `max: 500` sent `brightness_pct: 500` and Home Assistant rejected it). If `max` is then not greater than `min`, the card shows the configuration error.
- The Shutter quick start tile writes its slat colors as `var(--slabton-shutter-open-color, #2196f3)` and `var(--slabton-shutter-closed-color, #757575)`. Without the variables nothing changes; a theme can now set them without touching the card YAML.
- A horizontal cover with `bar.segments` runs reversed only when the bar shows the cover position itself (value mode, no `bar.entity`, no `bar.attribute`). With `mode: state`, `bar.entity` or `bar.attribute` it keeps the normal direction. Segments are not released yet, so no existing card changes.
- Docs: which animations work with `bar.segments` (`shimmer` has no effect, `slide` moves only the handle, `fade`, `pulse` and the timer expiry pulse work).
- The visual editor labels the `preset` field "Value profile" (German "Wertprofil") instead of "Preset" / "Vorlage", so it is not confused with the quick start templates. The YAML key `preset` is unchanged.
- A stickshift on a `media_player` without `states` shows the media keys the player supports instead of off / on. Existing cards with this config look different; set `states:` to keep off / on. A tap on the active key does nothing by default (set `tap_action` to change it). Docs: *Media keys*.
- Visual editor cleanup: the field "Value profile" (`preset`) shows only when the config already sets `preset` (flat or in `bar`); the YAML key works as before. The option `mode` moved from the main list into the collapsed section **Advanced** directly below the entity. For a light or player bar (settable attribute) the `min` / `max` boxes are limited to 0 to 100.
- Quick start: the tiles Thermometer and Battery write `min`, `max`, `unit`, `decimals` and `icon` out instead of `preset:` (same look). The values are explicit: when you change the entity to an `input_number` / `number` or set `bar.attribute` afterwards, adjust or delete `min` and `max`. The picker shows the question as the label of the entity field (no second "Entity" line, no hint line); the tile Balance is named "Balance / positive-negative" (German "Balance / Positiv-Negativ"). Docs: *Quick start in the visual editor*, *Mode `state`* (hint on setting an attribute).
- Internal: `flowBand` of the charge flow takes default arguments instead of an `undefined` placeholder; the picker button color has no hard-coded fallback. No change in look.
- **Visible change for existing cards:** hold opens more-info where the card had no hold action of its own: state (without `hold_reverse`) and counter. Timer: more-info on double tap, hold still cancels the timer. A `hold_action` / `double_tap_action` of your own wins; `none` switches it off. Lock unchanged.
- Timer tap waits 300 ms, so a double tap can be told apart from a single tap; start or pause runs after that delay.
- **Visible change for all cards:** the bar is empty at its minimum and full at its maximum, in every mode, with `bar.segments` and `bar.origin`. The handle stays inside the bar: at the minimum on the start edge, at the maximum on the end edge. Before, the fill ended at the handle centre, so a piece of bar stayed filled or empty beside the handle at the ends. The scale, the target marker and the fill edge run over the whole bar; the handle centre stays inset by half a handle. Scale ticks and labels move with it.
- **Visible change for cards with a centered `bar_text`:** the text no longer stands under the handle. It moves to the longer free part of the bar, on the side away from the handle; a text longer than that part is cut with an ellipsis. `bar_text_align` / `bar_text_valign` `start` and `end` are unchanged (the handle may still cover them there). A card without a visible handle (`handle_shape: none` with `handle_content: none`) does not move the text. Docs: *Text placement*.

- Arrow keys on switches (`switches:`) scroll the page again; before, the card blocked them without doing anything. Enter and Space are unchanged.

- Docs: the README gallery (EN and DE) shows eight more cards: battery bar (no handle, charge flow, target mark), power bar without card frame, cover with segments, charge mode as stickshift with scale, balance, volume, light brightness and media keys. The demo page has them as presets; `scripts/docs-screenshots.py --gallery` renders only these images.
- Docs: all docs screenshots are rendered again (unit next to the value in the new look); the promo video is new, 45 s, and shows the 1.4.0 features (balance, charge flow, target mark, segments, volume and light, media keys). The demo mock now answers `light.turn_on`, `media_player.volume_set` and the media keys.
- Tooling: ESLint ignores `.venv/`.

### Removed

- `handle_overhang` (never released): the option is gone and an old key in YAML is ignored without a warning. A handle larger than the bar still sticks out at its ends.

## [1.3.0] - 2026-11-24

> **Existing cards look different.** Bar and handle now use a Material 3 look in every mode, with no change to your
> config. To get the old look back: `handle_color` (e.g. `white`) with `button_color` for the white handle, `bar_color`
> for the old track, `--slabton-fill-opacity: 0.85` in `styles:` for the old fill strength, and `point_opacity: 0.35`
> for the old stickshift points. Details under *Changed*.

### Added

- `text.header.font_weight` (number 1 to 1000, keyword or `var(--...)`) sets `--slabton-header-weight`; the header also reads `--slabton-header-opacity` (default 1) and `--slabton-header-icon-size` (default 20px) as CSS variables (settable in `styles:`). Defaults are the old values, so nothing changes without them. Editor field and docs.
- `timer.start_action` and `timer.end_action` (timer mode, `timer.*` entity): the card runs an action when it starts
  the timer (before `timer.start`, on a tap or a swipe; resuming from pause and a start from outside do not count) and
  when the timer ends (runs out, also with `pulse: false`, or the card cancels it with a hold). The end action runs
  in the browser, only while a dashboard with the card is open: see the docs for the `timer.finished` automation as a
  safeguard. Both must be a `perform-action` (anything else is ignored with a warning). Ignored with a warning for `input_datetime` / `input_date` targets. Visual editor fields and demo example
  "Timer, start and end action".
- Timer swipe (switch layout): with both a start and an end action configured, a timer that is off shows the handle at
  the start of an empty bar. Dragging it past the middle starts the timer; while it runs or is paused, dragging into the
  full end starts it again, dragging back into the start end stops it (`drag: false` turns it off). Without the new
  options nothing changes.

### Changed

- Stickshift, Material 3 look: inactive points are a tonal surface (text color over the card color) with a soft
  outline instead of a see-through frame; hover is an 8 % and focus and press a 10 % state layer. `point_opacity` now
  sets the strength of that tone (default `0.55`; `1` is the strongest). Icon and text stay near full strength and
  their state `color` is pulled 40 % toward the text color, so dark colors (`blue`, `green`) no longer vanish. The gate
  line is drawn at 50 % of the text color (was 25 %). Cards without own values look different: `point_opacity: 0.35`
  restores the old tone, `gate.color` the old gate. The active handle is inverted: it is filled
  with `active_color`, else the state color (primary color without one), and its icon and text turn white or a dark tint
  of the fill's hue by its lightness (switch at about Material 3's tone 60; browsers without relative colors use the
  theme's text color on primary). Only `button_color` overrides that pick, `text_color` no longer reaches the handle (see below for `handle_color`);
  an unavailable entity keeps the handle on the card color so the warning icon stays readable. `active_color`
  therefore colors the handle, no longer the icon; with `handle_color` set, the handle keeps that color and the icon
  keeps the state color. The stickshift ring is gone. All handles use the Material 3 level 1 shadow.
- Material 3 look for bar and handle in every mode. The track is a tonal surface (text color at 12 % over the card color) instead of the
  theme's secondary background; the fill is drawn at full strength (was 85 % opacity: `--slabton-fill-opacity: 0.85` in
  `styles:` restores it, which also keeps `bar_text` readable on a dark fill). The handle is filled with the state color
  (primary color without one) and its icon and text turn white or a dark tint of the fill's hue by its lightness, as on
  the stickshift; outside a stickshift a 2 px ring in the card color keeps it apart from the fill of the same color.
  Handles and switches get hover (8 %) and focus and press (10 %) state layers. A long handle text (value, timer)
  shrinks to fit the handle, down to 8 px, before it is cut. The analog clock's second hand is the error color (was the
  primary color, which would vanish on the filled handle; `--slabton-second-hand-color` sets it). Cards without own
  colors look different: `handle_color` (e.g. `white`) with `button_color` restores the white handle, `bar_color` the old
  track. Browsers without relative colors (before Chrome 119, Safari 16.4, Firefox 128) use the theme's text color on primary for the handle icon (set `button_color` there);
  without `color-mix` (before Chrome 111, Safari 16.2, Firefox 113) the track keeps the theme's secondary background.
- With `handle_color` set, `text_color` colors the handle's text and the clock dial (not the icon, which keeps the
  state color). Without `handle_color` it still does not reach the filled handle.
- `bar_text` and the timer `info` take the on-color of the fill (white or a dark tint by its lightness) where they lie
  on it, and stay in the theme's text color on the track; with `bar_state_color` the whole bar is the fill. Set
  `text_color`, `bar_text_color` or `info_color` to override. A vertical `info` stands outside the bar and keeps the
  theme's text color.
- Hover overlays show only on devices that can hover (`@media (hover: hover)`), so a tap on a phone no longer leaves
  the handle shaded.
- Switches follow `handle_shape`: `round`, `oval` or `square`. An oval switch is at most as long as the handle, so the
  handle covers it at the end. No new option.
- Stickshift: the gate runs under the points and follows their outline (round and oval points), or stops straight at
  the edge (square points). The track of an `oval` row is set in by the oval's excess, so the end points are no longer cut off at the card edge.

### Fixed

- Timer swipe (switch layout): after releasing the handle it no longer jumps back to its old position before Home
  Assistant answers. It stays at the full end (start, restart, resume) or at the start (stop) until the entity changes,
  at most a few seconds if the answer does not come. Text, icon and state stay those of the entity.

## [1.2.0] - 2026-11-22

### Added

- `switches.<slot>.states`: a switch shows the state of its own entity. Per state `value`, `icon`, `color` (applied to
  the icon, CSS color or `var(--…)`) and `label` (accessible name instead of `name`). Unknown, `unavailable` and
  `unknown` states keep the default `icon` without color.
- `handle_zones` (`start`, `mid`, `end`): the handle position is split into thirds (the logical position, with
  `direction: rtl` `start` is visually on the right). Each zone can have its own `tap_action`, `double_tap_action`
  and `hold_action` (otherwise the card action or the mode default applies, a zone action runs on the zone
  `entity`) and an `entity` with `icon` / `states` for the handle icon (needs `handle_content: icon`). YAML only,
  no visual editor fields yet. Demo example "Cover with auto mode".
- `stickshift:` (state mode): the bar is replaced by a fixed gate with one directly clickable point per state (`O---O---O---O`; the bar, its fill and border are not drawn, the gate line runs only between the points),
  evenly spread, the handle rests on the active point. A tap on a point jumps straight to its state (also 0 to 3);
  dragging the handle snaps to a point as before. Every state in `states` can have its own `tap_action`,
  `double_tap_action` and `hold_action` (with an optional own `entity`): the `tap_action` runs after the state change that
  lands on the point, a tap on the active point runs only its action, double tap and hold only run on the active point
  (a long press on an inactive point is a tap) without changing the state. A state can also have its own `entity` with `states` (`icon`, `color`, `text`): the point
  and, while it is active, the handle show the state of that entity, like a handle zone. Options `shape` (`round`, `oval`, `square`), `point_size`, `point_opacity`, `active_color`,
  `gate` (thin line, fixed style); variables `--slabton-sx-*`. The points are real
  buttons (`aria-current` on the active one). The visual editor offers **Display style: standard / stickshift**
  and the options; the actions per state stay YAML-only. Without `stickshift:` nothing changes. Demo example "Stickshift".

### Fixed

- A handle that sticks out of the bar (`handle_size` larger than `thickness`, or `handle_overhang`) keeps 4 px of air to the card
  edge on top of the card padding, across and along the bar; the card height counts it. Such cards are 8 px higher, so
  masonry sizes and row counts can shift by one unit.
- Vertical cards in the sections view ask for more columns when the handle (plus padding) is wider than 3 columns:
  `handle_size: 120` gets `columns: 4` and `min_columns: 4`, so the handle no longer pokes out of the card. A `grid_options`
  of yours still wins. The column width is estimated from a desktop section; on narrow sections (phone) give the card
  more columns yourself.

## [1.1.0] - 2026-11-20

### Added

- Covers: `entity: cover.living_room` is enough. The bar shows the position (`current_position`, 0 = closed, 100 = open,
  the fill is how far the cover is open, unit `%`, no decimals). Releasing the handle (or an arrow key, 1 % per press)
  calls `cover.set_cover_position`, a tap `cover.toggle` (`open_cover` / `close_cover` when only one is supported,
  more-info when neither), a hold `cover.stop_cover`. Actions follow `supported_features`; your own `tap_action` /
  `hold_action` win. While the cover travels (`opening` / `closing`) the handle follows the position live; with
  `animation: pulse` the bar frame pulses. After your own drag the handle stays on the target until the cover has
  arrived (10 s for the first report, 3 minutes of travel). A cover without `current_position` shows its state
  (`open`, `closed`, `opening`, `closing`), a tap toggles, no dragging. The visual editor shows the drag, range,
  step, unit and decimals fields for covers, the demo has two cover examples. Not part of this release: tilt, switches
  at the ends, groups.
- `bar.attribute`: the bar shows an attribute of the entity (or of `bar.entity`), for example `current_position` of
  a cover or `current_temperature` of a climate entity. Unit from `bar.unit`, else the entity. Range from
  `bar.min` / `bar.max`, else `min_temp` / `max_temp`, else `min` / `max`, else 0 to 100. The bar is read-only. A
  missing or non-numeric attribute shows the warning icon with the reason (EN, DE) and does not block the actions.
  Visual editor field "Attribute for the bar value", demo example "Value from an attribute".

### Changed

- With `bar.attribute` the scale labels in `state` mode show the number range instead of the state names.
- A cover without `mode:` now runs in the `value` mode (before: `state`). A cover config with `states`, `bar.entity`
  or `bar.attribute` and no `mode:` keeps the `state` mode and behaves as before; so does every cover with an explicit
  `mode:`.
- With `bar.attribute` in the `state` mode the handle sits on the measured value and cannot be dragged (a drag would
  have picked a state elsewhere). The scale and the fill edge follow the handle track like in every mode.
- Scale, fill edge and labels sit on the handle track in every mode (state, lock, value, counter, timer, clock). The
  tick of a value stands under the handle centre at that value, and the fill ends there. The value, counter, timer
  and clock modes no longer span the whole bar (1.0.0). The first and last label are centred on their tick, no longer
  flush with the bar ends.
- Sections view: the height comes from the content (`rows: "auto"`); width unchanged (6 columns, vertical 3). Remove
  `card_mod` heights (for example `ha-card { height: ... }`) and `grid_options: rows:` from dashboards that set them:
  a fixed height cuts off content that grows. A `grid_options:` in the card config still overrides each key. Checked
  with Home Assistant 2026.11.2; the first release that accepts `rows: "auto"` is not known.
- Card: new internal class `blocked` carries the gesture lock (touch action, cursor); `unavailable` only drives icon,
  title and opacity.

### Fixed

- Lock mode with a bar value: the swipe threshold starts from the lock position, no longer from the measured bar value.
- Visual editor: clearing the "Attribute" field no longer leaves `bar: attribute: ""` or an empty `bar:` map in the YAML.
- Scale and fill edge: the ticks at 0 and 100 were offset from the handle centre (24 px with the default handle, 9 to 10 px
  on thin bars, 36 px for an oval handle); they now sit on it. Labels at the bar ends are no longer cut off by the bar (a label that reaches more than 18 px past the bar end, for example a long name on a very small handle, is clipped).
- Sections view: no empty space under the content of a card (fixed rows are gone).
- Cards no longer make the page wider than the screen: on a phone the view could be dragged sideways with empty
  space on the right (the invisible handle carrier reached past the bar). The stage now clips along the bar axis
  only; the handle overhang, the cross axis and the glow of an expired timer (18 px margin) stay visible. A fixed
  `length` wider than the card is cut off at the card edge instead of overflowing. The bug was already in 1.0.0.

## [1.0.0] - 2026-11-17

First stable release. The configuration options of 0.x stay valid.

### Changed

- Scale in the modes value, counter, timer and clock spans the whole bar: tick 0 at the start, the last tick at the
  end, every tick on the fill edge of its value. The first and last label are flush with the bar ends. State and lock
  keep the handle track, so labels and ticks stay under the handle positions.

### Added

- Docs (EN, DE): screenshot for `bar_state_color` on the appearance page; the start page shows the slABton wordmark.
- README and docs start page: release and coverage (Codecov) badges, the static "HACS Custom" badge is gone; the AB logo in the READMEs is left-aligned. The "Open in HACS" button moved into the Installation sections (READMEs and docs).
- Promo video (about 15 s, English captions): animated GIF in the READMEs, MP4 / WebM on the docs start pages; sources in `scripts/promo/`.

### Fixed

- Scale ticks in value, counter, timer and clock sat half a handle inside the bar and missed the fill edge, except with
  `handle_overhang`.
- Docs site, live demo: a failed load of the icon file no longer ends in an unhandled promise rejection (icons stay
  empty); fast clicks on "Copy YAML" no longer reset the button label too early; the page has one `h1`; the hint text
  reaches the contrast ratio of 4.5:1 (about 6.4:1 in the light theme); the demo follows the dark / light switch of the
  docs site (`?theme=` still wins).
- Docs: the dark AB logo uses the same orange (`#d35400`) as the light logo and the wordmarks.

## [0.4.1] - 2026-11-16

### Added

- Option `bar_state_color` (default `false`): `true` colors the whole bar in the color of the current state
  (`states[].color`), not only the fill. A state without a color keeps `bar_color` or the theme default. With the option
  on, bar and fill share the color, so only the handle shows the position.
- Visual editor switch for `bar_state_color`; English and German texts.

### Changed

- Internal cleanup of the outside scale code (shared tick track margin, grouped padding rules, one helper for tick
  markup). No visible change.
- Visual editor shows `inside` in the scale placement fields while the scale is on; the value is still not stored.

### Fixed

- Thin bars (small `handle_size` or `thickness`): the handle value was cut with `...`. Its text size and side padding
  now shrink with the handle width (45 % of it; the 40 px default handle keeps 14 px). Very short values on very small
  handles can still be cut.
- Outside scale, horizontal card: a label size or tick length set in `styles:` (`--slabton-scale-label-size`,
  `--slabton-scale-size`, in `px`) now counts in the card height. Before, only `text.scale.font_size` and `scale.size`
  counted.

## [0.4.0] - 2026-11-16

### Added

- Unavailable or unknown entity: the handle shows a warning icon (`mdi:alert-circle-outline`, color
  `--slabton-unavailable-color`). The reason (entity not found, unavailable, unknown state, no usable value) is in the
  card tooltip and in `aria-valuetext`; English and German texts.
- Option `allow_unavailable_actions` (default `false`): in mode `state`, tap, hold, double tap, drag and arrow keys keep
  working while the entity is unavailable. Other modes ignore it with a warning; lock stays blocked on purpose.
- Visual editor switch for `allow_unavailable_actions` in state mode.
- `scale.labels_placement`: `inside` (default) or `outside`. Outside, the labels stand next to the bar on the side
  `scale.position` points to and need no minimum bar thickness.
- `scale.ticks_placement`: `inside` (default), `outside` (ticks between bar and labels) or `none` (labels only, needs
  `labels: true`).
- Visual editor fields for both options; English and German texts.
- Docs site and preview: examples with labels and ticks outside the bar.

### Changed

- Unavailable card: tap opens more-info of the entity instead of doing nothing. The handle stays focusable (Enter /
  Space opens more-info). Hold, double tap, drag and arrow keys stay blocked.
- Select, input select and climate entities without their option list (`options` / `hvac_modes`) offer no states
  instead of `off` / `on`.
- Visual editor shows hint lines under the form for values the card ignores or clamps: color values it rejects,
  `step` of 0 or below `1e-9`, `scale.size` above the bar thickness or below 2. Typed values stay as entered; a
  `scale.size` above the bar is set to the new thickness when `thickness` is lowered.
- Sections and masonry layouts reserve rows and card size from the card's real height need (bar, handle and, vertically,
  the handle overhang along the bar), not from the handle's rounded-up excess. Cards with a thin bar and a handle slightly
  larger than the bar can get one row less; masonry cards with a large handle on a thin bar can get smaller.
- Horizontal cards reserve height for scale labels and ticks outside the bar (label font size plus 3 px, tick length for
  outside ticks). Vertical cards do not reserve width for them yet.

### Fixed

- Unavailable select, input select or climate entity no longer gets `select_option` / `set_hvac_mode` calls with
  invented `off` / `on` values.
- A drag that ends after the entity became unavailable no longer sends a service call.
- Visual editor no longer writes the default `clock.face.ticks: true` into the configuration after a change; `ticks: false`
  is kept.
- Scale labels with their own `bar.entity` and no `min` / `max` show that entity's range instead of 0 to 100. The labels
  keep their last text while the entity is unavailable. Labels also appear when the main entity is `input_number` and the
  bar entity is a sensor.
- Value mode: a tiny `step` (e.g. `1e-101`) or tiny `min` no longer throws a `RangeError` that freezes the handle. Steps
  below `1e-9` are ignored with a warning.
- `styles:` values `NaN` and `Infinity` are dropped with a warning.
- Switches on a bar thinner than 28 px no longer stick out of the bar; they follow the bar height. Default size unchanged.
- Value mode: a handle that cannot be dragged no longer blocks touch scrolling.
- Visual editor: the `drag` switch is hidden for sensors and for entities with their own `bar.entity`; `step` no longer
  accepts 0.
- Sections: a handle slightly larger than a thin bar (e.g. `thickness: 18`, `handle_size: 42`) no longer takes one row
  too many.
- Vertical card with `handle_overhang`: the overhang along the bar counts for the rows and the masonry size now; before,
  a large handle could run out of the space the card reserved.
- Docs site, live demo: the card shows the new state after a tap, drag or hold (it no longer stays on the old value);
  counter examples stop at their minimum and maximum; on narrow screens the card sits above the YAML editor.
- Docs site, installation (EN, DE): the German page had two `# Installation` headings; the resource snippet is a code
  block with a copy button now. The HACS section says that dashboards in YAML mode need the resource by hand
  (`/hacsfiles/slABton/slabton.js`).
- Docs site footer: the slABton logo was far too large (the theme ignored its `height` attribute); it is 36 px high now.

## [0.3.0] - 2026-11-14

### Added

- `text:` block for the card texts: font size and color per area `header`, `bar` (bar text), `info` (timer
  extra text) and `button` (handle text); `header` also has `icon_color` for the header icon. Defaults unchanged
  (14 / 13 / 13 / 14 px). Sizes from 8 to 48 px, invalid values are ignored with a console warning.
- Visual editor section "Appearance" / "Darstellung" for the `text:` block.
- CSS variables `--slabton-header-size`, `--slabton-header-color`, `--slabton-header-icon-color`,
  `--slabton-bar-text-size`, `--slabton-bar-text-color`, `--slabton-info-size`, `--slabton-info-color`,
  `--slabton-button-size`, `--slabton-button-color`.
- English and German texts for the new editor fields.
- Mode `value` on `input_number` / `number` is draggable: drag the handle or press the arrow keys to set the value.
  `<domain>.set_value` is called on release, and only when the value changes. Range from `min` / `max`, else the
  entity's `min` / `max` attributes. Step from the new `step` option (also `bar.step`), else the entity's `step`
  attribute, else stepless. `drag: false` turns it off. Sensors stay read-only.
- Visual editor: `drag` switch and `step` field in value mode.
- `scale:` block: tick marks across the bar, under the handle. Options `ticks` (segments, 1 to 100), `position`
  (`top` / `bottom` or `left` / `right`; `start` / `center` / `end` also work), `size` (tick length in px, up to the bar
  thickness) and `color`. `scale: true` takes the defaults. Clock mode gets one tick per hour (24, or 12 with
  `clock.hour_format: "12"`).
- Visual editor section "Scale" / "Skala" with a "Show scale" switch; English and German texts.
- CSS variables `--slabton-scale-size` and `--slabton-scale-color`.
- `clock.display: analog`: analog dial in the handle with hour and minute hands; `clock.seconds` adds the second hand.
  Needs `handle_content: text` and `handle_size` of at least 32 px, otherwise the clock stays digital with a warning.
- `clock.face` (analog only): `numbers` (`none` default, `quarters`, `all`) and `ticks` (`true` default). Numbers need
  `handle_size` of at least 48 px (`quarters`) or 72 px (`all`); a smaller handle steps down one level with a warning.
- `scale.labels: true`: labels at the scale ticks. Clock: hours 0, 6, 12, 18, 24. Value and counter: minimum and maximum
  (needs a fixed range). State: names of the configured `states` (at least two). Needs a bar thickness of 28 px.
- `text:` area `scale` (`font_size`, `color`) for the scale labels; CSS variables `--slabton-scale-label-size` and
  `--slabton-scale-label-color`.
- CSS variables `--slabton-dial-color`, `--slabton-hands-color`, `--slabton-second-hand-color` for the analog dial.
- Visual editor: `analog` in the clock display, section "Dial" / "Zifferblatt (analog)", switch for scale labels.

### Changed

- `clock.display: analog` is no longer reserved; it renders the dial (see Added).
- License changed from MIT to MPL 2.0 (`LICENSE`, `package.json`, READMEs).
- Source split into `src/core` (no DOM: config, constants, time, placeholders, i18n, pulse, modes) and
  `src/ui` (card, render, styles, interaction, editor, animations). No visible change.
- Translations moved to `src/core/locales/en.json` and `de.json`, one file per language.
- Timer pulse logic moved to `src/core/pulse.js`; `timer.sample()` split into smaller functions;
  constants for timer status, source and notices; small clean-ups (time zone guess, clock display list,
  numeric state parsing).
- Mode `value` is read-only only for `sensor`; `input_number` and `number` can be set (see Added).
- Held arrow keys no longer repeat: one key press is one step, in all modes.
- `scale` is no longer a reserved name (reserved now: `thresholds`, `shape`, `control`). A `scale` value that is neither
  `true`, `false` nor a map is a configuration error; it used to be ignored with a warning.

### Fixed

- Handle larger than the bar (`handle_size` above `thickness`): the card reserves room for the handle on both sides,
  across and along the bar, in all modes. Sections and masonry layouts get extra rows or size for it. Handles that
  fit the bar keep the old layout.

## [0.2.0] - 2026-11-12

### Added

- Mode `counter` for `counter.*`: bar between `minimum` / `maximum` (override with `counter.min` / `counter.max`),
  tap `counter.increment`, double tap `counter.decrement`.
- Mode `timer` for Home Assistant `timer.*` (tap start / pause, hold cancel) and for a countdown to an
  `input_datetime` (with date) or `input_date` (`timer.span`, `timer.time_zone`).
- Pulse when a timer runs out or the target is reached (`timer.pulse`, `timer.pulse_seconds`); a tap ends it;
  static highlight with reduced motion.
- Mode `clock`: digital clock without an entity, time zone, 12 / 24 h, seconds, bar = progress of the day.
  `clock.display: analog` is reserved.
- `bar:` block: bar value from a separate numeric entity with its own `min`, `max`, `unit`, `decimals`, `preset`.
  The flat options stay as an alias; `bar:` wins on conflict (warning).
- `bar_text` and `timer.info` with fixed placeholders (`{name}`, `{state}`, `{value}`, `{remaining}`, `{remaining_text}`,
  `{days}`, `{hours}`, `{minutes}`, `{seconds}`, `{elapsed}`, `{target}`, `{time}`). No templates, shown as plain text.
- Translations (English, German) for the editor and new texts; language from `hass.locale`.
- Local one-second tick for timer and clock, only while the card is connected and the tab is visible.
- Reserved names `thresholds`, `scale`, `shape`, `control`: warned about and ignored.
- Editor fields for the new modes, `bar:` and `bar_text`.

### Changed

- `counter.*` and `timer.*` entities now default to the modes `counter` and `timer` (they used to fall into `state`).
  Set `mode: state` to keep the old behavior.
- Handle content defaults to `text` in the modes `counter`, `timer` and `clock` (as in `value`).

### Fixed

- `package.json` had a syntax error and duplicate `jsdom` / `vitest` entries after a Dependabot merge;
  versions now match `package-lock.json` (`jsdom` ^31, `vitest` ^5).

## [0.1.0]

### Added

- Card `custom:slabton-card`: bar with a movable handle button, horizontal and vertical, `ltr` and `rtl`.
- Handle shapes `round` (default), `oval`, `square`; configurable sizes, border, corner radius.
- Handle positions `flex`, `fixed`, `switch`, `start`, `mid`, `end`.
- Mode `state`: multi-state switch by sequential click, drag-to-snap, optional reverse on hold
  (`select`, `input_select`, `climate`, on/off domains).
- Mode `lock`: swipe to unlock / swipe to lock for `lock` and `alarm_control_panel` (threshold, spring-back).
- Mode `value`: read-only bar with value in the handle; presets `thermometer`, `energy`, `soc`.
- Actions `tap_action`, `double_tap_action`, `hold_action` (plus `cycle` / `cycle_back`).
- Handle content: icon per state, position number, state text or value.
- Optional separate switches at `start`, `mid`, `end`.
- Header text and header icon, with `header_icon_position` (`left` like the Tile card, default, or `right`).
- Option `handle_overhang`: the handle sticks out at both ends of the bar. Without it the fill is empty at the first state and full at the last, too.
- Animations `none`, `slide` (default), `fade`, `pulse`, `shimmer`; honors `prefers-reduced-motion`.
- Styling: HA theme variables, color options, `styles:` override of CSS variables.
- Visual editor (`ha-form`) with mode-dependent fields.
- Keyboard operation and ARIA roles.
- Vitest + jsdom test suite, ESLint, esbuild bundle `dist/slabton.js`, version check.
- GitHub / HACS structure (CI, release, HACS validation, Dependabot, issue / PR templates).

### Security

- Config colors and `styles:` values reject quotes, `://` and every CSS function that loads a resource
  (`url`, `image-set`, `src`, ...), so a config cannot trigger remote requests.
- Lock mode ignores arrow keys: a stray key press cannot lock or unlock. `jammed` locks send no action.
- `SECURITY.md` states that the card configuration is trusted and swipe is not a security boundary.

### Notes

- `call-service` is accepted as a deprecated alias of `perform-action`.
- Actions of the HA action picker that the card does not implement (`default`, `assist`, `fire-dom-event`) are ignored with a warning.
- Alarm panels that require a code are not supported; do not store codes in the card config.
