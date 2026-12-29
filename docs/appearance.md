# Appearance

## Bar value

![bar from another entity](assets/shots/bar-entity-light.png#only-light)
![bar from another entity](assets/shots/bar-entity-dark.png#only-dark)

By default the bar shows the same entity as the button. The `bar:` block separates them: the bar
shows a numeric entity, the handle stays with `entity`.

```yaml
type: custom:slabton-card
entity: timer.sauna
bar:
  entity: sensor.sauna_temperature
  min: 20
  max: 100
  unit: "°C"
  decimals: 0
value_text: { template: "{value}" }
```

`bar` accepts `entity`, `attribute`, `min`, `max`, `unit`, `decimals`, `preset`, `step`, `origin`, `segments`, `charging_entity` and `gradient`. The flat options (`min`, `max`, `unit`,
`decimals`, `preset` at the top level) stay as an alias of `bar.*`; if both are set, `bar:` wins and a
warning is logged. Without `bar.entity` the bar follows `entity` as before. `{value}` is then the bar value.

### Bar value from an attribute

`bar.attribute` makes the bar show an attribute of an entity instead of its state, for example the position of
a cover or the measured temperature of a thermostat:

```yaml
type: custom:slabton-card
entity: climate.living_room
bar:
  attribute: current_temperature
  unit: "°C"
value_text: { template: "{value}" }
```

- The attribute belongs to `bar.entity`; without `bar.entity` it belongs to `entity`. The attribute name uses
  letters, digits and `_` (at most 64 characters), anything else is ignored with a warning.
- The bar is read-only with an attribute, except light `brightness` and media player `volume_level` with `mode: value`
  (see [Setting an attribute](configuration.md#setting-an-attribute)). `drag` has no effect, the handle keeps its normal actions. In the default
  `state` mode the handle sits on the measured value and cannot be dragged. Tap and keys still work.
- The scale, the target marker and the fill edge run over the whole bar: the tick of a value stands at that value on
  the bar, and the fill ends there. The handle centre stays inset by half a handle at each end (see [Scale](#scale)).
- Unit: `bar.unit` first, else the `unit_of_measurement` of the entity. Climate and cover entities have none, so
  set `bar.unit` (for example `"°C"` or `"%"`).
- Range: `bar.min` / `bar.max` first, else the attributes `min_temp` / `max_temp`, else `min` / `max` of the
  entity, else 0 to 100. Climate entities bring `min_temp` / `max_temp`, covers use 0 to 100. A sensor with an
  extra attribute has no range of its own, so set `bar.min` and `bar.max`.
- Scale `labels` show this range. The labels follow the entity range at runtime.
- A missing attribute, a value that is not a number or an unavailable entity shows the warning icon with the
  reason ("Attribute missing or not a number") and an empty bar. This does not block the actions of the card.
  Only an unavailable main `entity` blocks them.
- A text value counts as a number like the entity state does, so `"1e5"` and `"0x10"` are numbers.
- Keep the default `mode` for climate and cover. With `mode: value` the handle and the lock follow the state of
  the entity, and a climate entity has no numeric state.

### Fill from an origin

By default the fill grows from the start of the bar. `bar.origin` moves the starting point, so the fill runs from the origin to the value: a balance from -100 to 100 with the fill growing from the middle, power draw against feed-in, or a temperature around 0 °C. The quick start tile "Balance" uses it.

```yaml
type: custom:slabton-card
entity: input_number.speaker_balance
mode: value
bar:
  origin: center
```

| Value | Origin |
| --- | --- |
| `min` (default) | The start of the bar, as without the option |
| `center` | The middle of the range |
| a number | That value in the unit of the bar, for example `0` or `21` |

- The range is the one of the bar: `bar.min` and `bar.max`, else the `min` and `max` of the entity (`min_temp` and `max_temp` with `bar.attribute`), else the preset or 0 to 100. A number outside the range sits at the nearer end of the bar. An origin equal to `min` looks like no origin.
- `center` is the middle of the range, not the value 0. A range of -50 to 100 has its middle at 25: use `origin: 0` there to keep 0 neutral.
- The fill runs from the origin to the value, to the right or to the left of the origin (mirrored with `direction: rtl`, upwards or downwards when vertical). The handle stays on the value. At the origin the fill is empty. Drag, arrow keys, tap and the scale work as without the option.
- Without a readable value (`unavailable`, no number) the bar is empty, not filled up to the origin.
- With `bar.segments` the segments between the origin and the value light up. With an odd count and `center` the middle segment is not symmetric: it lights for values below the middle, not above.
- Text in the bar (`value_text.template`) takes the color of the fill only when the middle of the bar lies between the origin and the value. With `bar_state_color` the whole bar has one color, so the origin is not visible there.
- Only the `value` mode and a separate `bar.entity` have an origin. In the other modes, and with `stickshift`, the option is ignored with a console warning; so is an unusable value (the default `min` applies). `min` and `center` are accepted in any case.
- YAML only: the visual editor has no field for the origin.

## Segmented bar

`bar.segments` cuts the bar into equal segments across the bar, like the slats of a blind or the blocks of a level meter. The quick start tile "Shutter" uses it.

```yaml
type: custom:slabton-card
entity: cover.living_room
orientation: vertical
thickness: 64
bar:
  segments:
    count: 10
    gap: 3
    on_color: "#2196f3"
    off_color: "#757575"
```

The "Shutter" tile writes the two colors as CSS variables with the blue and grey above as fallback: `on_color: "var(--slabton-shutter-open-color, #2196f3)"` and `off_color: "var(--slabton-shutter-closed-color, #757575)"`. Set `--slabton-shutter-open-color` and `--slabton-shutter-closed-color` in your theme, on a parent of the card (view or dashboard), or with card-mod on `:host`, and the card changes without touching its YAML. A variable set on `ha-card` inside the card does not reach the segments.

| Option | Default | Description |
| --- | --- | --- |
| `count` | 10 | Number of segments, a whole number from 2 to 50 |
| `gap` | 3 | Gap between segments in px, 0 to 20 |
| `on_color` | fill color | CSS color of the active segments (the state color with `bar_state_color`) |
| `off_color` | track color | CSS color of the inactive segments |

- Short form: `segments: 10` sets the count, `segments: true` takes all defaults. `segments: false` or a missing option means off, and the bar looks as before.
- Whole segments: the number of active segments is the position times `count`, rounded to the nearest whole segment (55 % of 10 gives 6, 4 % gives 0). The segments grow from the start of the bar: left, with `direction: rtl` right; vertical from the bottom, with `rtl` from the top. A cover at 60 % open therefore shows 6 blue segments at the bottom and 4 grey ones above.
- Horizontal cover: a cover with `segments` and `orientation: horizontal` runs reversed unless `direction` is set. The grey (closed) segments then start at the left and grow to the right, like the grey of the vertical shutter grows down from the top, and 100 % open is at the left. Set `direction: ltr` to keep the normal direction. This only applies when the bar shows the cover position itself: with `bar.entity` (even if it names the cover itself), `bar.attribute` or `mode: state` the bar keeps its normal direction.
- The segments replace only the look of track and fill. Value, handle, drag and tap, scale, texts, actions and `bar.attribute` work as before. The segments jump to the next whole segment, there is no slide animation.
- Animations with segments: `shimmer` has no effect (it runs on the fill, which the segments replace). `slide` moves only the handle, the segments jump. `fade`, `pulse` and the expiry pulse of a timer (`timer.pulse`) work as without segments. Use `fade` or `pulse` (or `none`) with segments.
- Variables on the card (`styles:` can override them): `--slabton-seg-n` (count), `--slabton-seg-gap`, `--slabton-seg-on-color`, `--slabton-seg-off-color`.
- Not combinable with `stickshift`, which has no bar: the option is ignored with a warning. Invalid values are ignored with a console warning and the default applies; unknown keys are warned about.
- YAML only: the visual editor has no segment fields.

## Charge flow

A light band runs over the fill while a battery charges or discharges. The card only reads a second entity that reports the charging state; it sets nothing. The quick start tile "Battery" asks for it.

```yaml
type: custom:slabton-card
entity: sensor.battery_soc
mode: value
preset: soc
bar:
  charging_entity: binary_sensor.battery_charging
```

| State of `charging_entity` | Flow |
| --- | --- |
| `on`, `charging` | Charging: the band runs in the direction the fill grows |
| `discharging` | Discharging: the band runs back |
| anything else (`off`, `idle`, `unavailable`, `unknown`, ...) | Calm: no band |

- Option `bar.charging_entity`: an entity id `domain.object_id`. An invalid id is ignored with a console warning.
- Only with `mode: value` or a separate `bar.entity`. In other modes, and with `stickshift`, it is ignored with a console warning.
- The band runs over the filled part only: an empty bar or an unreadable value shows no band. With `bar.origin` it runs between origin and value, with `bar.segments` over the lit segments. Its edge can be off by up to half a gap.
- Direction follows the fill: left to right, mirrored with `direction: rtl`; bottom to top when vertical.
- One pass takes 1.8 s. The band is white at 40 % over the fill; set `--slabton-flow-color` in `styles:` to change it.
- Independent of `animation`: `animation: none` does not stop the flow, the option alone enables it. With `prefers-reduced-motion` the band is off.
- The band runs only while the entity charges or discharges, so an idle battery costs no animation.
- The quick start tile offers only `sensor` and `binary_sensor` entities for it; in YAML and in the editor field any entity works, as long as its state is one of the listed ones (for example an `input_select` with the option `charging`).
- YAML only. Demo: "Battery, charge flow".

## Placeholders

`value_text.template` and `timer.info` take text with placeholders in single curly braces. This is **not** a template
language: no Jinja, no expressions, no HTML. Text is always shown as plain text. A name the mode does
not offer stays as written and logs a warning; an offered name without a value shows `–`.

| Placeholder | Modes | Meaning |
| --- | --- | --- |
| `{name}` | all | `name`, else the entity's friendly name |
| `{state}` | all | Entity state; for timers a translated status (Ready, Running, Paused, Expired) |
| `{value}` | all | Shown value (counter value, bar value, remaining time, time) |
| `{remaining}` | timer | `4:59`, `1:05:00`, or `3 d` from one day on |
| `{remaining_text}` | timer | Largest unit, translated: `3 days`, `2 hours`, `5 minutes` |
| `{days}`, `{hours}`, `{minutes}`, `{seconds}` | timer | Components of the remaining time (not totals) |
| `{elapsed}` | timer | HA timer: elapsed time |
| `{target}` | timer | End time, localized date (and time) |
| `{time}` | clock | Time of day |

Texts are limited to 200 characters.

## Unit next to the value

A value with a unit (`%`, `°C`) shows the unit smaller and a little weaker than the number. This holds wherever such a value stands: the handle text, `value_text.template` with `{value}`, and counters. Clock, timer and lock have no unit. A unit written as plain text in a `value_text.template` template stays as written.

```yaml
type: custom:slabton-card
entity: sensor.room_temperature
mode: value
bar:
  unit: "°C"
value_text: { template: "{value}" }
```

By default the unit is 2/3 of the text size with an opacity of 0.7. Set both in `styles:`:

```yaml
styles:
  unit-size: 0.5
  unit-opacity: 1
```

- `unit-size` (`--slabton-unit-size`, default `0.667`) is a factor of the text size, so the unit follows a handle text that shrinks to fit.
- `unit-opacity` (`--slabton-unit-opacity`, default `0.7`).
- The unit stays on the baseline of the value. Screen readers read the unit as before.

## Card frame

`card_frame: false` draws the card without its border, shadow and background, so the content sits directly on the dashboard.

```yaml
type: custom:slabton-card
entity: input_select.heating_mode
card_frame: false
```

- Default `true`: the card looks as before, with the theme's border, shadow and background.
- Only the frame goes; the padding stays. Without a frame the card is 2 px lower, and the grid sizing takes that into account.
- A theme that sets border or shadow with more weight than the card can leave a trace. Check the result in your theme.
- YAML only: the visual editor has no switch for it.

## Text appearance

![custom text sizes and colors](assets/shots/text-appearance-light.png#only-light)
![custom text sizes and colors](assets/shots/text-appearance-dark.png#only-dark)

The `text:` block sets font size, color and weight of its areas (`header`, `value`, `info`, `scale`, `start`, `end`). Without it nothing changes.

```yaml
type: custom:slabton-card
entity: timer.sauna
name: Sauna
value_text: { template: "{remaining_text} left" }
timer:
  info: "ends {target}"
text:
  header: { font_size: 16, color: "#ff9800", icon_color: "#2196f3" }
  value:  { font_size: 12, color: var(--secondary-text-color) }
  info:   { font_size: 11, color: grey }
```

| Area | Option | Default | Applies to |
| --- | --- | --- | --- |
| `header` | `font_size` | 14 px | Header text (title) |
| `header` | `color` | text color | Header text only; the icon is not affected |
| `header` | `font_weight` | 500 | Header text only (title) |
| `header` | `icon_color` | text color | Header icon only |
| `value` | `font_size` | 13 px in the bar, 14 px handle text | Value text: `value_text.template` (in the bar), handle text (`handle_content: text`, `position`), handle text beside the bar (`--slabton-handle-label-size`) |
| `value` | `color` | text color | The same texts; the handle text also colors the whole handle content, including the handle icon |
| `info` | `font_size` | 13 px | `timer.info` (timer extra text) |
| `info` | `color` | text color | `timer.info` |
| `scale` | `font_size` | 10 px | Labels at the scale ticks (`scale.labels`) |
| `scale` | `color` | text color | Labels at the scale ticks (`scale.labels`) |
| `value` | `font_weight` | 600 | Value text beside the bar only (outside); CSS `--slabton-handle-label-weight` |
| `value` | `opacity` | 1 | Value text beside the bar only (outside); CSS `--slabton-handle-label-opacity` |
| `start`, `end` | `font_size` | as `value` | Value text of one side of [`double:`](#double-bar); CSS `--slabton-double-start-size`, `--slabton-double-end-size` |
| `start`, `end` | `color` | `thresholds` `text_color`, else text color | Value text of that side; CSS `--slabton-double-start-color`, `--slabton-double-end-color`. Wins over `value.color` |
| `start`, `end` | `font_weight` | 600 | Value text of that side; CSS `--slabton-double-start-weight`, `--slabton-double-end-weight` |
| `start`, `end` | `opacity` | 1 | Value text of that side; CSS `--slabton-double-start-opacity`, `--slabton-double-end-opacity` |
| `label_start`, `label_end` | `font_size`, `color`, `font_weight`, `opacity` | as the value text beside the bar | Label of that side (see [Label beside the bar](#label-beside-the-bar)); CSS `--slabton-double-label-start-*`, `--slabton-double-label-end-*` |

- `font_size`: number from 8 to 48 (px), or decimal text such as `"12"`. Other values are ignored with a console warning.
- `color`: any CSS color accepted by `styles:`. Unsafe values are ignored with a console warning.
- `font_weight` exists in `header`, `value`, `start` and `end`: a number from 1 to 1000 (`700`), a keyword (`normal`, `bold`, `lighter`, `bolder`) or a CSS variable such as `var(--font-weight-l)`. Other values are ignored with a console warning.
- `opacity` exists in `value`, `start` and `end`: a number from 0 to 1 or a CSS variable such as `var(--opacity-xs)`. Other values are ignored with a console warning.
- `value.font_weight` and `value.opacity` act on the value text beside the bar only, not on the text in the bar or in the handle.
- `start`, `end`, `label_start` and `label_end` only count on a card with `double:`; without it they are ignored. The same values can be set with `styles:` (`--slabton-double-end-size: 22px`), `text:` wins.
- `icon_color` exists only in `header`. Other unknown keys are ignored with a warning.
- 1.4.x areas `bar`, `button` and `handle_label` still work: they feed `value`. Where several are set, the order is `value`, `handle_label`, `button`, `bar`; only one value per option is kept, so a lower area can lose its value (a console hint names it).
- Priority: `text:` beats `styles:`, `styles:` beats the default. Invalid values do not stop the card; the other values still apply.
- `value.font_size` also sets the handle text, but not the handle icon: it follows `handle_size`. `value.color` also colors the icon.
- Large sizes are cut off: bar text, timer info and handle text have `overflow: hidden`. Check the result on the dashboard.

## Value text

The value text is one model for a single bar and for each side of `double:`. It sets where the text stands, how it is placed and what it shows. The block is `value_text:`:

```yaml
type: custom:slabton-card
entity: sensor.room_temperature
mode: value
value_text:
  template: "{value}"
  position: outside
  side: end
  gap: 6
```

| Option | Values | Default | Description |
| --- | --- | --- | --- |
| `template` | text with placeholders | value | Text of the value; 1.4.x `bar_text` is an alias |
| `position` | `inside`, `outside`, `outside-fixed` | `inside` | Inside the handle, beside the bar following the handle, or beside the bar at a fixed place |
| `align` | `start`, `center`, `end` | `center` (bar text), `end` (fixed text beside the bar) | Place along the bar, screen sides |
| `valign` | `start`, `center`, `end` | `center` | Place across the bar, screen sides (horizontal bar) |
| `side` | `auto`, `start`, `end` | `auto` | Side of the bar for a text outside (single bar) |
| `gap` | 0 to 40 px | 3 | Air between the bar and a text outside |
| `tap_action`, `double_tap_action`, `hold_action` | action | none | Actions of the text outside the bar |

- Single bar: the block is `value_text:`. The 1.4.x keys are still read, with a console hint: `bar_text` → `template`; `bar_text_align` and `bar_text_halign` → `align`; `bar_text_valign` → `valign`; `handle_text_position` → `position`; `handle_text_align` → `align`; `handle_text_side` → `side`; `handle_text_gap` → `gap`; `handle_text_tap_action`, `handle_text_double_tap_action` and `handle_text_hold_action` → `tap_action`, `double_tap_action` and `hold_action`. A key that is set in both forms: the `value_text` key wins.
- `double:`: the block `double.value_text:` sets `position`, `side`, `gap`, `baseline`, `align` and `valign` for both sides. Each side has `double.start.value_text:` and `double.end.value_text:` with `align`, `gap` and `template`. See [Text of the sides](#text-of-the-sides).
- The `text:` block styles the value text: `text.value` (single bar), `text.start` and `text.end` (`double:`).
- `value_text.align` in the `outside-fixed` position is the place of the text beside the bar, in the bar it is the place of the bar text.
- YAML only: the visual editor has no value text fields.

## Text placement

The value text can stand at a place of its own (`value_text:`, see [Value text](#value-text)).

```yaml
type: custom:slabton-card
entity: input_number.speaker_balance
mode: value
handle_content: text
value_text:
  template: "{value}"
  position: outside-fixed
  align: start
```

**Bar text** (`value_text.align`, `value_text.valign`; values `start`, `center`, `end`; default `center` for both):

- `value_text.align` is the screen side: `start` left, `end` right. `value_text.valign` is the screen side too: `start` top, `end` bottom. Both work in horizontal and vertical bars and are never mirrored by `direction: rtl`.
- `bar_text_align` and `bar_text_halign` (1.4.x) are aliases of `value_text.align`; `bar_text_valign` of `value_text.valign`. If both forms are set, the `value_text` key wins. Not in the visual editor.
- The text is placed at its end, so the handle may cover it where the value is near that end. The text color follows the place: text at the low end turns to the fill earlier, at the high end later. An explicit `text.bar.color` still wins.
- The timer info (`.info`) shares the edge of the bar with bar text: it has priority and the bar text does not step aside (as before).
- **Centered text steps aside from the handle:** with `center` (the default) the text does not stand under the handle. It moves to the longer free part of the bar, on the side away from the handle. The side switches at the middle: a handle in one half puts the text in the other half; exactly centred, the text goes right or bottom. A text longer than the free part is cut with an ellipsis. Vertical bars work the same, top and bottom. A card without a visible handle (`handle_shape: none` with `handle_content: none`) does not move the text.

**Handle text** (`value_text.position`, `value_text.align` for `outside-fixed`, `value_text.side`):

| Value of `value_text.position` | Where the handle text stands |
| --- | --- |
| `inside` (default) | In the handle, as before |
| `outside` | Beside the bar, on the top (horizontal) or right side (vertical), follows the handle. Vertical: about 6 characters of room, a longer text is cut with an ellipsis |
| `outside-fixed` | Beside the bar, on the same side, at a fixed place along the bar; it does not move with the handle. Place set by `value_text.align` (`start`, `center`, `end`, default `end`; screen sides like `bar_text_align`) |

- `outside` and `outside-fixed` need `handle_content: text` or `position` and no analog clock (the dial replaces the text). Otherwise the option is ignored with a console warning and the text stays inside.
- The side is switched to the other one when scale ticks, scale labels or the target marker use the first side. If both sides are taken, the labels overlap; this is not solved yet.
- `value_text.side` (`auto`, `start`, `end`; default `auto`) picks the side yourself: `start` is above (horizontal) or left (vertical), `end` below or right. It wins over the automatic switch, even when scale ticks, labels or the target marker stand on that side. `auto` keeps the behavior above. Only with `outside` and `outside-fixed`; with `inside` it is ignored with a console warning. Not for `double` (there `double.value_text.side` applies).
- `value_text.gap` (px, 0 to 40, default 3): the air between the bar and a handle text outside it (`outside` and `outside-fixed`). Also `styles: --slabton-handle-text-gap: 8px` (`styles:` wins). The card height follows the value. Not for `double:`, there `double.value_text.gap` applies (a `value_text.gap` on a single bar is ignored there with a warning).
- The handle icon is empty when the text stands outside; the handle is then only the control.
- Horizontal bar: at 0 % and 100 % the text stays inside the bar ends (pushed inward, not cut off), with a large font too.
- Font size and color: `text.value` (see the table above), else the bar text size and the card text color.
- Invalid values of the options are a configuration error, like other choice options.
- YAML only: the visual editor has no value text fields.

### Actions on the handle text

The value text outside the bar can run actions of its own. The keys take the same action syntax as `tap_action`:

```yaml
type: custom:slabton-card
entity: sensor.battery_soc
preset: soc
handle_content: text
value_text:
  position: outside
  tap_action:
    action: more-info
  hold_action:
    action: navigate
    navigation_path: /lovelace/klima
```

- Keys: `value_text.tap_action`, `value_text.double_tap_action`, `value_text.hold_action` (1.4.x: `handle_text_tap_action` and co., still read). Unset means no action; there is no mode default as with `tap_action`. The action `none` counts as unset.
- Only with `value_text.position: outside` or `outside-fixed`. With `inside` (also when the position fell back to `inside`) the keys are ignored with a console warning, and no touch area is made.
- Touch area: an invisible element on the text's place, side and alignment, at least 44 x 44 px, without layout shift. It exists only when at least one of the actions is set. Empty text hides it, so there is no target without visible text.
- Priority: the handle and the bar win where they overlap. With `handle_shape: none` a tap on the text runs only the text action, not the bar action.
- With a double tap action set, a tap waits 300 ms, as on the handle.
- Keyboard and screen readers: the area is a button named after the text, reached with Tab. Enter and Space run the tap action; the visible text is hidden from screen readers. The focus ring is the same as on the handle.
- Scrolling over the area stays free.
- YAML only: the visual editor has no field for these keys and keeps them.
- `more-info` and `toggle` without their own `entity` act on the card's `entity`. A card without `entity` (clock) needs `entity` in the action.

## Scale

![scale with labels](assets/shots/value-scale-light.png#only-light)
![scale with labels](assets/shots/value-scale-dark.png#only-dark)

Tick marks and labels, drawn under the handle. Ticks and labels each sit inside the bar or outside it, independent of each other. Without `scale:` nothing is drawn.

```yaml
type: custom:slabton-card
entity: sensor.battery_soc
preset: soc
scale:
  ticks: 5
  position: top
  size: 10
  color: "#888"
```

| Option | Default | Description |
| --- | --- | --- |
| `ticks` | 10 (clock: 24) | Segments, 1 to 100. The scale draws one tick more than segments, one at each end |
| `position` | `bottom` (vertical: `right`) | Edge across the bar: `top` / `bottom` (horizontal) or `left` / `right` (vertical). `start`, `center`, `end` also work: `start` is top or left, `end` bottom or right |
| `size` | 8 px | Tick length in px, 2 up to the bar `thickness` |
| `color` | text color at 45 % | Any CSS color that `styles:` accepts |
| `ticks_placement` | `inside` | `inside`: ticks in the bar. `outside`: ticks between the bar and the labels, on the side `position` points to; length `size`. `none`: no ticks, only labels, on the track the ticks would have had. `none` needs `labels`, otherwise ignored with a warning |
| `labels` | `off` | Labels at the ticks, a mode: `off` (also `false` or empty), `ends` (also `true`): minimum and maximum, `zero`: only the value 0, `ends_zero`: minimum, maximum and 0, `all`: every tick, thinned to the room the bar has. Clock: hours 0, 6, 12, 18, 24. Value and counter: only with a fixed range (`min` and `max`, or `counter`) or with a separate `bar.entity` of the domain `input_number` / `number` (its `min` / `max` attributes). State: names of the configured `states` (at least two). Inside the bar: needs a bar thickness of 28 px, otherwise no labels, with a warning. See [Label modes](#label-modes) |
| `labels_placement` | `inside` | `inside`: labels in the bar next to the ticks. `outside`: labels next to the bar, on the side `position` points to (top or left for `start` and `center`, bottom or right for `end`); no minimum thickness. Needs `labels`, otherwise ignored with a warning |

- `scale: true` takes all defaults. `scale: false` or a missing block means off.
- All modes: the ticks run over the whole bar, from its start edge to its end edge. The tick for value i/ticks stands at that value on the bar, and the fill ends there too. The handle centre travels inset by half a handle at each end, so near the ends the handle sits up to half a handle away from its tick; in state and lock the handle rests on its state's position on the handle track. `direction: rtl` mirrors them.
- Clock: one tick per hour (24). With `clock.hour_format: "12"` there are 12 ticks, two hours apart. `auto` gives 24 ticks even in a 12-hour locale. An explicit `ticks` wins over both.
- Invalid values are ignored with a console warning and the default applies. Unknown keys are warned about and ignored.
- The key `enabled` exists only as the editor switch. In YAML it is warned about and ignored.
- Not drawn yet: hour / minute hands on the scale. Planned for later releases. The analog clock's hands sit in the handle (`clock.display: analog`).
- With a separate `bar.entity` the labels follow that entity, not the main entity: an `input_number` / `number` without `min` and `max` in the config shows its attribute range and updates when the attributes change; while the entity is unavailable the labels keep their last text. Any other bar entity uses the configured `min` and `max` (or 0 and 100).
- Order from the bar outwards: bar, ticks, labels. With ticks outside and labels inside, the labels sit in the bar on the side of the ticks, without tick marks in the bar.
- `position: center` puts outside ticks and labels on the start side (top or left), because the middle of the bar has no outside.
- The gap between the bar and outside labels follows the handle overhang, plus 3 px. Horizontal cards reserve height for the label font size (plus 3 px) and, for outside ticks, `size`. Vertical cards reserve no width: the dashboard column decides it. With ticks and labels outside, a vertical bar with the default `thickness` needs about 105 to 110 px plus the width of the longest label (an estimate). The default of 3 columns in a sections view (desktop) showed no cut-off in a check; narrower sections (2 columns, phone width) and long `states` names were not measured. If the card is cut off there, give it more columns in the layout (`grid_options.columns`) or use a thinner bar.
- A handle that sticks out of the bar (`handle_size` larger than `thickness`) keeps 4 px of air to the card edge on top of the card padding, on the axes where it sticks out, and the card height counts it (such cards are 8 px higher). A vertical card whose handle plus padding is wider than 3 columns asks the sections view for more columns (`columns` and `min_columns`; `handle_size: 120` gets 4). The column width is estimated from a desktop section (34 px plus an 8 px gap); narrow sections such as a phone were not measured, and `border_width` is not counted. If the handle still pokes out of the card, set `grid_options.columns` yourself: your `grid_options` win.
- All modes: labels are centred on their tick, the first and the last one too. The outer labels can run past the ends of the bar into the card padding. The card clips them 18 px beyond the bar ends (plus the handle overhang); a label that reaches further is cut off. The label size is counted in the card height from `text.scale.font_size`, else from a `styles:` override (`--slabton-scale-label-size`), else 10 px; the tick length from a `styles:` override (`--slabton-scale-size`), else `size`, else 8 px. Only values in `px` ("14px") and `0` count, as CSS does not accept a bare number other than 0 as a size: "14", `em`, `rem`, `%`, `var()` and `calc()` are not counted, the default applies to the height. `text.scale.font_size` wins over `styles:` for the label size. The label itself still shows in the size you set.
- Room for end labels: with `scale.labels` the bar keeps free on each side half the estimated width of the wider end label (horizontal) or half the font size (vertical). A bar without `length` is shortened by that room; a fixed `length` stays and the card grows instead.
- Known limits of `scale.labels`: State names need `states` in the config (options of the entity are not used). With labels inside, long names or a large `scale.size` can overlap on thin bars; labels outside avoid that.
- Visual editor: no scale fields besides the switch. A hint line under the form names a `scale.size` above the bar thickness or below 2. A `scale.size` above the bar is set to the new thickness when `thickness` is lowered.
- Visual editor: section "Scale" with a "Show scale" switch. Switching it off removes all scale options; switching it on again starts with the defaults.

### Label modes

- `ends` (or `true`): label at the first and the last tick. `zero`: only a label `0` at the value 0. `ends_zero`: both. `all`: a label at every tick.
- The zero label stands at the place of the value 0 and shows plain `0`; the label carries the class `zero`. It needs a range from below to above 0 (`min < 0 < max`): otherwise `zero` and `ends_zero` warn and leave it out (`ends_zero` then shows only the ends). With a `bar.entity` the range comes from its attributes: the zero label shows as soon as the range spans 0.
- Tick at 0: when 0 does not lie on a tick (for example -20 to 40 with 8 segments), the card draws an extra tick at 0 next to the others, inside or outside the bar. It follows a range from `bar.entity`. Not with `ticks_placement: none`. A zero that lies on a tick needs no extra mark.
- An end label next to the zero label (closer than half a segment) is left out, so they do not overlap. With a range from `bar.entity` the card decides when the range is known and hides the end label then, and shows it again when the range changes.
- `all` thins itself: the card measures the labels and shows every n-th one, the smallest n that leaves 4 px between them. The ends and the zero label always stay. On a narrow card fewer labels show; they come back when the card gets wider. Hidden labels keep their place.
- A negative zero is written `0`, never `-0` (for example `-0.3` with `decimals: 0`).

## Target marker

A second, read-only value as a mark on the bar, for example a setpoint next to the measured temperature. The mark is a short crosshair with a small ring at the edge of the bar, at its value on the bar (the same track as the scale), and follows its entity.

```yaml
type: custom:slabton-card
entity: sensor.room_temperature
mode: value
bar:
  min: 15
  max: 30
  unit: "°C"
target:
  entity: input_number.room_setpoint
  placement: outside
  position: end
```

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required | Entity whose value is marked. Without a valid entity id there is no mark, with a warning |
| `attribute` | state | Attribute of `entity` instead of its state, for example `temperature` |
| `placement` | `inside` | `inside`: the mark stands in the bar at its edge. `outside`: beside the bar, between the bar and the ticks and labels outside. `center`: across the middle of the bar, see below |
| `position` | opposite of `scale.position`; without `scale:` `start` | `start` or `end`: the side of the bar. The side names of the bar work too (`top` / `bottom` horizontal, `left` / `right` vertical). Ignored with `placement: center` (console warning when set) |
| `color` | scale color, else text color at 45 % | Any CSS color that `styles:` accepts; unsafe values are ignored with a console warning |
| `size` | 1.5 x the tick size (12 px at the default 8 px) | Ring diameter in px, 6 to 60 |

- The value is read on the range of the bar: `bar.min` and `bar.max`, else the range of the bar entity. A value outside the range sits on the nearest edge.
- A missing entity, `unavailable`, `unknown` or a value that is not a number hides the mark. The rest of the card is not affected.
- Works with and without `scale:`. The default color is the scale color, so with a scale the mark is told apart by its size and its crosshair; set `color` for a different one.
- The target has no scale of its own: its labels are the labels of the bar, and a target outside that range is clamped to the edge.
- Only `mode: value`. In other modes the block is ignored with a warning; with `stickshift` there is no bar and no mark.
- `center`: the mark stands across the middle of the bar on its value, at a right angle to the bar. As a crosshair with a ring: the line across the bar reaches both edges (horizontal bar: above and below; vertical bar: left and right), the second line runs along the bar. Size and color as before.
- YAML only: the visual editor has no target marker fields.
- Browser note: outside ticks on the same side as an outside mark sit behind the mark. This uses the CSS `:has()` selector; Firefox before version 121 ignores it, and then the gap between ticks and bar is doubled.
- Privacy: the value is part of the accessible name of the handle, so anyone who sees the card can read it. Do not use an entity with a sensitive value as `target.entity` on shared dashboards.

## Handle without shape

`handle_shape: none` keeps only the text or icon of the handle, at its position. There is no surface, ring or shadow, and no drag control.

```yaml
type: custom:slabton-card
entity: sensor.battery_soc
preset: soc
handle_shape: none
handle_content: text
```

- The handle is display only: it cannot be dragged, has no arrow key action, and no tab stop.
- With `styles: handle-text-size` the text stands flush at the bar start (or end) and grows inward when it is wider, so it never stands over the bar ends. It keeps 12 px from the bar end, counted from the bar end and not from the handle box.
- The bar takes the taps instead: tap, double tap and hold run the card's actions (default: more-info), and the bar shows a pointer cursor. The whole bar is the tap area, not only the handle, so an action such as `call-service` can be triggered by mistake. Pointer and touch only: the bar is no tab stop, keyboard users do not reach these actions. Switches in the bar (`switches:`) keep their own taps and keys.
- Screen readers get the card name and the value as the label of an image, for example "Battery: 80 %". With a `target:` the target value is in the label too.
- The text and the icon take `button_color`, else `text_color`, else the theme text color.
- Not combinable with a `stickshift` (its points are the handle positions) or with `handle_position: switch`. Either one logs a warning and sets the shape back to `round`.
- YAML only: the visual editor has no handle shape field.

## State color

![whole bar in the state color](assets/shots/state-color-light.png#only-light)
![whole bar in the state color](assets/shots/state-color-dark.png#only-dark)

`states[].color` colors the fill. In mode `state` the fill is empty at the first state, so there the color shows only on the handle. With `bar_state_color: true` the whole bar takes the color of the current state.

```yaml
type: custom:slabton-card
entity: input_select.charge_mode
bar_state_color: true
states:
  - { value: "Off", color: blue }
  - { value: "PV", color: green }
  - { value: "Min", color: yellow }
  - { value: "Fast", color: red }
```

- Only the boolean `true` turns it on. Default `false`: the card looks as before.
- A state without `color`, another mode, or an unavailable entity leaves the bar in `bar_color` (or the theme default).
- Bar and fill then share the color, so the fill level is no longer visible; only the handle shows the position.
- YAML only: the visual editor has no switch for it.

## Threshold colors

The bar takes a color by its value range. `thresholds` is a list of hard steps: each entry `{ from, color, text_color }` holds from its `from` (inclusive) up to the next `from`.

![threshold colors on the bar and the value text outside](assets/shots/thresholds-text-light.png#only-light)
![threshold colors on the bar and the value text outside](assets/shots/thresholds-text-dark.png#only-dark)

```yaml
type: custom:slabton-card
entity: sensor.grid_power
mode: value
bar:
  min: 0
  max: 12000
  unit: "W"
value_text: { template: "{value}" }
thresholds:
  - { from: 0, color: green }
  - { from: 2000, color: yellow }
  - { from: 4000, color: orange }
  - { from: 8000, color: red }
```

- Source: the value of the bar in its units: `mode: value` on the card's entity, or a separate `bar.entity` / `bar.attribute`. Other modes and `stickshift` ignore the option with a console warning.
- `from` is a number (negative values work, as with `bar.origin`). An entry without `from` starts at the bottom: put it first in the list. Entries are sorted by `from`; with equal `from` the later entry in the list wins.
- A value below the lowest `from`, or no readable value, gives no threshold color: the bar keeps its normal color or the state color.
- A readable value wins over the state color of `states`. The handle takes the color in `mode: value` only; other modes keep the state color on the handle.
- `color`: any CSS color that `styles:` accepts. An entry with an unsafe `color` is dropped as a whole, with a console warning.
- `text_color` (optional): the text color for the same range. It colors the text outside the bar (`value_text.position: outside`) and `value_text.template` by the value of the bar. An entry needs `color`, `text_color` or both. A field an entry leaves out is carried forward from the entry below (per field). Unsafe values are ignored with a console warning.
- Without `text_color` nothing changes. The explicit variables `--slabton-handle-label-color` and `--slabton-bar-text-color` win over `text_color`.
- `text_color` replaces the automatic contrast color of `value_text.template`: pick a color that reads on the bar color, at every step.
- Not affected: the handle text inside the bar, also on a handle without shape (`handle_shape: none`).
- Limit: 20 entries, the rest is ignored with a warning. The color changes at the step; for a smooth blend use the [Gradient](#gradient).
- Fill, handle and segments (`on_color`) take the color.

### Track from the fill color

`bar_track_from_fill: true` gives the track a share of the active color (threshold, state or fill color), mixed into the card background so it is opaque. Fill and track then match in hue.

- Default `false`: the track keeps its normal tone.
- Works without `thresholds`.
- `bar_color`, `styles: bar-color` and `bar_state_color` color the track themselves: with one of them set, the option is ignored with a console warning.
- The share is 20 % (constant `TRACK_FROM_FILL_PERCENT` in the code, not an option). Without `color-mix` support the track stays as it is.
- The option sets `--slabton-bar-color` on the card itself. A `--slabton-bar-color` from the host or card-mod is overridden while it is on: for a fixed track use `bar_color` or `styles: bar-color` (both switch the option off).
- YAML only: the visual editor has no switch for it.

### Rounded fill

`bar_fill_rounded: true` rounds the value end of the fill like the bar's corners. Without it the fill ends straight at the value, as before.

- Default `false`. Works horizontally and vertically, with `direction: rtl`, with `border_width` and `border_radius` (the radius of the fill is the bar radius less the border).
- With `double` the outer ends of both bars become round; the ends at the zero point stay straight.
- Not with `bar.origin` (the end at the origin stays straight), `bar.segments` and `stickshift`; there the option has no effect.
- YAML only: the visual editor has no switch for it.

## Gradient

`bar.gradient` lets the fill run through your own colors: green at low values, yellow in the middle, red at the top. The color hangs on the **value**, not on the fill: the gradient lies over the whole scale from `min` to `max`. A bar filled to 30 % shows only the first 30 % of it, so a given value always has the same color.

![temperature bar with a blue to green to red gradient](assets/shots/gradient-temperature-light.png#only-light)
![temperature bar with a blue to green to red gradient](assets/shots/gradient-temperature-dark.png#only-dark)

![battery bar with segments in a gradient](assets/shots/gradient-battery-light.png#only-light)
![battery bar with segments in a gradient](assets/shots/gradient-battery-dark.png#only-dark)

```yaml
type: custom:slabton-card
entity: sensor.grid_power
mode: value
bar:
  min: 0
  max: 12000
  unit: "W"
  gradient:
    - { value: 0, color: green }
    - { value: 6000, color: yellow }
    - { value: 12000, color: red }
value_text: { template: "{value}" }
```

- `gradient` is a list of points `{ value, color }`: at least two, at most 20. `value` is a number in the unit of the bar (negative values work), `color` any CSS color that `styles:` accepts. The points are sorted by `value`. Between two points the color blends smoothly; below the first and above the last point the fill keeps their color. A point outside `min` to `max` sits at the nearer end of the scale.
- Unusable points (no number, no safe color) are dropped with a console warning; fewer than two usable points leave the option off. Further than 20 points are ignored with a warning.
- Not the same as [Threshold colors](#threshold-colors): `thresholds` are hard steps and also color the handle and the text. The gradient colors the fill only. Both can be set: then `thresholds` color the handle and the text (`text_color`), the gradient paints the fill, and a console warning says so.
- Range: `min` and `max` of the bar (`bar.min`, `bar.max`, or the flat form). With a separate `bar.entity` that brings its own range and a scale label that follows it, that range counts. Set `min` and `max` in the card when the range of the entity differs from the default 0 to 100.
- Direction: the colors rise with the values, left to right (`direction: rtl` mirrored), vertical from the bottom. With `bar.origin` the gradient still starts at `min`; the fill only shows the part between the origin and the value.
- [Segments](#segmented-bar): each segment takes the color of the gradient at its middle, so the segments are solid and the colors step from segment to segment. `bar.segments.on_color` is not used then (console warning).
- [Double bar](#double-bar): each side has its own `gradient` (`double.start.gradient`, `double.end.gradient`), over the range of that side (`min`, `max`). It starts at the zero point with `min` and ends at the outer end of the half of the side. `bar.gradient` on a `double:` card is ignored with a warning; `double.<side>.color` is not used with a gradient.
- Quick start tiles `Gradient` and `Thresholds` write `min: 0` and `max: 100` for `sensor.*` only. Set `min` and `max` for another range (for example °C), see [Quick start](configuration.md#quick-start-in-the-visual-editor).
- `bar_state_color` and `bar_track_from_fill` color the bar from one color and are dropped with a console warning; `bar_color` (the track) works.
- Text in the bar keeps its automatic contrast color of the single fill color; set `text_color` or `--slabton-bar-text-color` for a text that reads over the whole gradient.
- Not with `stickshift` (no fill) or in modes without a value bar (value mode or `bar.entity`): the option is ignored with a console warning.
- `bar_fill_rounded`, the charge flow and the animations `slide` and `shimmer` work with a gradient.
- YAML only: the visual editor has no field for it.

## Double bar

`double:` shows two entities as two bars on one bar. They meet at a zero point you can move. Display only: no handle, no drag. Value mode only.

```yaml
type: custom:slabton-card
entity: sensor.session_cost
mode: value
value_text:
  template: "- 0 -"
double:
  zero: 40
  start:
    entity: sensor.session_cost
    name: cost
    min: 0
    max: 10
    unit: "€"
    decimals: 2
    color: green
  end:
    entity: sensor.session_energy
    name: energy
    min: 0
    max: 50
    unit: "kWh"
    color: purple
```

- `zero`: the zero point in percent of the bar, 1 to 99, default 50. The `start` side grows from there to the start of the bar (left, or bottom when vertical), the `end` side to the end. With `zero: 30` the start side has 30 % of the bar, the end side 70 %. `direction: rtl` mirrors the bar.
- Each side takes `entity` (required), `attribute`, `name`, `min` (default 0), `max` (default 100), `scale`, `unit`, `decimals`, `color`, `thresholds`, `gradient`, `value_text` (`align`, `gap`, `template`), `tap_action`, `hold_action` and `double_tap_action`.
- `scale` of a side: `linear` (default) or `log`, see [Log scale](configuration.md#log-scale-barscale). A side without its own value takes `bar.scale` of the card. `log` needs a `min` above 0 on that side; otherwise that side warns and is linear, the other side is not affected. A moved `zero` does not change this. Both sides are required, otherwise `double` is ignored with a warning. The card needs no `entity` of its own with `double:`; without one it is a value card, the tap does not open a more-info and the header has no icon (`name` still works). An ignored `double` block without an `entity` is an error again.
- `thresholds` per side work like [Threshold colors](#threshold-colors) (`from`, `color`, `text_color`). The `thresholds` of the card are ignored with `double`. A side can also run through a color [Gradient](#gradient) (`double.start.gradient`).
- An unreadable value gives an empty bar and the text "–".
- Corners: the outer, free ends of the bars are straight by default; with `bar_fill_rounded: true` they take the corners of the bar. The ends at the zero point are always straight. A thin mark shows the zero point.
- Click: a tap on a side runs its `tap_action`. Default: more-info of the entity of that side.

### Text of the sides

- `value_text.position`: `outside` (default) puts the text beside the bar, `inside` puts it in the bar at the outer end of the side. With a [label](#label-beside-the-bar) on the card the default is `inside`, unless you set it.
- `value_text.side`: `start` (default) or `end`. Horizontal: above (`start`) or below (`end`) the bar. Vertical: left (`start`) or right (`end`).
- `value_text.gap` (px, 0 to 40, default 3): the distance between the bar and a text beside it. Also `styles: --slabton-double-text-gap: 8px` (`styles:` wins over `value_text.gap`). The card height follows it.
- `double.start.value_text.gap` and `double.end.value_text.gap` (px, 0 to 40) set the distance per side. A side without its own value takes the block's `value_text.gap`. `styles: --slabton-double-start-text-gap: 20px` (or `end`) wins over both. The card height and the room for the texts follow the larger of the two gaps, so the layout does not jump when only one side differs.
- `value_text.baseline` (`baseline` default, `center`): horizontal bar, text outside. `baseline` puts the baselines of both texts on one line, `center` centers them on one line. It matters when the two sides have different sizes. The baseline is an estimate for the usual fonts and can be off by a pixel for others. Not for `inside` and not for a vertical bar.
- `double.start.value_text.template` (and `end`): template with `{name}` and `{value}` (value with unit). Default: the value with unit.
- `value_text.align` and `value_text.valign` (`auto`, `start`, `center`, `end`; default `auto`) place the text like the single bar's `align` and `valign`, screen sides: `align` left / right, `valign` top / bottom. Along the bar they set the place within the half of the side, across the bar (`inside` only) the distance from the edge. `auto`: `inside` stands at the outer end of its half, `outside` in the middle of its half, across always centered. A side can have its own `align` (`double.start.value_text.align`, `double.end.value_text.align`), it replaces the one of the block for that side.
- Size, color, weight and opacity of each side: `text.start` and `text.end` (see [Text appearance](#text-appearance)). Without them both texts take the handle text size beside the bar, or the bar text size inside. The former option `text_scale` is gone and is ignored with a console warning. A `text:` map inside a side is not a text template any more: use `value_text.template`; the `text:` key there is ignored with a warning.
- `value_text.template` of the card sits at the zero point, not in the middle of the bar.
- Short sides: with `zero` near 1 or 99 the text `inside` is cut off on the short side. Use `value_text.position: outside` there.
- Tap, double tap and hold on the value text beside the bar (`value_text.position: outside`) run the actions of that side (`tap_action`, `double_tap_action`, `hold_action`), the same as on the side in the bar. The touch area is the text plus a margin around it, 44 px high and up to 44 px wide (narrower on a very short half: the reach to each side is at most a quarter of the half), and stays on the side's half of the bar; empty text has none. The bar and the handle win where they overlap. Keyboard focus stays on the bar, the text is no extra tab stop.
- `bar_track_from_fill: true` works: each half of the track takes the color of its side.

### Label beside the bar

A side can show a second text beside the bar, for example its name, while its value text stands in the bar (`value_text.position: inside`). The label is set per side with `label_text:`. A `label_text:` map on the `double:` block too enables it on both sides; a side then takes the block's options.

```yaml
type: custom:slabton-card
entity: sensor.session_cost
mode: value
double:
  zero: 40
  start:
    entity: sensor.session_cost
    name: cost
    max: 10
    unit: "€"
    decimals: 2
    label_text: { template: "{name}" }
  end:
    entity: sensor.session_energy
    name: energy
    max: 50
    unit: "kWh"
    label_text: { template: "{name}" }
```

| Option | Where | Default | Description |
| --- | --- | --- | --- |
| `template` | side only | `{name}` | Text of the label. Placeholders `{name}` and `{value}` (value with unit), as in `value_text.template` |
| `side` | block or side | see below | Side of the bar: `start` above (horizontal) or left (vertical), `end` below or right |
| `align` | block or side | `auto` | Place along the bar, within the half of its side |
| `gap` | block or side | 3 | Air between the bar and the label, px 0 to 40 |

- Default `side`: with the value text beside the bar, the label takes the other side; with the value text in the bar, the label takes the side of `value_text.side`. A side's own `side`, `align` and `gap` win over the block's; otherwise the block's value applies, then the default.
- A label and a value text beside the bar on the same side of the same half overlap: a warning is logged. Set `label_text.side` or `value_text.position`.
- Font of a label: `text.label_start` and `text.label_end` (`font_size`, `color`, `font_weight`, `opacity`). Without them the label takes the size and color of the value text beside the bar.
- `value_text.baseline` lines up the value texts beside the bar only, not the labels.
- A label has no `valign`. Its tap, double tap and hold run the actions of its side, as the value text beside the bar does; the touch area is the same. It is not a tab stop.
- Old configs without `label_text` look and behave as before.
- YAML only: the visual editor has no field for it.

Not supported with `double` (ignored with a warning): scale, `target`, `stickshift`, `states`, `switches`, `handle_zones`, `bar.entity`, `bar.attribute`, `bar.origin`, `bar.segments`, `bar.charging_entity`. The handle is forced to no shape. A card with `double:` has no handle, so `handle_size` takes no room.

## Header

`header_position` (`top`, `bottom`, `none`) and `header_icon_position` (`left`, `right`, `none`) and `header_align` (`start`, `center`, `end`) place the header. `text.header` sets size, color and icon color (see [Text appearance](#text-appearance)).

![header icon on the right](assets/shots/header-icon-right-light.png#only-light)
![header icon on the right](assets/shots/header-icon-right-dark.png#only-dark)

![header below the bar](assets/shots/header-bottom-light.png#only-light)
![header below the bar](assets/shots/header-bottom-dark.png#only-dark)

![header with custom font size and colors](assets/shots/header-text-light.png#only-light)
![header with custom font size and colors](assets/shots/header-text-dark.png#only-dark)

## Styling

![custom bar, fill and handle colors](assets/shots/colors-light.png#only-light)
![custom bar, fill and handle colors](assets/shots/colors-dark.png#only-dark)

![warm colors with a square handle](assets/shots/colors-warm-light.png#only-light)
![warm colors with a square handle](assets/shots/colors-warm-dark.png#only-dark)

Layout and colors use CSS variables on the card. Set them with `styles:` (keys without
`--slabton-` prefix get it added) or with card-mod.

```yaml
styles:
  bar-color: "#263238"
  fill-color: "#ff9800"
  switch-size: 32px
```

Values are checked; unsafe values are ignored with a console warning.

The [`text:` block](appearance.md#text-appearance) sets these variables. `styles:` can set them too, but a `text:` value wins over `styles:`:
`--slabton-header-size`, `--slabton-header-color`, `--slabton-header-weight`, `--slabton-header-icon-color`,
`--slabton-bar-text-size`, `--slabton-bar-text-color`, `--slabton-info-size`, `--slabton-info-color`,
`--slabton-button-size`, `--slabton-button-color`. Size defaults: header 14 px, bar 13 px, info 13 px, button 14 px.

Header only as `styles:` variables (no `text:` option): `--slabton-header-opacity` (default 1) `--slabton-header-icon-size` (default 20px) and `--slabton-header-gap` (default 8px): distance between the header and the card content. It changes only that distance, not the gaps inside the content. `card_mod` does not reach into the card, so set it under `styles:`.

Rotary and rotifera: two more `styles:` variables set the end distances on the active bar. `--slabton-arm-icon-inset` is the distance of the icon centre from the round end of an arm (short arm, cross arms, active arm without text). `--slabton-arm-text-inset` is the distance of the text end from the round end on the active arm. Both default to half the thickness. An icon is 24 px wide, so an inset under 12 px puts the icon edge at the end. Traverse does not use them.

Unit next to the value: `--slabton-unit-size` (default `0.667`, factor of the text size) and `--slabton-unit-opacity` (default `0.7`), see [Unit next to the value](#unit-next-to-the-value).

Handle text size: `--slabton-handle-text-size`, set with `styles:` and a unit:

```yaml
styles:
  handle-text-size: 24px
```

- It replaces `--slabton-button-size` in the handle text and drops the 45 % cap of the handle width. The fit by length still applies.
- A bare number counts as px.
- Not for the handle icon, for text outside the bar (`value_text.position: outside`, `--slabton-handle-label-size`) or for stickshift points.
- Only `styles:` gives the anchoring of [Handle without shape](#handle-without-shape); a card-mod variable only lifts the cap.

Scale: `--slabton-scale-size` and `--slabton-scale-color` are set by `scale.size` and `scale.color`; `styles:` can override them.
Scale labels: `--slabton-scale-label-size` and `--slabton-scale-label-color` (set by `text.scale`).
Analog dial: `--slabton-dial-color` (ticks and numbers), `--slabton-hands-color` (hour and minute hand, hub) and
`--slabton-second-hand-color` (default: error color).

### Level ring

Ring and value arms of the [rotiferashift](modes.md#mode-rotifera). Set them with `styles:`.

| Variable | Default | Sets |
| --- | --- | --- |
| `--slabton-ring-color-1` to `-4` | text color | Band of levels 1 to 3, 4 and 5, 6 to 8, 9 and 10 |
| `--slabton-ring-opacity` | `0.16` | Strength of the band |
| `--slabton-ring-separator-color` | card color | 1 px line between the places |
| `--slabton-ring-text-color` | text color | Names and icons on the ring |
| `--slabton-ring-font-size` | fitted, at most 10px | Upper limit of the name size |
| `--slabton-level-active-color` | handle color, else primary color | Fill of the active cross arm |
| `--slabton-level-active-text-color` | on-color of the handle | Icon or name on that arm |
| `--slabton-petal-color` | text color at 14 % | Value arms |
| `--slabton-petal-text-color` | text color | Icon or text on the value arms |
| `--slabton-petal-width` | `22px` | Width of a value arm |
| `--slabton-petal-length` | `36px` | Length of a value arm |

The card reserves room for the default size of the value arms; larger ones can reach past the card edge.

### Planumshift ring

Buttons of the ring of the [planumshift](modes.md#mode-planum). Set them with `styles:`; the ring has no level colours.

| Variable | Default | Sets |
| --- | --- | --- |
| `--slabton-ring-on-color` | handle color, else primary color | Button of an item that is on |
| `--slabton-ring-off-color` | current text color | Button of an item that is off |
| `--slabton-ring-mixed-color` | on-color | Button of a mixed item (some of its entities on) |
| `--slabton-ring-opacity` | `0.16` | Strength of the off buttons (also the band of the rotiferashift) |
| `--slabton-ring-mixed-opacity` | `0.5` | Strength of a mixed button |
| `--slabton-ring-separator-color` | card color | 1 px line between the buttons |
| `--slabton-ring-text-color` | current text color | Icon or text of an item |
| `--slabton-ring-on-text-color` | handle icon color, else white | Icon or text of an item that is on |

```yaml
styles:
  ring-on-color: "#4caf50"
  ring-off-color: "#616161"
```

```yaml
styles:
  ring-color-1: "#ff9800"
  ring-color-2: "#03a9f4"
  ring-opacity: "0.3"
```

### Material 3 look

Bar and handle follow Material 3 in every mode; set colors win over these defaults:

- **Track:** a tonal surface (text color at 12 % over the card color). `bar_color` replaces it.
- **Fill:** the state color (primary color without one) at full strength. `fill_color` replaces the color; the
  variable `--slabton-fill-opacity` (default `1`) sets the strength, `0.85` is the former look and keeps `value_text.template` readable on a dark fill.
- **Handle:** filled with the state color (primary color without one); icon and text turn white or a dark tint of the fill's hue by its
  lightness (the switch is at about Material 3's tone 60). `button_color` overrides that pick; `text_color` does not reach the filled handle unless `handle_color` is set (then it colors the handle's text and the clock dial, not the icon).
  Next to a fill of the same color a 2 px ring in the card color (not with a stickshift) and the level 1 shadow keep the handle apart.
  While the entity is unavailable the handle stays on the card color, so the warning icon keeps its contrast.
  `handle_color` fills the handle with that color and the icon keeps the state color, e.g. `handle_color: white` with a `button_color` for the former look.
- **State layers:** handle, switches and stickshift points show hover as an 8 % and focus and press as a 10 % overlay in the content color.
  Hover shows only on devices that can hover, so a tap on a phone leaves no shade.
  The keyboard focus keeps its outline. With `prefers-reduced-motion` the overlays do not animate.
- **Handle text:** a long value or time shrinks with its length to fit the handle (down to 8 px, estimated at 0.7 em per
  character), then it is cut with an ellipsis. `text.button.font_size` stays the upper limit.
- **Bar text and timer info:** where `value_text.template` or the timer `info` lie on the fill, they take the fill's on-color (white or a dark tint,
  chosen like the handle's); on the track they keep the theme's text color. With `bar_state_color` the whole bar counts as fill.
  `text_color`, `bar-text-color` and `info_color` override this. A vertical `info` stands outside the bar and is not changed.
- **Switches:** they take the shape of `handle_shape` (`round`, `oval`, `square`). An oval switch is never longer than the handle.

Browsers without relative colors (before Chrome 119, Safari 16.4, Firefox 128) always use the theme's text color on
primary for the handle icon, which can be hard to read on a light fill, so set `button_color` there; `value_text.template` and `info` keep
the theme's text color. Without `color-mix` (before Chrome 111, Safari 16.2, Firefox 113) the track keeps the theme's secondary background.

## Stickshift

Looks of the [stickshift](modes.md#stickshift) points and gate. The options set these variables, `styles:` can override them:

| Variable | Set by | Default |
| --- | --- | --- |
| `--slabton-sx-d` | `point_size` | 80 % of `handle_size` |
| `--slabton-sx-opacity` | `point_opacity` | `0.55` |
| `--slabton-sx-gate-size` | `gate.size` | `4px` |
| `--slabton-sx-gate-color` | `gate.color` | text color at 50 % |

```yaml
type: custom:slabton-card
entity: input_select.heating_mode
stickshift:
  shape: square
  active_color: white
  gate: { size: 3, color: grey }
states:
  - { value: "Off", icon: mdi:power, color: blue }
  - { value: "Auto", icon: mdi:calendar-clock, color: green }
  - { value: "On", icon: mdi:fire, color: red }
```

The gate runs only between the points (from edge to edge, not behind them) and has a fixed style: no state color and no progress fill (`bar_state_color` colors the bar, not the gate). The
handle on the active point is filled with `active_color`, else the `color` of the state, else the primary color; its icon
and text turn white or a dark tint of the fill's hue by its lightness (the switch is at about Material 3's tone 60;
`button_color` overrides this, `text_color` does not reach the filled handle unless `handle_color` is set; browsers without relative colors
(before Chrome 119, Safari 16.4, Firefox 128) always use the theme's text color on primary, which can be hard to read on
a light fill, so set `button_color` there). A `--slabton-handle-color` set through `styles:` fills the handle like
`handle_color`, but the icon then keeps its own color only with `handle_color`. While the entity is unavailable the
handle stays on the card color, so the warning icon keeps its contrast. Inactive points are a tonal
surface with a soft outline, hover is an 8 % and focus and press a 10 % overlay (Material 3 state layers). With
`prefers-reduced-motion` the points do not animate.
