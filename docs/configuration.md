# Configuration

Minimal:

```yaml
type: custom:slabton-card
entity: input_select.heating_mode
```

The mode is derived from the entity domain: `lock` / `alarm_control_panel` give `lock`,
`sensor` / `number` / `input_number` give `value`, `counter` gives `counter`, `timer` gives `timer`,
everything else gives `state`. `input_datetime` / `input_date`, `clock`, `rotary`, `rotifera`, `planum` and `orbis` need an explicit `mode:`.

> Changed in this release: `counter.*` and `timer.*` entities used to fall into `state` mode.
> Set `mode: state` to keep the old behavior.

## Quick start in the visual editor

A card that is not set up yet (only `type`, `entity` and `name`) shows a **Quick start** above the form in the visual
editor: tiles with a live preview, each with a short text. Pick one and the editor fills in the options for you:

| Tile | Question | Result |
| --- | --- | --- |
| None | none | Closes the quick start, the config stays as it is |
| Clock | none | `mode: clock` |
| Timer | a `timer.*` entity | `entity`, `mode: timer` |
| Lock | a `lock.*` or `alarm_control_panel.*` entity | `entity`, `mode: lock` |
| Thermometer | a temperature `sensor.*` | `entity`, `mode: value`, `min: -10`, `max: 40`, `unit: "°C"`, `decimals: 1`, `icon: mdi:thermometer` |
| Thermostat | a `climate.*` entity | `entity`, `bar.attribute: current_temperature`, `bar.unit: "°C"`, `value_text: { template: "{value}" }`; the mode stays `state` |
| Shutter | a `cover.*` entity | `entity`, `mode: value`, `orientation: vertical`, `thickness: 64`, `bar.segments` (10 slats, grey closed, blue open; the colors are `var(--slabton-shutter-closed-color, #757575)` and `var(--slabton-shutter-open-color, #2196f3)`) |
| Balance / positive-negative | an `input_number.*` or `number.*` entity | `entity`, `mode: value`, `bar.origin: center` (the range comes from `min` and `max` of the entity) |
| Volume | a `media_player.*` entity | `entity`, `mode: value`, `bar.attribute: volume_level`, `bar.unit: "%"` |
| Player | a `media_player.*` entity | `entity`, `mode: state`, `stickshift: true` (media keys, see [Media keys](modes.md#media-keys)) |
| Light | a `light.*` entity | `entity`, `mode: value`, `bar.attribute: brightness`, `bar.unit: "%"` |
| Battery | a battery `sensor.*` (`device_class: battery`), optional: a charging entity | `entity`, `mode: value`, `min: 0`, `max: 100`, `unit: "%"`, `decimals: 0`, `icon: mdi:battery`, with a charging entity `bar.charging_entity` |
| Gradient | a `sensor.*` | `entity`, `mode: value`, `min: 0`, `max: 100`, `bar.gradient` from blue (0) through green (50) to red (100) |
| Thresholds | a `sensor.*` | `entity`, `mode: value`, `min: 0`, `max: 100`, `thresholds`: green from 0, amber from 60, red from 85 |
| Power | a `sensor.*` with `device_class: power` | `entity`, `mode: value`, range, unit and icon of the energy preset (0 to 5000 W), `thickness: 32`, `handle_shape: none`, `handle_content: none`, orange fill, `value_text` at the end |
| Double bar | a numeric `sensor.*`, `input_number.*` or `number.*`, optional: a second one for the end side | `mode: value`, `double: { start: { entity }, end: { entity } }` (without the second entity both sides read the first) |
| Traverseshift | none | `mode: traverse`; the directions (`traverseshift:`) are set in YAML |
| Rotaryshift | a `select.*` or `input_select.*` entity | `entity`, `mode: rotary`; the dial options (`rotaryshift:`) are set in YAML |
| Rotiferashift | a `select.*` or `input_select.*` entity | `mode: rotifera`, two `levels` that both use that entity; the other levels, names and dial options are set in YAML |
| Planumshift | none | `mode: planum`, two empty `levels`; the levels and their items are set in YAML |
| Orbisshift | a `select.*` or `input_select.*` entity | `entity`, `mode: orbis`; the texts, icons and states of the options (`orbis:`) are set in YAML |

- The result is a normal config: every option stays editable in the code editor; the form shows the core options only (see [Visual editor](#visual-editor)). Nothing refers back to the tile.
- A tile **replaces** the options of the card (Home Assistant's own keys such as `grid_options` and `visibility` stay). Home Assistant has no undo in the editor, so pick "None" if the card is already what you want.
- The quick start is only in the visual editor, not in YAML. The tiles Thermometer and Battery write range, unit, decimals and icon out; they no longer use `preset:`, which only sets range defaults for the `value` mode and keeps working in YAML. The visual editor has no field for `preset`; set it in YAML.
- `min` and `max` of a tile are explicit values. If you change the entity afterwards to an `input_number` / `number` or set `bar.attribute`, adjust or delete `min` and `max`, otherwise they win over the range of the entity.
- In the visual editor the option `mode` sits in the collapsed section **Advanced**, directly below the entity.
- Once the card has any other option, the quick start no longer shows.
- **Thermostat** only reads the measured temperature (read-only bar, the handle keeps its normal actions). The range comes from `min_temp` / `max_temp` of the entity.
- **Shutter** lists every `cover.*`, not only shutters: a garage door or gate shows up too, and a tap switches it without asking. Choose the entity with care. The slat colors follow the variables `--slabton-shutter-open-color` and `--slabton-shutter-closed-color` (theme, a parent of the card or card-mod on `:host`); without them the card stays blue and grey, see [Segmented bar](appearance.md#segmented-bar).
- **Balance** fills from the middle of the range, so a range of -100 to 100 makes 0 the neutral point; the handle sets the entity. For a range that is not symmetric (for example -50 to 100) set `bar.origin: 0` yourself, see [Fill from an origin](appearance.md#fill-from-an-origin).
- **Volume** and **Light** list every `media_player.*` and `light.*` (the picker only filters by domain). A player without the volume feature and a light that cannot be dimmed (only the `onoff` color mode) cannot be dragged; the tap still works. See [Setting an attribute](#setting-an-attribute).
- **Battery** lists only sensors with `device_class: battery`. A home battery that does not report it is missing from the list: pick "None" and set `min: 0`, `max: 100`, `unit: "%"` yourself (or `preset: soc`). The tile asks for a charging entity as an optional second question, see [Charge flow](appearance.md#charge-flow).
- **Player** lists every `media_player.*`. Its keys follow the player's features: previous and next track are action points, stop, pause and play follow the player state, see [Media keys](modes.md#media-keys).
- **Gradient** and **Thresholds** offer only `sensor.*` and write the range 0 to 100. A sensor with another range (for example °C) needs `min` and `max` in YAML, otherwise the fill and the steps are wrong.
- **Power** lists only `sensor.*` with `device_class: power`; range 0 to 5000 W.
- **Traverseshift** asks nothing and writes `mode: traverse` only; the four directions are then set in YAML, see [Mode traverse](modes.md#mode-traverse).
- **Rotaryshift** lists `select.*` and `input_select.*` and writes `entity` and `mode: rotary` only, see [Mode rotary](modes.md#mode-rotary).
- **Rotiferashift** lists `select.*` and `input_select.*`; the chosen entity becomes the first two levels, the rest is YAML, see [Mode rotifera](modes.md#mode-rotifera).
- **Planumshift** asks nothing and writes `mode: planum` with two empty levels; the items are set in YAML, see [Mode planum](modes.md#mode-planum).
- **Orbisshift** lists `select.*` and `input_select.*` and writes `entity` and `mode: orbis` only, see [Mode orbis](modes.md#mode-orbis).
- **Double bar** writes both sides into `double:`; the second question is optional. Without it both sides read the first entity: change `double.end.entity` in YAML for a second one. Range 0 to 100 unless `min` and `max` are set, see [Double bar](appearance.md#double-bar).

## Visual editor

The form shows the core options. Every other option is YAML only. Saving in the form keeps the YAML options it does not show.

- In the form of every mode but traverse, rotary, rotifera, planum and orbis: `entity`, `name`, `icon`, `thickness`, `fill_color`, and the switch `scale` (on or off; the scale options stay in YAML). A `thickness` written as `var(--name)` shows as a text field.
- Section **Advanced**: `mode`.
- Mode `traverse`: `entity` (optional), `handle_size`, `thickness` and `handle_shape` are in the form; `name`, `icon`, `arm_length` and the `traverseshift:` block (directions) are YAML only.
- Mode `rotary`: `entity` (required, `select` or `input_select`), `orientation`, `handle_size` and `thickness` are in the form; `name`, `icon`, `arm_length`, `back_arm_length`, `bar_length`, the `rotaryshift:` block, `handle_effect` and the edges (`styles: bar-border`, `styles: handle-border`) are YAML only.
- Mode `rotifera`: `orientation`, `handle_size`, `thickness` and `level_values` are in the form; `levels`, `start_level`, `level_arm_length`, the `level_wrap`, `level_direction`, `level_arm_side`, `level_ring` options and the `rotiferashift:` block are YAML only.
- Mode `planum`: `orientation`, `handle_size` and `thickness` are in the form; `levels`, `start_level`, `level_ring`, the items and the `planumshift:` block are YAML only.
- Mode `orbis`: `entity` (required, `select` or `input_select`), `handle_size` and the direction of rotation (`orbis.direction`) are in the form; `name`, `icon`, the texts, icons and states of the options and `orbis.ring_width` are YAML only.
- Mode `value`: `min`, `max`, `unit`. These fields are hidden when the `bar:` block sets the same key; change it there.
- YAML only: `header_*`, `step`, `decimals`, `preset`, `drag`, `hold_reverse`, `allow_unavailable_actions`, `swipe_threshold`, `arm_service`, `style` and `stickshift`, `value_text`, `bar`, `target`, `text`, the actions, the `counter`, `timer` and `clock` blocks, the layout (except `thickness`), the colors (except `fill_color`), and the scale options (except the switch).
- A note under the form links to this page.

## General options

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required (not for `clock`) | Entity id |
| `mode` | by domain | `state`, `lock`, `value`, `counter`, `timer`, `clock`, `traverse` (Traverseshift, see [Mode traverse](modes.md#mode-traverse)), `rotary` (Rotaryshift, see [Mode rotary](modes.md#mode-rotary)), `rotifera` (Rotiferashift, see [Mode rotifera](modes.md#mode-rotifera)), `planum` (Planumshift, see [Mode planum](modes.md#mode-planum)), `orbis` (Orbisshift, see [Mode orbis](modes.md#mode-orbis)) |
| `bar` | none | Bar value separate from the button, also from an attribute (`bar.attribute`), see [Bar value](appearance.md#bar-value); `bar.origin` starts the fill at an origin, see [Fill from an origin](appearance.md#fill-from-an-origin); `bar.segments` cuts the bar into segments, see [Segmented bar](appearance.md#segmented-bar); `bar.gradient` colors the fill by value, see [Gradient](appearance.md#gradient) |
| `value_text` | none | Value text block: `template` (text with [placeholders](appearance.md#placeholders)), `position`, `align`, `valign`, `side`, `gap` and the `tap_action`, `double_tap_action`, `hold_action` of a text outside the bar. Sides of `double:` take the same block. A text outside a horizontal bar stays inside the bar ends at 0 % and 100 % (it is pushed inward, not cut off). See [Value text](appearance.md#value-text) and [Text placement](appearance.md#text-placement) |
| `name` | none | Header text |
| `icon` | by mode | Header and handle icon |
| `header_position` | `top` | `top`, `bottom`, `none` |
| `header_icon_position` | `left` | `left` (like the Tile card), `right`, `none` (no icon in the header, the name stays) |
| `header_align` | `start` | `start`, `center`, `end`: where icon and name sit in the header line |
| `orientation` | `horizontal` | `horizontal`, `vertical` |
| `direction` | `ltr` | `ltr`, `rtl` |
| `length` | 0 | Bar length in px (0 = full width; vertical default 160), or a percent text such as `"80%"` of the card width (horizontal only, 1 to 100). Scale labels at the bar ends keep room, see [Scale](appearance.md#scale) |
| `thickness` | 48 | Bar thickness in px (12 to 200), or a theme variable `var(--name)` / `var(--name, 40px)`. The px of the fallback counts for the checks (no fallback: 48); the card derives its sizes from the variable. Anything else warns and takes the default |
| `handle_size` | 40 | Handle size in px (8 to 200), or a theme variable as for `thickness` (`var(--name, 40px)`) |
| `handle_shape` | `round` | `round`, `oval`, `square`, `none` (only the text or icon, no control, see [Handle without shape](appearance.md#handle-without-shape)) |
| `handle_position` | `flex` | `flex`, `fixed`, `switch`, `start`, `mid`, `end` |
| `fixed_position` | 50 | Position in % for `fixed` |
| `handle_content` | `icon` (`text` in `value`, `counter`, `timer`, `clock`) | `icon`, `position`, `text`, `none` |
| `border_width` | 0 | Bar border in px |
| `border_radius` | auto | Bar corner radius in px |
| `card_frame` | `true` | `false`: card without border, shadow and background (padding stays), see [Card frame](appearance.md#card-frame) |
| `animation` | `slide` | `none`, `slide`, `fade`, `pulse`, `shimmer` |
| `bar_color`, `fill_color`, `handle_color`, `text_color`, `border_color` | theme | CSS colors |
| `bar_state_color` | `false` | `true` colors the whole bar in the color of the current state (`states[].color`), see [State color](appearance.md#state-color) |
| `bar_fill_rounded` | `false` | `true` rounds the value end of the fill like the bar; not with `bar.origin`, `bar.segments`, `stickshift`, see [Rounded fill](appearance.md#rounded-fill) |
| `bar_track_from_fill` | `false` | `true` gives the track a share of the active color; ignored with `bar_color`, `styles` `bar-color` or `bar_state_color`; on `double:` the track follows each side's `color`, not its `gradient` (warning), see [Track from the fill color](appearance.md#track-from-the-fill-color) |
| `thresholds` | none | List of `{ from, color, text_color }`: bar color and text color by value range (value mode or `bar.entity`, not with `stickshift`); a `color` or `text_color` that CSS rejects (such as `red 50%`) warns and paints nothing, see [Threshold colors](appearance.md#threshold-colors) |
| `styles` | none | Map of CSS variables, see [Styling](appearance.md#styling) |
| `tap_action`, `double_tap_action`, `hold_action` | by mode | HA actions plus `cycle`, `cycle_back` |
| `switches` | none | `start`, `mid`, `end`, each with `entity`, `icon`, `name`, `states`, actions, see [Switch states](#switch-states-and-handle-zones) |
| `handle_zones` | none | `start`, `mid`, `end`, each with own actions, `entity`, `icon`, `states` for the handle |
| `text` | defaults | Font size and color per text area, see [Text appearance](appearance.md#text-appearance) |
| `scale` | none | Tick marks and labels, each inside or outside the bar, see [Scale](appearance.md#scale) |
| `target` | none | Second, read-only value as a mark on the bar (mode `value` only), see [Target marker](appearance.md#target-marker) |
| `double` | none | Two entities as two bars on one bar with a movable zero point, display only (mode `value` only), the card's own `entity` is optional, see [Double bar](appearance.md#double-bar) |

A `cover` entity runs in the `value` mode without further options: drag sets the position, tap toggles, hold stops, see [Covers](modes.md#covers).

`call-service` (with `service` / `service_data`) is accepted as a deprecated alias of `perform-action` and may be removed in a later version.

## Log scale (`bar.scale`)

`bar.scale: log` maps the value logarithmically onto the bar: every power of ten gets the same length. For a range over several decades, such as the charging power of a wallbox from 1 kW to 150 kW, 1 kW, 10 kW and 100 kW stand evenly apart.

```yaml
type: custom:slabton-card
entity: sensor.wallbox_power
mode: value
name: Charging power
bar:
  scale: log
  min: 1000
  max: 150000
  unit: W
  decimals: 0
```

- Values: `linear` (default) or `log`. `bar.scale` is not the top-level `scale:` block: `bar.scale` sets how a value maps onto the bar, `scale:` draws the tick marks and labels. Both can be used together.
- `log` needs a `min` above 0 in the card config; the range an entity brings does not count. Otherwise the card warns in the console and stays linear.
- Below `min` the bar runs linearly over its first 5 %: 0 is the empty bar at the start, `min` sits at 5 %, and from `min` on the scale is logarithmic up to `max`. Values above `max` sit at the end. A drag into the first 5 % gives `min`; 0 cannot be set by dragging.
- Fill, handle, arrow keys, `target` marker, `bar.gradient` and `bar.segments` follow the log scale. `thresholds` colors follow the value, not the position.
- `scale:` on a log bar: a tick at `min`, at every power of ten between, and at `max`. `scale.labels` works as usual; `scale.ticks` is ignored with a warning.
- Arrow keys without `step`: 1 % of the bar length per press, the same distance on screen at every value. With `step`, the step is used as usual.
- Not combined with `stickshift`, `bar.origin` other than the start, and the modes `traverse`, `rotary` and `rotifera` (a warning, linear). Outside the value mode the log scale needs `bar.entity`.
- `double:`: the scale is set per side, `double.start.scale` and `double.end.scale` (`linear` or `log`). A side without its own value takes `bar.scale`, so `bar.scale: log` keeps both sides logarithmic. Each side maps on its own `min` to `max`: 0 is an empty side, `min` sits at 5 % of its half. `double.zero` may be moved. A logarithmic side needs a `min` above 0 in its config; otherwise the card warns (the key of the side is named) and only that side is linear. An invalid `scale` value warns and is linear.

```yaml
type: custom:slabton-card
mode: value
double:
  zero: 30
  start:
    entity: sensor.ev_discharge_power
    min: 100
    max: 10000
    scale: log
    color: blue
  end:
    entity: sensor.ev_charge_power
    min: 0
    max: 150000
    scale: linear
    color: green
```
- Not in the visual editor (YAML only). The editor shows a note when `bar.scale: log` has no `min` above 0.

## Setting an attribute

With `mode: value` and a `bar.attribute` of the card's own entity, the bar can also **set** that attribute. Two attributes are known:

| Entity | `bar.attribute` | Service | Notes |
| --- | --- | --- | --- |
| `light.*` | `brightness` | `light.turn_on` with `brightness_pct`; `light.turn_off` at 0 % | 0 to 255 shown as whole percent; a light that is on never shows 0 % |
| `media_player.*` | `volume_level` | `media_player.volume_set` with `volume_level` | 0 to 1 shown as whole percent |

```yaml
type: custom:slabton-card
entity: light.living_room
mode: value
bar:
  attribute: brightness
```

- Unit `%`, range 0 to 100, step 1 and no decimals are the defaults; `min`, `max`, `step`, `unit` and `decimals` still override them. `min` and `max` must lie within 0 to 100, the range of the services: a value outside is limited to 0 or 100 with a console warning (before, `max: 500` sent `brightness_pct: 500` and Home Assistant rejected it). If that leaves `max` not greater than `min`, the card shows the configuration error.
- Drag the handle or use the arrow keys (1 % per press). The bar keeps the new value until the entity reports it, at most 10 s (also when it first reports the old value, as Zigbee lights do). A value that is next to the one you set and lies at or beyond it (seen from the old value) counts as reached, once the entity has moved: 1 point for a light, 5 for a player (many players move in steps of 0.05 and report 55 for the 53 you set). A value that stops short of the target (59 for 60, coming from 50) keeps your value pending until the 10 s timeout, so the handle stays on the target.
- **Off** shows an empty bar. Dragging a light switches it on at the chosen brightness; dragging it to 0 % calls `light.turn_off` instead of `light.turn_on` with `brightness_pct: 0`, which integrations handle differently. A player that is off cannot be dragged (many integrations refuse `volume_set` while off): a tap switches it on first.
- A tap runs `light.toggle` or `media_player.toggle`. A player that can only be switched on (no turn-off) calls `media_player.turn_on` while it is off. A player without turn-on and turn-off uses `media_player.media_play_pause`, and opens more-info when it has neither. A hold opens more-info. `tap_action`, `double_tap_action` and `hold_action` override this like everywhere else.
- The entity must support it: a light needs a dimming color mode (more than `onoff`), a player the volume-set feature. Otherwise the bar is read-only: an active entity without the attribute shows "–", a value it does report stays visible (the tap still works).
- `preset:` does not apply to a settable attribute: it is ignored with a console warning, the range stays 0 to 100 (`min` and `max` work as above).
- Only with an explicit `mode: value`. A light or player card in the `state` mode (the default) does not change, also with `bar.attribute`. Other attributes and a separate `bar.entity` stay read-only. Light groups and players with only relative volume steps are not covered.

## Switch states and handle zones

`switches.<slot>` (`start`, `mid`, `end`) can show the state of its own entity. Each entry in `states` has a `value` (the entity state), an `icon`, a `color` for the icon (CSS color or `var(--…)`) and an optional `label` that replaces `name` as the accessible label. Without a match (also `unavailable` / `unknown`) the switch keeps its `icon` and has no color.

```yaml
type: custom:slabton-card
entity: cover.living_room
name: Living room shutter
switches:
  end:
    entity: sensor.cover_living_room_mode
    icon: mdi:calendar-clock
    name: Auto / Stop
    tap_action:
      action: perform-action
      perform_action: script.cover_living_room_toggle_auto
    states:
      - { value: auto, icon: mdi:calendar-clock, color: green }
      - { value: heat_protection, icon: mdi:weather-sunny, color: orange }
      - { value: nap, icon: mdi:sleep, color: blue }
      - { value: "off", icon: mdi:power, color: grey, label: Auto off }
```

`handle_zones` splits the handle position into thirds: `start` below a third, `mid` up to two thirds, `end` above. This is the same in every mode. The position is the logical one, so with `direction: rtl` `start` is visually on the right. Each zone can have `tap_action`, `double_tap_action` and `hold_action` of its own (without an entry the card action or the mode default applies), plus `entity`, `icon` and `states` for the handle icon. A zone action runs on the zone `entity` if there is one. The zone `icon` and `states` need `handle_content: icon`; the icon color is not used for the warning icon.

```yaml
handle_content: icon
handle_zones:
  start:
    entity: sensor.cover_living_room_mode
    hold_action:
      action: perform-action
      perform_action: script.cover_living_room_pause_auto
    states:
      - { value: auto, icon: mdi:calendar-clock, color: green }
      - { value: "off", icon: mdi:power, color: grey }
```

## Unavailable entities

While the entity is `unavailable` or `unknown`, the handle shows a warning icon. The reason is in the tooltip and for
screen readers. The card is locked: a tap opens more-info, gestures and arrow keys do nothing.

- `allow_unavailable_actions: true` (modes `state`, `traverse`, `rotary` and `orbis`, default `false`) keeps tap, hold, double tap, drag and arrow
  keys active. Lock mode stays locked on purpose; other modes ignore the option with a warning.
- The lock covers `cycle`, `cycle_back` and `toggle` on the main entity. A `perform-action` you configure yourself is
  not blocked, even when it targets the main entity.
- With the option on, a tap on a toggle entity (`switch`, `light`, ...) in an unknown state sends `off` first (the
  first state of the cycle). A `select` without its option list sends nothing.
- The handle stays focusable while locked (`aria-disabled="true"`) so Enter / Space can open more-info.
- Template entities: keep `availability` independent of optional helper entities. A missing helper locks the card.

## Size in sections view

The card takes 6 columns horizontal (3 vertical; a vertical card with a wider handle takes more, for example 4 for `handle_size: 120`) and sets no fixed number of rows: the height follows the content
(`rows: "auto"`). Older dashboards may still fix the height and must drop it:

- `card_mod` with a fixed height, for example `ha-card { height: 122px; }`: remove it. A fixed height cuts off
  content that grows (labels, ticks, a larger handle).
- `grid_options: rows: <number>` in the card config: remove it for the same reason.
- `grid_options: columns: ...` (and the other keys) still override the card's defaults, key by key. Use it to widen the
  card, for example `columns: 12` for the full width.

## Stickshift actions

With [`stickshift:`](modes.md#stickshift) every entry of `states` can have its own `tap_action`, `double_tap_action` and
`hold_action`. They use the same action syntax as the card, and an action can name its own `entity`, independent of the main entity
(the same way as for the handle zones above):

```yaml
type: custom:slabton-card
entity: input_select.charge_mode
stickshift: true
states:
  - { value: "Stop", icon: mdi:stop }
  - value: "Auto"
    icon: mdi:flash-auto
    tap_action: { action: toggle, entity: switch.charger }
  - value: "Boost"
    icon: mdi:flash
    hold_action: { action: more-info, entity: sensor.charger_power }
```

The `tap_action` of a point runs after the state change that lands on it (tap on the point, drag, arrow key). A tap on the active
point runs only its action; double tap and hold only work on the active point and never change the state. Without
`stickshift:` these keys of a state are ignored.

A point can also show the state of an entity of its own, like a handle zone: give the state an `entity` and a `states` list
(`value`, `icon`, `color`, `text`). Icon, color and text of the matching entry replace those of the point, and the handle
shows them while the point is active. The `entity` of a state only feeds this display: an action acts on the main entity unless it names
its own `entity`. The `hold_action` below toggles a flag, the point shows whether it is on:

```yaml
states:
  - value: "Auto"
    icon: mdi:solar-power
    entity: select.charge_min
    states:
      - { value: "pv", icon: mdi:solar-power, color: green }
      - { value: "min", icon: mdi:solar-power-variant-outline, color: orange }
    hold_action: { action: perform-action, perform_action: script.toggle_charge_min }
```
