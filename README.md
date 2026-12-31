<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/heading-dark.svg">
  <img alt="slABton" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/heading-light.svg" height="40">
</picture>

[![CI](https://github.com/arboeh/slABton/actions/workflows/ci.yml/badge.svg)](https://github.com/arboeh/slABton/actions/workflows/ci.yml)
[![CodeQL](https://github.com/arboeh/slABton/actions/workflows/dynamic/github-code-scanning/codeql/badge.svg)](https://github.com/arboeh/slABton/security/code-scanning)
[![codecov](https://codecov.io/gh/arboeh/slABton/graph/badge.svg)](https://codecov.io/gh/arboeh/slABton)
[![Docs](https://github.com/arboeh/slABton/actions/workflows/docs.yml/badge.svg)](https://slabton.de)
[![HACS](https://github.com/arboeh/slABton/actions/workflows/hacs.yml/badge.svg)](https://github.com/arboeh/slABton/actions/workflows/hacs.yml)
[![Release](https://img.shields.io/github/v/release/arboeh/slABton)](https://github.com/arboeh/slABton/releases)
[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue.svg)](LICENSE)

**English** | [Deutsch](README.de.md)

Slider button bar card for Home Assistant: a bar with a movable handle button.
Switch through several states, swipe to lock / unlock, or show a value.

**[Documentation](https://slabton.de)** · **[Live demo](https://slabton.de/demo/)**

**Install:** search for **slABton** in HACS ([details](#installation)).

![slABton promo video](https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/promo/slabton-promo.gif)

## Rotaryshift

A dial for any option list: a big round handle with the options around it. Slide or tap the long arm for the next option, the short arm for the previous one; the long arm shows the active option. A tap on the mark of an option on the dial selects it directly (from `handle_size: 80`; `direct_select: false` turns it off).

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/rotaryshift-dark.png">
  <img alt="Rotaryshift" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/rotaryshift-light.png" width="720">
</picture>

```yaml
type: custom:slabton-card
mode: rotary
entity: input_select.heating_mode
name: Heating mode
rotaryshift:
  direction: right
  sign: led
```

## Rotiferashift

A rotaryshift with a cross: along the bar it is the dial, two more arms across the bar switch between levels, each level with its own select. Up to ten levels sit on a ring round the handle; the active one stands on the cross arm, the others show their icon or name. The ring turns, and a tap on a level or on a mark of the dial selects it directly. `level_values: show` puts the value of each level next to its place on the ring, `rotiferashift.ring_width` widens the ring, and `remember_level: true` shows the level chosen last after a reload.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/rotiferashift-dark.png">
  <img alt="Rotiferashift" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/rotiferashift-light.png" width="720">
</picture>

```yaml
type: custom:slabton-card
mode: rotifera
name: Heating
start_level: 1
handle_size: 130
levels:
  - name: Sound
    entity: select.heating_sound
  - name: Default
    entity: input_select.heating_mode
  - name: Settings
    entity: select.heating_settings
rotiferashift:
  sign: led
```

## Planumshift

A dial of levels with a fixed ring of buttons: turn the handle to the next level, and the ring round it shows that level's items (switches, lights, cameras). A tap switches a switch or light, a tap on another item opens its more-info. Rules (`states:`) colour an item or a level by its state, and a fan of pieces round the middle of the handle marks the levels that need attention.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/planumshift-dark.png">
  <img alt="Planumshift with the camera controls of one level on the ring" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/planumshift-light.png" width="480">
</picture>

The picture shows the camera card of a real dashboard, with made-up entities: one level for all cameras, then one level per camera.

```yaml
type: custom:slabton-card
mode: planum
name: Cameras
planumshift:
  show: text
levels:
  - name: all
    icon: mdi:view-grid
    items:
      - { entities: [switch.lawn_cam_detect, switch.lawn_cam_motion], name: Lawn, icon: mdi:grass, icon_off: mdi:eye-off }
      - { entity: input_boolean.audio_detection, name: Sounds, icon: mdi:ear-hearing, icon_off: mdi:ear-hearing-off }
  - name: garden
    icon: mdi:flower
    hold_action: { action: more-info, entity: camera.garden }
    items:
      - entity: switch.garden_cam_armed
        icon: mdi:shield-check
        icon_off: mdi:shield-off
        tap_action:
          action: perform-action
          perform_action: script.camera_privacy
          data: { camera: garden }
      - { entity: switch.garden_cam_detect, icon: mdi:motion-sensor, icon_off: mdi:motion-sensor-off }
      - null
      - { entity: camera.garden, icon: mdi:video }
styles:
  ring-opacity: "0.4"
```

The full card with five levels is the example **Planumshift** in the [demo](https://slabton.de/demo/). The picture shows the level `lawn`: its `color` paints handle and ring, and the red fan points to the level `door`, which has an alarm. Colors for all buttons at once come from `styles:`, see [Planumshift ring](docs/appearance.md#planumshift-ring).

## Orbisshift

A round handle with a full ring, one place for each option of a `select` or `input_select` (twelve at most); the places share the whole circle. A tap on a place selects its option, a tap on the handle takes the next one and a double tap the previous one. An LED on the handle points at the active option; holding the handle runs a hold action (more-info by default). `orbis.states` gives options their own colour, icon or animation.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/orbisshift-dark.png">
  <img alt="Orbisshift with the scenes of a living room on a full ring" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/orbisshift-light.png" width="480">
</picture>

```yaml
type: custom:slabton-card
mode: orbis
entity: input_select.scene
name: Scene
orbis:
  direction: right
  labels: { Off: Out }
  states:
    Eco: { color: green, icon: mdi:leaf }
```

All options, rules and hold actions: [Mode orbis](docs/modes.md#mode-orbis).

## Stickshift

A fixed gate with one point per state: tap a point and the entity jumps straight to that state.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/stickshift-dark.png">
  <img alt="Stickshift" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/stickshift-light.png" width="720">
</picture>

```yaml
type: custom:slabton-card
entity: input_select.heating_mode
stickshift: true
states:
  - { value: "Off", icon: mdi:power }
  - { value: "Auto", icon: mdi:calendar-clock }
  - { value: "On", icon: mdi:fire }
```

## Traverseshift

A cross of four arms around a handle: slide the handle towards an arm or tap the arm and its action runs, the handle falls back to the middle.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/traverseshift-dark.png">
  <img alt="Traverseshift" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/traverseshift-light.png" width="720">
</picture>

```yaml
type: custom:slabton-card
mode: traverse
name: Ceiling light
handle_size: 56
thickness: 32
traverseshift:
  arms: icon
  up:
    icon: mdi:plus
    tap_action: { action: perform-action, perform_action: light.turn_on, target: { entity_id: light.ceiling }, data: { brightness_step_pct: 10 } }
  down:
    icon: mdi:minus
    tap_action: { action: perform-action, perform_action: light.turn_on, target: { entity_id: light.ceiling }, data: { brightness_step_pct: -10 } }
  left:
    icon: mdi:lightbulb-off
    tap_action: { action: perform-action, perform_action: light.turn_off, target: { entity_id: light.ceiling } }
  right:
    icon: mdi:lightbulb-on
    tap_action: { action: perform-action, perform_action: light.turn_on, target: { entity_id: light.ceiling } }
```

## Gallery

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/state-dark.png">
  <img alt="State mode" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/state-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/clock-analog-dark.png">
  <img alt="Analog clock" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/clock-analog-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/value-scale-dark.png">
  <img alt="Value with scale" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/value-scale-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/switch-states-dark.png">
  <img alt="Switch with state icon" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/switch-states-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/handle-zones-dark.png">
  <img alt="Handle zone icon" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/handle-zones-light.png" width="480">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/soc-bar-dark.png">
  <img alt="Battery bar without handle, with charge flow and target mark" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/soc-bar-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/power-bar-dark.png">
  <img alt="Power bar without card frame" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/power-bar-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/cover-segments-dark.png">
  <img alt="Cover with a segmented bar" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/cover-segments-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/charge-mode-dark.png">
  <img alt="Charge mode as stickshift with scale" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/charge-mode-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/balance-dark.png">
  <img alt="Balance, fill from the center" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/balance-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/volume-dark.png">
  <img alt="Volume of a media player" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/volume-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/light-dark.png">
  <img alt="Light brightness" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/light-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/media-keys-dark.png">
  <img alt="Media keys of a player" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/media-keys-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/double-bar-dark.png">
  <img alt="Double bar: two entities on one bar, zero point moved" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/double-bar-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/log-scale-dark.png">
  <img alt="Logarithmic bar from 1 kW to 150 kW" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/log-scale-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/double-log-dark.png">
  <img alt="Double bar with a logarithmic side" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/double-log-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/rotiferashift-icons-dark.png">
  <img alt="Rotiferashift with six levels and level icons" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/rotiferashift-icons-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/scale-labels-dark.png">
  <img alt="Scale with labels at the ends and the zero point" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/scale-labels-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/thresholds-dark.png">
  <img alt="Bar colored by value range" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/thresholds-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/round-fill-dark.png">
  <img alt="Rounded fill" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/round-fill-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/gradient-temperature-dark.png">
  <img alt="Gradient fill from blue through green to red" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/gradient-temperature-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/gradient-battery-dark.png">
  <img alt="Segmented battery bar with a gradient" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/gradient-battery-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/thresholds-text-dark.png">
  <img alt="Threshold colors with the value text outside" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/thresholds-text-light.png" width="480">
</picture>

The new gallery cards are presets in the [live demo](https://slabton.de/demo/). The battery bar:

```yaml
type: custom:slabton-card
entity: sensor.car_battery
mode: value
name: Battery
header_align: center
header_icon_position: none
thickness: 42
handle_shape: none
handle_content: none
value_text: { template: "{value}" }
fill_color: "#4caf50"
border_radius: 12
decimals: 0
unit: "%"
bar:
  charging_entity: sensor.car_charging_state
target:
  entity: sensor.car_charge_limit
  placement: center
```

## Features

- Modes: `rotary` (Rotaryshift: a dial that steps through the options of a `select`), `rotifera` (Rotiferashift: a rotaryshift with a cross that switches between up to ten levels on a ring, each with its own `select`), `planum` (Planumshift: a dial of up to eight levels with a fixed ring of buttons for the items of the active level), `orbis` (Orbisshift: a handle with a full ring, one place per option of a `select`, twelve at most), Stickshift (`stickshift:`, see above), `traverse` (Traverseshift: a cross of four arms, each with its own action), `state`, `lock`, `value` (presets thermometer, energy, soc), `counter`, `timer`, `clock` (digital and analog)
- Log scale (`bar.scale: log`): a logarithmic bar for ranges over several decades, such as charging power from 1 W to 150 kW
- Rules (`states:`) on planumshift items and levels and on rotiferashift levels: colour, icon and pulse or blink by state; a fan of alarm pieces in the handle of the planumshift; hover texts on places that show only an icon
- Handle shapes and positions; horizontal and vertical, `ltr` and `rtl`
- Drag, tap, double tap and hold actions; arrow keys for `input_number` / `number` / `cover`
- Text in the bar with simple placeholders (no templates), tick scale with labels, inside or outside the bar
- Double bar (`double:`): two entities as two bars on one bar, meeting at a movable zero point (display only); each side linear or log (`double.start.scale`, `double.end.scale`)
- Threshold colors (`thresholds:`) by value range, rounded fill (`bar_fill_rounded`), tick labels with zero (`scale.labels`)
- Covers (`cover.*`): drag sets the position, tap opens or closes, hold stops, travel is shown live
- Bar value from an entity attribute (`bar.attribute`), for example cover position or climate temperature
- Switches show the state of their own entity (icon and icon color per state, `switches.<slot>.states`); the handle has its own actions and icon per zone (`handle_zones`)
- Stickshift (`stickshift:`): a fixed gate with one clickable point per state, a tap jumps straight to a state, optional own action per point
- Material 3 look: tonal track, filled handle with an icon that stays readable on any color, hover, focus and press state layers
- Timer actions (`timer.start_action`, `timer.end_action`) and swipe to start or stop a timer
- Colors, font sizes and CSS variables; theme aware; respects reduced motion
- Set light brightness and media player volume from the bar (`mode: value` with `bar.attribute: brightness` or `volume_level`): drag the handle, tap toggles
- Quick start in the visual editor: pick a tile with a live preview (clock, timer, lock, thermometer, thermostat, shutter, balance, volume, light, player, battery, gradient, thresholds, power, double bar, traverseshift, rotaryshift, rotiferashift, planumshift, orbisshift), answer one question, done; the result is a normal config
- Segmented bar (`bar.segments`): the bar as slats or level-meter segments, whole segments active or inactive
- Balance: `bar.origin` fills the bar from the center or a number (balance, power against feed-in)
- Media keys: stickshift with previous / next track, stop, pause and play for a `media_player.*`
- Charge flow (`bar.charging_entity`): a light band runs over the fill while the battery charges or discharges
- Target marker (`target:`): a second value as a read-only mark on the bar
- Actions on the value text (`value_text.tap_action` and co.) when the text stands outside the bar; one `value_text:` block for the value text of a bar and of each side of `double:`
- English and German texts, visual editor with the core options (all other options in YAML, see [Configuration](https://slabton.de/configuration/))

## Installation

### HACS

[![Open this repository in HACS](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=arboeh&repository=slABton&category=plugin)

1. Open HACS and search for **slABton**.
2. Download **slABton**, reload the browser.

Fallback if the search does not find it: HACS, three-dot menu, **Custom repositories**, add
`https://github.com/arboeh/slABton`, type **Dashboard**, then install as above.

### Manual

1. Copy `dist/slabton.js` to `/config/www/slabton.js`.
2. Add a dashboard resource: URL `/local/slabton.js`, type **JavaScript module**.

## Quick start

```yaml
type: custom:slabton-card
entity: input_select.heating_mode
```

The mode follows the entity domain: `lock` / `alarm_control_panel` give `lock`, `sensor` / `number` /
`input_number` give `value`, `counter` gives `counter`, `timer` gives `timer`, everything else gives `state`.
`input_datetime` / `input_date`, `clock`, `rotary`, `rotifera`, `planum` and `orbis` need an explicit `mode:`.

Switch with its own entity, an icon and color per state, and a script as `tap_action`:

```yaml
type: custom:slabton-card
entity: cover.living_room
switches:
  end:
    entity: sensor.cover_living_room_mode
    icon: mdi:calendar-clock
    tap_action:
      action: perform-action
      perform_action: script.cover_living_room_toggle_auto
    states:
      - { value: auto, icon: mdi:calendar-clock, color: green }
      - { value: heat_protection, icon: mdi:weather-sunny, color: orange }
      - { value: "off", icon: mdi:power, color: grey }
```

All options, examples and screenshots are on the website:

- [Configuration](https://slabton.de/configuration/): general options
- [Modes](https://slabton.de/modes/): state, lock, value, counter, timer, clock, traverse, rotary, rotifera, planum, orbis
- [Appearance](https://slabton.de/appearance/): bar value, placeholders, text, scale, header, styling
- [Reference](https://slabton.de/reference/): languages, reserved names, development, roadmap

Swipe to lock / unlock is a convenience gesture, **not a security boundary**. See [SECURITY.md](SECURITY.md).

## Development

```bash
npm install
npm run lint
npm test
npm run build
```

`dist/slabton.js` is the only release file. The website sources are in `docs/` and `docs-de/` (Zensical);
see the [reference](https://slabton.de/reference/) for the source layout and how to add a language.

## License

[GNU Affero General Public License v3.0 only](LICENSE) (AGPL-3.0-only). Versions up to 1.8.0 stay available under the [Mozilla Public License 2.0](https://www.mozilla.org/MPL/2.0/) (MPL-2.0).

Name and logo: do not use the name *slABton* or the AB logo for your own products or forks; rename forks. Naming the project to show where the code comes from is allowed.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/logo-dark.svg">
  <img alt="AB logo" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/logo-light.svg" height="64">
</picture>
