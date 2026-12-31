---
title: slABton
---

# ![slABton](assets/heading-light.svg#only-light)![slABton](assets/heading-dark.svg#only-dark)

[![CI](https://github.com/arboeh/slABton/actions/workflows/ci.yml/badge.svg)](https://github.com/arboeh/slABton/actions/workflows/ci.yml)
[![CodeQL](https://github.com/arboeh/slABton/actions/workflows/dynamic/github-code-scanning/codeql/badge.svg)](https://github.com/arboeh/slABton/security/code-scanning)
[![codecov](https://codecov.io/gh/arboeh/slABton/graph/badge.svg)](https://codecov.io/gh/arboeh/slABton)
[![HACS](https://github.com/arboeh/slABton/actions/workflows/hacs.yml/badge.svg)](https://github.com/arboeh/slABton/actions/workflows/hacs.yml)
[![Release](https://img.shields.io/github/v/release/arboeh/slABton)](https://github.com/arboeh/slABton/releases)
[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue.svg)](https://github.com/arboeh/slABton/blob/main/LICENSE)

Slider button bar card for Home Assistant: a bar with a movable handle button.
Switch through several states, swipe to lock / unlock, or show a value.

<video autoplay loop muted playsinline poster="assets/promo/slabton-promo-poster.png" style="width: 100%; border-radius: 8px; margin: 1.5rem 0;">
  <source src="assets/promo/slabton-promo.webm" type="video/webm">
  <source src="assets/promo/slabton-promo.mp4" type="video/mp4">
</video>

## Rotaryshift

A dial for any option list: a big round handle with the options around it. Slide or tap the long arm for the next option, the short arm for the previous one; the long arm shows the active option.

![Rotaryshift](assets/shots/rotaryshift-light.png#only-light)![Rotaryshift](assets/shots/rotaryshift-dark.png#only-dark)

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

A rotaryshift with a cross: along the bar it is the dial, two more arms across the bar switch between levels, each level with its own select. Up to ten levels sit on a ring round the handle; the active one stands on the cross arm, the others show their icon or name. A tap on a level or on a dial option selects it.

![Rotiferashift](assets/shots/rotiferashift-light.png#only-light)![Rotiferashift](assets/shots/rotiferashift-dark.png#only-dark)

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

A dial of levels with a fixed ring of buttons: turn the handle to the next level, and the ring shows that level's items (switches, lights, cameras). A tap switches a switch or light, a tap on another item opens its more-info. See [Mode planum](modes.md#mode-planum).

![Planumshift](assets/shots/planumshift-light.png#only-light)![Planumshift](assets/shots/planumshift-dark.png#only-dark)

```yaml
type: custom:slabton-card
mode: planum
name: Cameras
levels:
  - name: all
    icon: mdi:view-grid
    items:
      - { entity: input_boolean.audio_detection, icon: mdi:ear-hearing, icon_off: mdi:ear-hearing-off }
  - name: garden
    icon: mdi:flower
    hold_action: { action: more-info, entity: camera.garden }
    items:
      - { entity: switch.garden_cam_detect, icon: mdi:motion-sensor, icon_off: mdi:motion-sensor-off }
      - { entity: camera.garden, icon: mdi:video }
```

## Orbisshift

A round handle with a full ring, one place for each option of a `select` or `input_select` (twelve at most). A tap on a place selects its option, a tap on the handle takes the next one, a double tap the previous one. See [Mode orbis](modes.md#mode-orbis).

![Orbisshift](assets/shots/orbisshift-light.png#only-light)![Orbisshift](assets/shots/orbisshift-dark.png#only-dark)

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

## Stickshift

A fixed gate with one point per state: tap a point and the entity jumps straight to that state.

![Stickshift](assets/shots/stickshift-light.png#only-light)![Stickshift](assets/shots/stickshift-dark.png#only-dark)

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

![Traverseshift](assets/shots/traverseshift-light.png#only-light)![Traverseshift](assets/shots/traverseshift-dark.png#only-dark)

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

## Features

- Handle shapes: round (default), oval, square
- Handle position: `flex` (follows value), `fixed`, `switch`, `start`, `mid`, `end`
- Horizontal and vertical, `ltr` and `rtl`
- Modes: `rotary` (Rotaryshift: a dial that steps through the options of a `select`), `rotifera` (Rotiferashift: a rotaryshift with a cross that switches between up to ten levels on a ring, each with its own `select`), Stickshift (`stickshift:`, see above), `traverse` (Traverseshift: a cross of four arms, each with its own action), `state`, `lock`, `value` (presets thermometer, energy, soc), `counter`, `timer`, `clock` (digital and analog)
- Planumshift (`mode: planum`): a dial of up to eight levels, a fixed ring of ten buttons shows the items (switches, lights, cameras) of the active level
- Orbisshift (`mode: orbis`): a full ring with one place for each option of a `select` (twelve at most); tap a place to select it
- Analog clock: dial with hour, minute and second hand in the handle (`clock.display: analog`)
- Timer: Home Assistant `timer.*` or countdown to an `input_datetime` / `input_date`, pulse on expiry, time zones
- Text in the bar (`value_text.template`) with simple placeholders, no templates
- Bar value from a separate entity (`bar:`)
- Double bar (`double:`): two entities as two bars on one bar, meeting at a movable zero point (display only); each side linear or log (`double.start.scale`, `double.end.scale`)
- Threshold colors (`thresholds:`) by value range, rounded fill (`bar_fill_rounded`), tick labels with zero (`scale.labels`)
- Tick scale in the bar (`scale:`): ticks, position, size, color, labels; hourly ticks in clock mode
- Log scale (`bar.scale: log`): a logarithmic bar for ranges over several decades, such as charging power from 1 W to 150 kW
- Value mode on `input_number` / `number`: drag or arrow keys set the value (`step`, `drag: false`)
- Font size and color of the texts (`text:`)
- English and German texts, language follows Home Assistant
- Tap, double tap and hold actions
- Icon per state, position number or text in the handle
- Optional separate switches at start, mid, end
- Switches show the state of their own entity: icon and icon color per state (`switches.<slot>.states`)
- Handle zones (`handle_zones`): own actions and own handle icon at start, mid and end
- Stickshift (`stickshift:`): fixed gate with one clickable point per state, optional own action per point
- Material 3 look: tonal track, filled handle with an icon that stays readable on any color, hover, focus and press state layers
- Timer actions (`timer.start_action`, `timer.end_action`) and swipe to start or stop a timer
- Header and header icon
- Animations: `none`, `slide`, `fade`, `pulse`, `shimmer` (respects reduced motion)
- Theme aware, colors and CSS variables overridable
- Balance: `bar.origin` fills the bar from the center or a number (balance, power against feed-in)
- Segmented bar (`bar.segments`): slats or level-meter segments, whole segments active or inactive
- Volume and light: set media player volume and light brightness from the bar (`bar.attribute`)
- Media keys: stickshift with previous / next track, stop, pause and play for a `media_player.*`
- Charge flow (`bar.charging_entity`): a light band runs over the fill while the battery charges or discharges
- Target marker (`target:`): a second value as a read-only mark on the bar
- Actions on the value text (`value_text.tap_action` and co.) when the text stands outside the bar
- Visual editor
