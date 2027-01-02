# Modes

In every mode the bar and the handle follow Material 3: tonal track, fill and handle in the state color (primary color without
one), icon and text in a matching light or dark color, level 1 shadow and state layers on hover, focus and press. A long
handle text (value, timer, clock) shrinks to fit the handle. Colors you set win; the details and the way back to the
former look are in [Appearance](appearance.md#material-3-look).

## Overview

The shift modes first, then the rest.

| Mode | What it does |
| --- | --- |
| [`rotary`](#mode-rotary) | Rotaryshift: a dial that steps through the options of a `select` |
| [`rotifera`](#mode-rotifera) | Rotiferashift: a dial with a cross, switches between levels, each with its own `select` |
| [`planum`](#mode-planum) | Planumshift: a dial of levels, a fixed ring of buttons shows the items of the active level |
| [`orbis`](#mode-orbis) | Orbisshift: a handle with a full ring, one place for each option of a `select` (twelve at most) |
| [Stickshift](#stickshift) | a fixed gate with one point per state (`stickshift: true` in mode `state`) |
| [`traverse`](#mode-traverse) | Traverseshift: a cross of four arms, each with its own action |
| [`state`](#mode-state) | cycle through the states of an entity |
| [`lock`](#mode-lock) | swipe to lock and unlock |
| [`value`](#mode-value) | show and set a value, also on a logarithmic scale (`bar.scale: log`) |
| [`counter`](#mode-counter) | count up and down |
| [`timer`](#mode-timer) | a timer or a countdown |
| [`clock`](#mode-clock) | digital and analog clock |

## Mode `state`

![state mode](assets/shots/state-light.png#only-light)
![state mode](assets/shots/state-dark.png#only-dark)

![state mode with oval handle](assets/shots/state-overhang-light.png#only-light)
![state mode with oval handle](assets/shots/state-overhang-dark.png#only-dark)

Click cycles through the states. Hold opens more-info (with `hold_reverse: true` it steps back instead). Dragging snaps to the nearest state.
States come from `states:`, else from the entity (`options`, `hvac_modes`), else `off` / `on`.

```yaml
type: custom:slabton-card
entity: input_select.heating_mode
name: Heating
states:
  - { value: "Off", icon: mdi:power }
  - { value: "Auto", icon: mdi:calendar-clock }
  - { value: "On", icon: mdi:fire }
  - { value: "Idle", icon: mdi:sleep }
hold_reverse: true
```

Oval handle; the handle stays inside the bar:

```yaml
type: custom:slabton-card
entity: input_select.heating_mode
handle_shape: oval
```

Color the whole bar in the color of the current state with `bar_state_color: true`, see [State color](appearance.md#state-color).

| Option | Default | Description |
| --- | --- | --- |
| `states` | from entity | List of `value`, `label`, `icon`, `text`, `color` |
| `hold_reverse` | `false` | Hold steps backwards |
| `drag` | `true` | Allow dragging (only with `handle_position: flex`) |

![state mode, vertical](assets/shots/state-vertical-light.png#only-light)
![state mode, vertical](assets/shots/state-vertical-dark.png#only-dark)

![separate switches at start, mid and end](assets/shots/switches-light.png#only-light)
![separate switches at start, mid and end](assets/shots/switches-dark.png#only-dark)

Switches can show the state of their entity with `states`, the handle can have actions and an icon per zone with `handle_zones`: see [Switch states and handle zones](configuration.md#switch-states-and-handle-zones).

> A light or a media player in the `state` mode only shows and toggles. To set brightness or volume with the bar, use `mode: value` together with `bar.attribute`, see [Setting an attribute](configuration.md#setting-an-attribute).

### Stickshift

`stickshift:` replaces the bar with a fixed gate (the bar itself, its fill and border are not drawn) with one directly clickable point per state (like the gear gate of
an automatic stickshift): `O---O---O---O`. The points sit evenly spread behind the handle, the handle rests on the
point of the active state. Tap any point to jump straight to its state (0 to 3 without passing 1 and 2); dragging
the handle snaps to a point as before. Every state can also run an action of its own, independent of the main entity.

```yaml
type: custom:slabton-card
entity: input_select.heating_mode
name: Heating
stickshift: true
states:
  - { value: "Off", icon: mdi:power }
  - { value: "Auto", icon: mdi:calendar-clock }
  - value: "On"
    icon: mdi:fire
    tap_action:
      action: perform-action
      perform_action: script.turn_on
      target: { entity_id: script.boost }
  - { value: "Idle", icon: mdi:sleep }
```

`stickshift: true` uses the defaults; a map turns it on by its presence (`enabled: false` switches it off again).
Only the `state` mode supports it; anywhere else it is ignored with a console warning, as it is with
`bar.attribute` on the main entity, with a single configured state, and `handle_position` other than `flex` is
set back to `flex`. The visual editor has no stickshift option; set it in YAML.

| Option | Default | Description |
| --- | --- | --- |
| `shape` | `round` | Shape of the points: `round`, `oval`, `square` |
| `point_size` | 80 % of `handle_size` | Point size in px (8 up to `handle_size`, never larger than the handle) |
| `point_opacity` | `0.55` | Strength of the tone of an inactive point (0 to 1): text color over the card color, with a soft outline. Icon and text stay fully visible. Hover and focus add a light overlay instead. Before 1.3.0 it dimmed the frame and the background |
| `active_color` | state `color` | Fill of the handle on the active point (CSS color); its icon and text turn light or dark to match. Without a color the handle is filled with the primary color. With `handle_color` set, that color wins and the icon keeps the state color |
| `gate` | thin line | Drawn only between the points, from one point edge to the next. `false` hides it, or a map: `visible` (`true`), `size` in px (`4`, 1 to 40), `color`. Fixed style: no state color, no progress fill |

Inactive points show what the handle shows at that state: the `icon`, else `text`, `label` or the `value`,
in the state's `color`. Points are real buttons with the `label` (else the `value`) as accessible name; the active
one carries `aria-current`.

Actions per state (`tap_action`, `double_tap_action`, `hold_action`, each with an optional own `entity` like
the [handle zones](configuration.md#switch-states-and-handle-zones)):

- Tap on an inactive point: state change first, then the `tap_action` of that point. Dragging the handle onto a
  point or an arrow key that lands on it does the same.
- Tap on the active point (the handle): only its `tap_action`, no state change. Without one the card action
  or the mode default (cycle) applies.
- Double tap and hold run the `double_tap_action` / `hold_action` of the active point only (the handle), without changing the state.
  On an inactive point a long press is just a tap: it selects the state.
- Arrow keys step as before; Enter and Space select the focused point.

With many states the points can overlap on a short bar; the card warns when `length` is too small for the points
(`states` listed in the config). Colors and CSS variables: [Appearance](appearance.md#stickshift).

### Media keys

A stickshift on a `media_player` without `states:` shows the media keys instead of off / on. Only the keys the player supports are drawn (from its `supported_features`):

| Key | Service | Active when the player is |
| --- | --- | --- |
| Previous track | `media_player.media_previous_track` | never (action point) |
| Stop | `media_player.media_stop` | `idle`, `standby`, `off`, `on` |
| Pause | `media_player.media_pause` | `paused` |
| Play | `media_player.media_play` | `playing`, `buffering` |
| Next track | `media_player.media_next_track` | never (action point) |

- Previous and next track are action points: a tap, or a drag released over them, calls the service and lights the point up. The handle does not move, no state is set, and a drag does not snap to them.
- A tap on the active key does nothing by default; a `tap_action` of the card replaces that.
- A player in another state (for example `unknown`) has no active key; the handle rests on the first state key, never on previous track.
- A player that supports only previous and next track shows no points. The position number (`handle_content: position`) counts the action points too: pause shows 3 of 5.
- Configured `states:` win. Without `stickshift` a player keeps off / on.
- The quick start tile **Player** sets `mode: state` and `stickshift: true`.

## Mode `lock`

![lock mode](assets/shots/lock-light.png#only-light)
![lock mode](assets/shots/lock-dark.png#only-dark)

Swipe the handle across the bar to unlock or lock.

```yaml
type: custom:slabton-card
entity: alarm_control_panel.house
mode: lock
arm_service: alarm_arm_home
swipe_threshold: 85
```

| Option | Default | Description |
| --- | --- | --- |
| `swipe_threshold` | 85 | Swipe distance in % (30 to 100) |
| `unlock_action`, `lock_action` | by domain | Override the called action |
| `arm_service` | `alarm_arm_away` | Arm service for alarm panels |

Alarm panels that require a code to arm or disarm are not supported: the swipe sends no
code and the service call fails (see the browser console). Codes must not be stored in the card config.

Arrow keys do not lock or unlock in this mode, so a stray key press cannot open a door.

Swipe to lock / unlock is a convenience gesture, **not a security boundary**.
Do not store alarm codes in the config. See [SECURITY.md](https://github.com/arboeh/slABton/blob/main/SECURITY.md).

## Mode `value`

![value mode, thermometer](assets/shots/value-light.png#only-light)
![value mode, thermometer](assets/shots/value-dark.png#only-dark)

The bar fills by value, the value shows in the handle. For `input_number` and `number` the handle can be dragged or moved with the arrow keys; the card calls `<domain>.set_value` on release, not while dragging. `sensor` stays read-only. With `bar.attribute` the bar of a light (`brightness`) or a media player (`volume_level`) can be set as well, only with `mode: value`, see [Setting an attribute](configuration.md#setting-an-attribute).

```yaml
type: custom:slabton-card
entity: sensor.living_room_temperature
mode: value
preset: thermometer
```

| Option | Default | Description |
| --- | --- | --- |
| `preset` | `none` | `thermometer` (-10 to 40, °C), `energy` (0 to 5000, W), `soc` (0 to 100, %) |
| `min`, `max` | preset or 0 / 100 | Value range. Without them, `input_number` / `number` use the entity's `min` / `max` attributes |
| `unit` | preset | Unit text |
| `decimals` | preset or 1 | Decimal places |
| `step` | entity `step` attribute | Step size (also `bar.step`), at least `1e-9` (a smaller value is ignored with a warning); without any step the value is only rounded to `decimals` |
| `drag` | `true` | Dragging and arrow keys for `input_number` / `number`. `false` turns them off. No dragging with `handle_position` other than `flex`, with a separate `bar.entity`, or when max is not greater than min |

Arrow keys move the value one step (without a step: 1 % of the range; on a log bar, `bar.scale: log`, 1 % of the bar length, see [Log scale](configuration.md#log-scale-barscale)). A range with max not greater than min leaves the bar empty, logs a console warning and disables dragging.

### Covers

A `cover` entity needs no `mode`: `entity: cover.living_room` runs in the value mode and shows the position
(`current_position`). 0 is closed, 100 is open; the fill shows how far the cover is open. Unit `%`, no decimals, range 0 to 100 (`min` / `max` are possible).

```yaml
type: custom:slabton-card
entity: cover.living_room
```

| Gesture | Action | Needs |
| --- | --- | --- |
| Release the handle, arrow keys (1 % per press) | `cover.set_cover_position` | `current_position` and `supported_features` bit 4 (set position) |
| Tap | `cover.toggle`; `open_cover` or `close_cover` if the entity supports only one; more-info if neither | bits 1 (open), 2 (close) |
| Hold | `cover.stop_cover` | bit 8 (stop) |

Your own `tap_action` / `hold_action` win. A service the entity does not support is never called.

- **Travel:** while the state is `opening` or `closing` the handle follows the reported position. With `animation: pulse` the frame of the bar pulses. After your own drag the handle stays on the target until the cover has arrived; if the cover does not report a movement within 10 s, or stops, the handle returns to the reported position.
- **Without `current_position`** the card shows the state (`open`, `closed`, `opening`, `closing`); a tap toggles, no dragging.
- **Existing configs:** a cover with `states`, `bar.entity` or `bar.attribute` and no `mode:` stays in the `state` mode, see [Reference](reference.md#covers).
- **Garage doors and gates:** the tap toggles without confirmation, and the card has no confirmation prompt: a `confirmation` key in an action is ignored. For a door or gate that must not move by accident, set `tap_action: { action: more-info }` and `drag: false`, and operate it from the dialog.

## Mode `counter`

![counter mode](assets/shots/counter-light.png#only-light)
![counter mode](assets/shots/counter-dark.png#only-dark)

Shows a `counter.*` entity. The bar fills between the minimum and maximum.
Tap adds one, double tap subtracts one (`counter.increment` / `counter.decrement`).
Hold opens more-info. There is no default reset; if you want one, your own `hold_action` replaces more-info: `hold_action: {action: perform-action, perform_action: counter.reset, target: {entity_id: counter.guests}}`.

```yaml
type: custom:slabton-card
entity: counter.guests
name: Guests
value_text: { template: "{value} of 10" }
counter:
  max: 10
```

| Option | Default | Description |
| --- | --- | --- |
| `counter.min`, `counter.max` | see below | Range of the bar |

Range priority: `counter.min/max`, then `bar.min/max` (or flat `min` / `max`), then the entity
attributes `minimum` / `maximum`, then 0 / 100. Dragging the handle to set a value is not supported yet.

## Mode `timer`

![timer mode](assets/shots/timer-light.png#only-light)
![timer mode](assets/shots/timer-dark.png#only-dark)

Two sources:

- **`timer.*`** (Home Assistant timer, shared by all devices). The bar drains from the full duration to zero.
  Tap starts, or pauses a running timer. Hold cancels. Double tap opens more-info (the tap waits 300 ms to tell a double tap apart).
- **`input_datetime.*` with a date, or `input_date.*`** (set `mode: timer`): countdown to that point in time.
  The bar is full from `timer.span` days left and drains to the target. Tap opens more-info.
  An `input_datetime` with time only is not supported (shown as `–` with a console warning).

```yaml
type: custom:slabton-card
entity: timer.sauna
name: Sauna
value_text: { template: "{remaining_text} left" }
timer:
  info: "ends {target}"
```

Countdown to a date:

```yaml
type: custom:slabton-card
entity: input_datetime.shooting_festival
mode: timer
name: Shooting festival
value_text: { template: "{remaining_text} to go" }
timer:
  time_zone: Europe/Berlin
  span: 60
```

| Option | Default | Description |
| --- | --- | --- |
| `timer.pulse` | `true` | Pulse the bar when the timer runs out or the target is reached |
| `timer.pulse_seconds` | 10 | How long it pulses; `0` = until you tap the card |
| `timer.info` | none | Extra text with [placeholders](appearance.md#placeholders): beside the handle (horizontal), above the bar (vertical) |
| `timer.time_zone` | Home Assistant | Zone used to read `input_datetime` / `input_date` (IANA name) |
| `timer.span` | 30 | Countdown to a date: days left at which the bar is full |
| `timer.start_action` | none | Action when the card starts a `timer.*` timer, see [Start and end action](#timer-start-and-end-action) |
| `timer.end_action` | none | Action when the timer ends (runs out, or the card cancels it), see below |

The pulse only starts when the card sees the timer run out (or Home Assistant report its end).
Cancelling a timer early and opening the dashboard after the end do not pulse. A tap while it pulses only
ends the pulse. With reduced motion the bar gets a static highlight instead of the animation.
The pulse also works with [`bar.segments`](appearance.md#segmented-bar): it sits on the bar, not on the fill that the segments replace.
The display ticks once per second in the browser, only while the card is on screen and the tab is visible;
the tick never calls a service. Timer end times come from the server clock: if the browser clock differs,
the display can be off by that difference.

Daylight saving time: a date and time that does not exist (spring forward) is shifted past the gap, one
that exists twice (autumn) means the later time. Unknown time zone names are a configuration error.

### Timer: start and end action

With a `timer.*` entity the card can switch a device together with the timer, without a script or an
automation: `timer.start_action` runs when you start the timer, `timer.end_action` when it ends. Both take
a `perform-action` (see below). The run time is the `duration` of the timer helper.

```yaml
type: custom:slabton-card
entity: timer.climate_20min
name: Air conditioning
timer:
  start_action:
    action: perform-action
    perform_action: climate.turn_on
    target: { entity_id: climate.living_room }
  end_action:
    action: perform-action
    perform_action: climate.turn_off
    target: { entity_id: climate.living_room }
```

- **Start:** a tap, or a swipe of the handle from the start of the bar past the middle. The start action runs
  first, then `timer.start`. Resuming a paused timer does not run it again. A start from outside the card
  (automation, another card) does not run it.
- **End:** when the timer runs out, the end action runs once per run, also with `timer.pulse: false`.
  A hold (`timer.cancel`) runs it too, so the device does not stay on. Pause does not.
- **Swipe (switch layout):** with both `start_action` and `end_action` set, the handle sits at the start of the bar
  while the timer is off and the bar is empty; a running timer drains from the full end back to it. Dragging the
  handle from off past the middle starts the timer. While it runs or is paused, dragging the handle into the full end
  starts it again (resumes a paused one; the start action does not run again), and dragging it back into the start
  end stops it (`timer.cancel`, then the end action). A drag that stops short springs back. `drag: false` turns the
  swipe off. Without both actions the card behaves as before (full bar when ready, no swipe).
- Both actions must be a `perform-action`: they run unattended, so `toggle`, `more-info`, `navigate` and `url`
  are ignored with a console warning (a toggle would flip the device back when two cards run it).
- The end action also runs when you come back to a card that was hidden (other view, background tab) while the
  timer ran out; it never runs if the card never saw the timer run. It is lost when the timer entity goes
  `unavailable` during a run (Home Assistant restart). Two cards for the same timer run it twice, so pick idempotent
  actions (`climate.turn_off`, not a toggle).
- A running timer whose handle already sits within 10 % of the full end cannot be restarted by dragging, and one
  within 10 % of the start cannot be stopped by dragging: use a tap or a hold there.
- If `timer.start` fails after the start action ran, the device stays on without a timer; the error is in the browser console.
- Not for `input_datetime` / `input_date` countdown targets: there is no start or end the card could know; the
  actions are ignored with a console warning.

**The end action only runs while a dashboard with the card is open.** The card runs it in the browser. If no such
dashboard is open when the timer ends, nothing happens and the device stays on. With several open dashboards (phone,
tablet) every one of them runs the end action: choose an action that is safe to repeat, like `climate.turn_off`,
not `toggle`. For a guaranteed end, add an automation on the `timer.finished` event of the helper. Keep the
`end_action` on the card too (the swipe needs both actions): with a dashboard open both run, which is harmless
for a repeatable action:

```yaml
automation:
  - alias: Air conditioning off after the timer
    triggers:
      - trigger: event
        event_type: timer.finished
        event_data:
          entity_id: timer.climate_20min
    actions:
      - action: climate.turn_off
        target:
          entity_id: climate.living_room
```

![paused timer](assets/shots/timer-paused-light.png#only-light)
![paused timer](assets/shots/timer-paused-dark.png#only-dark)

![countdown to a date](assets/shots/timer-date-light.png#only-light)
![countdown to a date](assets/shots/timer-date-dark.png#only-dark)

![vertical timer](assets/shots/timer-vertical-light.png#only-light)
![vertical timer](assets/shots/timer-vertical-dark.png#only-dark)

## Mode `clock`

![digital clock](assets/shots/clock-digital-light.png#only-light)
![digital clock](assets/shots/clock-digital-dark.png#only-dark)

![analog clock](assets/shots/clock-analog-light.png#only-light)
![analog clock](assets/shots/clock-analog-dark.png#only-dark)

Clock, no entity needed. The handle shows the time (digital) or a dial (analog), the bar fills with the progress of the day.

```yaml
type: custom:slabton-card
mode: clock
name: Berlin
clock:
  time_zone: Europe/Berlin
  hour_format: 24
  seconds: true
```

| Option | Default | Description |
| --- | --- | --- |
| `clock.display` | `digital` | `digital` (text) or `analog` (dial in the handle, see below). `analog` needs `handle_content: text` and `handle_size` of at least 32; otherwise `digital` with a warning |
| `clock.time_zone` | Home Assistant | IANA name, e.g. `America/New_York` |
| `clock.hour_format` | `auto` | `auto` (language default), `12`, `24` |
| `clock.seconds` | `false` | Show seconds; with `analog` also the second hand |
| `clock.face.numbers` | `none` | `none`, `quarters` (12, 3, 6, 9) or `all` (1 to 12). Analog only. Needs `handle_size` 48 (`quarters`) or 72 (`all`); a smaller handle steps down one level with a warning |
| `clock.face.ticks` | `true` | Tick marks at the edge of the dial. Analog only |

Analog dial: the handle shows a dial with hour and minute hands; `clock.seconds` adds a second hand. The hands
jump once per second (only the `transform` changes, no animation). Colors: see [Styling](appearance.md#styling).

```yaml
type: custom:slabton-card
mode: clock
thickness: 56
handle_size: 64
clock:
  display: analog
  seconds: true
  face:
    numbers: quarters
```

![analog clock larger than the bar](assets/shots/clock-large-light.png#only-light)
![analog clock larger than the bar](assets/shots/clock-large-dark.png#only-dark)

![analog clock with custom colors](assets/shots/clock-colors-light.png#only-light)
![analog clock with custom colors](assets/shots/clock-colors-dark.png#only-dark)

## Mode `traverse`

Traverseshift: a cross of four arms (`up`, `right`, `down`, `left`) with the handle in the middle. Slide the handle towards
an arm, or tap the arm: the action of that direction runs and the handle falls back to the middle. No entity needed.

```yaml
type: custom:slabton-card
name: Heating
traverseshift:
  up:
    tap_action: { action: perform-action, perform_action: script.heating_warmer }
  down:
    tap_action: { action: perform-action, perform_action: script.heating_cooler }
  left:
    tap_action: { action: perform-action, perform_action: script.heating_previous }
  right:
    tap_action: { action: perform-action, perform_action: script.heating_next }
```

- **Slide:** the handle follows the finger along the dominant axis. On release the action of that direction runs and the
  handle springs back. A movement below the drag threshold does nothing.
- **Tap** on an arm: the action runs, the handle moves to that arm and back.
- **Hold:** with `hold_action` the direction runs it once. Without one, a held direction repeats its `tap_action` about
  every 300 ms until you let go. A repeated `toggle` fires again and again: use repeat-safe actions there.
- **Keyboard:** the arrow keys run the direction; Enter and Space run the `tap_action` of the focused arm. Holding an
  arrow key repeats only a direction that repeats its tap action. `hold_action` cannot be reached from the keyboard.
- An arm without any action is inactive: default cursor, no hover, announced as disabled.
- A pressed arm and the handle flash briefly after an action.
- **Handle content:** at rest the handle shows `handle_text`, else the card icon. While a direction is active it shows that
  direction's icon; with `traverseshift.knob: text` it shows the direction's `text` instead.
- **Arms:** `traverseshift.arms: icon` or `text` shows the icon or the text of each direction on its arm.
- **Unavailable:** with `entity` set and the entity `unavailable` or `unknown`, the cross is locked, unless
  `allow_unavailable_actions: true`. Without `entity` the cross never locks.
- A gesture ends without running an action when the window loses focus, the page is left or hidden, or the card is removed.

| Option | Default | Description |
| --- | --- | --- |
| `handle_size` | 60 | Handle size in px (8 to 200); a theme variable (`var()`) is not read here, the default is used |
| `thickness` | 30 | Thickness of the arms in px; never more than `handle_size` (a larger value is reduced with a warning) |
| `arm_length` | 20 | Length of an arm beyond the handle in px (8 to 120) |
| `handle_shape` | `round` | `round`, `square` or `oval`; `none` is not possible here: warning, `round` is used |
| `handle_effect` | `flat` | `flat` or `raised`: a half-round handle with a light spot, a shade and a soft shadow; flatter while pressed |
| `styles: bar-border` / `styles: handle-border` | none | Edge of the arms and of the handle, a CSS border like `2px solid red`. With a thick bar next to the handle the edges of the two arms cross at the handle |
| `handle_text` | none | Short text on the handle at rest; replaces the card icon |
| `allow_unavailable_actions` | `false` | Keeps the cross active while `entity` is unavailable |
| `traverseshift.arms` | `none` | What each arm shows: `none`, `icon`, `text` |
| `traverseshift.knob` | `icon` | What the handle shows while a direction is active: `icon` or `text` |
| `traverseshift.<direction>.tap_action` | none | Action of the arm (`up`, `right`, `down`, `left`) |
| `traverseshift.<direction>.hold_action` | none | Action on hold, runs once (see above) |
| `traverseshift.<direction>.icon` | `mdi:chevron-<direction>` | Icon of the arm and of the handle while the direction is active |
| `traverseshift.<direction>.text` | none | Text for the arm (`arms: text`) or the handle (`knob: text`) |
| `traverseshift.<direction>.name` | direction name | Accessible name of the arm |

- `cycle` and `cycle_back` have no meaning here: they are ignored with a warning. `toggle` and `more-info` need an entity,
  on the action (`entity:`) or on the card; without one they are ignored with a warning.
- Options of other modes (for example `bar`, `scale`, `thresholds`, `stickshift`, `double`, `animation`) are ignored with a warning.
- The visual editor offers the quick start tile **Traverseshift** (no question). Its form has the entity (optional), name,
  handle size, thickness and handle shape. `name`, `icon`, `arm_length` and the four directions are set in YAML.
- Arrows on the arms are not part of this version.

## Mode `rotary`

Rotaryshift: a dial. Two arms with a big handle in the middle. The handle is a dial face: up to 8 options of a `select` or
`input_select` entity stand evenly round it, and the active one turns towards the long arm, where its label stands. Each step
calls `select.select_option` (or `input_select.select_option`).

```yaml
type: custom:slabton-card
entity: input_select.room_scene
mode: rotary
name: Scene
rotaryshift:
  show: icon
  icons:
    Off: mdi:power
    Eco: mdi:leaf
    Comfort: mdi:sofa
```

- **Step:** a slide of the handle, or a tap on an arm, picks the next option on the long arm (in the direction of
  `rotaryshift.direction`) or the previous one on the short arm. The handle falls back to the middle afterwards.
- **Tap on a mark (direct select):** a tap on another option of the dial selects it at once. The whole sector of the mark
  counts, not only its icon or text. It needs `handle_size` 80 or more and `rotaryshift.direct_select: true` (default).
  While the face turns (320 ms) the ring takes no tap. With a mouse the cursor is a pointer over a mark that would be
  selected. With four or more options use a `handle_size` of at least 120 on a phone.
- **Tap on the handle:** a single tap in the middle or on the sector of the active option (where the sign is) picks the next
  option, a double tap (a second tap within 280 ms) the previous one. A single tap takes effect after 280 ms. The middle is
  a circle of at least 44 px (36 % of `handle_size`). With direct select off or a handle below 80 px the whole handle does this.
- **Hold:** holding the handle repeats the next step (after 500 ms, then every 300 ms). Holding the long arm runs its
  `hold_action` once when one is set; without one it repeats the steps.
- **Wrap:** with `rotaryshift.wrap: true` (default) the last option is followed by the first and back. With `false` the ends stop.
- **Keyboard:** the arrow keys run the arm in their direction (left and right, or up and down when vertical); Enter and
  Space run the focused arm. `hold_action` is not reachable from the keyboard.
- **Vertical:** with `direction: right` (default) the long arm is the upper one and the dial turns clockwise, as horizontal;
  with `left` the long arm is the lower one.
- **State:** the dial shows the state of the entity. After a step the sent option stays until the entity reports it, at most
  3 s. A change of the entity from outside is followed.
- **Unavailable:** with `entity` `unavailable` or `unknown` the dial is locked, unless `allow_unavailable_actions: true`.
  An entity without `options` locks it too.
- **Arms:** the long arm shows the active option (text or icon, see `show`); the short arm shows only an arrow. The
  middle of the handle is always the dot of the axis: a card `icon` shows in the header only (before 2.1.0 it stood in the middle
  of the handle). The icons of the options on the dial (`show: icon`) stand upright, whatever the position of the dial.
- **Bar length:** `bar_length: full` stretches a horizontal bar to the width of the card. The long arm grows; the handle
  and the short arm stay at their end, and the way of the handle keeps the `arm_length`. A vertical bar has no known
  height: `full` warns and stays `auto`.
- **Edge and look of the handle:** `styles: { bar-border: 2px solid red, handle-border: 1px solid white }` draws an edge
  round the bar and round the handle (the edge of the handle takes part of its size). `handle_effect: raised` gives the
  handle a half-round look. Both work in `traverse` too. The light spot of `raised` lies behind the dial labels and the
  contrast is not measured: with a light handle color check that the labels stay readable (white on the default
  `#03a9f4` is about 2.6:1, with or without the effect). The contrast of the label on the light spot is not measured: with light handle colors check it yourself.
- `handle_shape` is always round; another value warns and is ignored. Options of other modes warn and are ignored.
- Up to 8 options: the first 8 count, the rest is ignored with a warning.
- The visual editor offers the quick start tile **Rotaryshift** (asks for a `select` or `input_select`, writes `mode: rotary`);
  the `rotaryshift:` block is set in YAML. Its form has the entity, mode (Advanced), orientation, `handle_size` and
  `thickness`; `name`, `icon`, the arm lengths and `bar_length` are set in YAML.

| Option | Default | Description |
| --- | --- | --- |
| `orientation` | `horizontal` | `horizontal` (arms left and right) or `vertical` (arms up and down) |
| `handle_size` | 140 | Size of the handle (the dial) in px |
| `thickness` | 44 | Thickness of the arms in px; never more than `handle_size` |
| `arm_length` | 110 | Length of the long arm beyond the handle in px (8 to 120) |
| `back_arm_length` | 30 | Length of the short arm in px (8 to 120) |
| `bar_length` | `auto` | `auto`: the bar is as long as handle and arms make it. `full`: as wide as the card, the long arm takes the surplus (horizontal only; vertical warns and stays `auto`) |
| `handle_effect` | `flat` | `flat` or `raised`: a half-round handle with a light spot, a shade and a soft shadow; flatter while pressed (also in traverse) |
| `styles: bar-border` | none | Edge of the bar, a CSS border like `2px solid red` (also in traverse) |
| `styles: handle-border` | none | Edge of the handle, a CSS border like `1px solid white` (also in traverse) |
| `rotaryshift.direction` | `right` | Way the dial turns: `right` (clockwise; next option right, or up when vertical, the long arm lies there) or `left` (counterclockwise; left, or down when vertical) |
| `rotaryshift.wrap` | `true` | The ends continue at the other end; `false` stops there |
| `rotaryshift.direct_select` | `true` | A tap on a mark selects that option (from `handle_size` 80) |
| `rotaryshift.show` | `text` | What an option shows: `text` or `icon` (an option without an icon shows its text) |
| `rotaryshift.sign` | `led` | Marks the active option at the edge of the dial: `led` or `arrow` |
| `rotaryshift.labels` | none | Map `option: text`; replaces the text of an option |
| `rotaryshift.icons` | none | Map `option: mdi icon`; used with `show: icon` |
| `rotaryshift.dial_font_size` | automatic | Text size on the dial in px (8 to 48) |
| `rotaryshift.arm_font_size` | automatic | Text size in the long arm in px (8 to 48) |
| `rotaryshift.sign_color` | theme | CSS color of the mark |
| `allow_unavailable_actions` | `false` | Keeps the dial active while `entity` is unavailable |

## Mode `rotifera`

Rotiferashift: a rotaryshift with a cross. Along the bar it is the dial of the [rotary](#mode-rotary) mode. Two more arms
across the bar switch between **levels**; every level has its own `select` or `input_select` with its own options.

```yaml
type: custom:slabton-card
mode: rotifera
name: Heating
levels:
  - name: Settings
    entity: input_select.heating_settings
  - name: Default
    entity: input_select.heating_mode
    show: icon
    icons:
      Off: mdi:power
      Eco: mdi:leaf
      Comfort: mdi:sofa
  - name: Sound
    entity: input_select.heating_sound
start_level: 1
```

- **Levels:** `levels` lists two to ten levels. They sit on a ring round the handle, one place per level: level 1 on place 1,
  level 2 on place 2 and so on. The ring has ten places: four quarter bands of two places, plus two places on the cross arms.
  The whole ring turns, so the active level always stands on the active cross arm, highlighted. Empty places stay visible.
- **Cross arms:** up or right leads to the next level, down or left back to the previous one. By default the levels do not
  wrap: at the first and the last level the cross arm that would lead past the end is removed, with its groove on that side; the arm that carries the active level stays, dimmed, and runs no action. With `level_wrap: true` the
  ends continue, also over empty places.
- **Arm side and order:** `level_arm_side: start` (default, top or left) or `end` chooses the cross arm that carries the active level.
  `level_direction: rtl` (default) puts level 2 left of level 1, so the upper arm turns the ring clockwise; `ltr` reverses it.
- **Ring:** `level_ring: follow` (default) lets the ring move with the handle when it slides across the bar, `fixed` keeps it in
  place. The ring turns
  in both cases, as one piece, with a short animation (off with reduced motion).
- **Ring text and icons:** a level shows its `icon` on the ring; without one, its `name` as text on the arc, upright at the bottom.
- **Rules:** `states:` on a level changes its place on the ring while the rule fits: `icon`, `color` and `animation` (`pulse` or `blink`). The rule reads the level's select, or its own `entity`. Details in [Rules (states)](reference.md#rules-states).
- **Values:** `level_values: show` puts on each inactive level a small arm radially outside its place, in the style of the
  cross arms, with the value of that level's select (icon or text, as for the dial: `show`, `icons`, `labels`). A level without
  a value has no arm. The active level has no arm (its value stands in the handle), and the level on the opposite cross arm
  has none either.
- **Per level:** `entity` (required, `select` or `input_select`), `name`, `icon`, `show`, `labels`, `icons` and
  `hold_action`. Tap, double tap, hold and the arrow keys on the dial act on the entity of the current level.
  `hold_action` runs from the long arm; `toggle` and `more-info` without an entity act on the level's entity.
- **Colours:** the ring has four colour groups: levels 1 to 3 (group 1), levels 4 and 5 (group 2), levels 6 to 8 (group 3),
  levels 9 and 10 (group 4). The colours belong to the levels and turn with them. Set them with `styles:`
  (`--slabton-ring-color-1` to `-4`, all variables: [Styling](appearance.md#level-ring)); the handle, the fill and the thresholds keep their colours.
- **Cross arms:** a tap, a slide or an arrow key across the bar changes the level; holding an arm does the same as a tap.
  The name (`name`, else the `friendly_name` of its entity, else its number) is the accessible label. Changing the level works even while the entity of the level is unavailable.
- **Direct select:** a tap on a dial option selects it, as in [Mode rotary](#mode-rotary); a tap on a level in the ring, or on its
  value arm, switches to that level. `rotiferashift.direct_select: false` turns both off.
- **Start:** the level lives in the browser only. After a reload the card starts at `start_level` (index from 0, default the first),
  and the active arm shows it. With `remember_level: true` the level chosen last is shown instead, see [Remembered level](reference.md#remembered-level). A level change never changes an entity.
- **Shared dial options:** `direction`, `wrap`, `direct_select`, `sign`, `dial_font_size`, `arm_font_size` and `sign_color` go in the
  `rotiferashift:` block and apply to all levels. Card-level `entity`, `hold_action`, `labels`, `icons`, `show`, `sign`
  and the `rotaryshift:` block are ignored with a warning.
- **Size:** `level_arm_length` is the length of a cross arm beyond the handle; its default is the default of
  `back_arm_length` (40 px here). A cross arm is at least as long as the edge of the ring, with a round outer end; the end
  towards the ring is flat. The card takes the size the ring and the value arms need. The minimum is 16 px; a shorter value warns and is raised to 16.
- **Removed:** `levels[].color`, `level_dots` and `level_dots_side` are ignored with a warning. Colours are in `styles:`, and
  `level_values` sets the value arms.
- **Visual editor:** the quick start tile **Rotiferashift** asks for a `select` or `input_select` and writes two levels with
  that entity. The levels are YAML; the form shows mode (Advanced), orientation, `handle_size`, `thickness` and `level_values`; the other sizes and the `level_*` options are YAML (see [Visual editor](configuration.md#visual-editor)).

| Option | Default | Description |
| --- | --- | --- |
| `levels` | required | List of 2 to 10 levels: `entity`, `name`, `icon`, `show`, `labels`, `icons`, `hold_action`, `states` |
| `start_level` | `0` | Index (from 0) of the level the card shows after a reload |
| `remember_level` | `false` | `true`: the level chosen last is shown after a reload (kept per browser) |
| `level_wrap` | `false` | `true`: the ends continue, on the cross arms and on the ring |
| `level_direction` | `rtl` | `rtl` or `ltr`: order of the levels round the ring |
| `level_arm_side` | `start` | `start` (top or left) or `end` (bottom or right): the cross arm of the active level |
| `level_ring` | `follow` | `follow` (the places slide with the handle) or `fixed` (they stay) |
| `level_values` | `hide` | `show`: a small arm outside each inactive level shows its value |
| `level_arm_length` | `40` | Length of a cross arm beyond the handle in px (16 to 120), at least to the ring edge |
| `back_arm_length` | `40` | Length of the short arm along the bar in px (8 to 120) |
| `rotiferashift.direction`, `.wrap`, `.direct_select`, `.sign`, `.dial_font_size`, `.arm_font_size`, `.sign_color` | as `rotaryshift:` | Dial options shared by all levels |
| `rotiferashift.ring_width` | `26` | Width of the ring band in px (26 to 48); a wider ring makes the card bigger |

Other sizes and the handle options are as in [Mode rotary](#mode-rotary).

## Mode `planum`

Planumshift: a dial of **levels** with a fixed ring of buttons. The handle turns through the levels like the dial of a
rotaryshift, but there is no `select` behind it: a level is a page of the card. The ring round the handle shows the
items of the active level, for example one level per camera with its privacy switch and its more-info.

```yaml
type: custom:slabton-card
mode: planum
name: Cameras
levels:
  - name: Garden
    icon: mdi:cctv
    items:
      - { entity: switch.garden_camera_privacy, name: Privacy, icon: mdi:eye-off, icon_off: mdi:eye }
      - { entity: camera.garden, name: Garden, icon: mdi:cctv }
  - name: Door
    items:
      - { entity: switch.door_camera_privacy, name: Privacy, icon: mdi:eye-off, icon_off: mdi:eye }
```

- **Levels:** `levels` lists two to eight levels; more are dropped with a warning. Turning the dial shows the next or previous
  level, nothing is sent to Home Assistant. A level shows its `icon` on the dial, or its `name` when it has none (see
  `planumshift.show`). Holding the long arm runs the level's `hold_action`.
- **Start:** the level lives in the browser only. After a reload the card starts at `start_level` (index from 0, default the first). `remember_level: true` shows the level chosen last instead.
- **Ring:** ten places, two half circles of five: above and below a horizontal bar, left and right of a vertical one. The ring
  does not turn. The places are filled in the order of the list, clockwise: places 1 to 5 from the left on the upper half
  (or from the bottom on the left side when vertical), places 6 to 10 from the right on the lower half (or from the top on
  the right side).
- **Items:** `items` of a level holds up to ten places. `null` leaves a place empty (it stays visible and does nothing),
  a shorter list leaves the rest empty.
- **Item keys:** `entity` or `entities` (a list of up to 20 entities that one button switches together), `name` (else the
  friendly name of the entity), `icon`, `icon_off` (shown while the item is off), `tap_action`, `color` (fixed colour of its place), `states` (rules, see below). An item needs an entity,
  entities or a `tap_action`.
- **Tap and hold:** a switch item (every entity in `switch`, `input_boolean` or `light`) switches on a tap: all its entities
  go on, or all off when all are on; a mixed item goes on. Any other item opens more-info on a tap. `tap_action` replaces
  this. A hold opens more-info. There is no confirmation before a tap runs.
- **States:** on shows the segment in the handle color, off a faint one, mixed (some of the entities on) a half tinted one.
  An item whose entities are all `unavailable` is grey and runs nothing. A display item without an icon shows the state of
  its entity as text. After a tap the expected state shows at once; without the state report within 3 s it falls back to the real one.
- **Rules (`states:`):** a rule on an item changes its place while it fits: `color` fills the segment fully, `icon` replaces `icon` / `icon_off`, `animation` (`pulse` or `blink`) moves the place, `badge: true` marks the level. A rule with `entity` reads that entity; without one it reads the item's own state (a group: its status). A rule on a level sets its `icon` and `color` on the dial and the ring, and names an `entity`. Details in [Rules (states)](reference.md#rules-states).
- **Fan (`badge: true`):** each level with an item whose rule has `badge: true` gets one piece of a ring round the centre of the handle, pointing the way its mark (icon or name) on the dial points. A piece is as wide as its share of the circle (360° divided by the number of levels, less a small gap) and has a light line towards its neighbours, so at most as many pieces as levels (8). The pieces turn with the dial. A piece has the rule's `color`, else `--slabton-badge-color`, else the theme's error colour; the first such item in the order of the places decides the colour. The active level shows its piece, too. The option is still called `badge`. Radius: 0.055 to 0.115 times `handle_size`.
- **Ring follow:** `level_ring: follow` (default) lets the ring slide with the handle across the bar, `fixed` keeps it at the rest place.
- **Centre:** the middle of the handle is the dot of the axis, with the fan around it. The card `icon` shows in the header only. `center_icon` was removed in 2.1.0: it warns in the console and is ignored.
- **Hover:** a dial mark or a ring place that shows only an icon has a hover text with its name and state, see [Hover text](reference.md#hover-text).
- **Dial:** the options are the `planumshift:` block: `direction`, `wrap`, `show` (`icon` default, or `text`), `direct_select`,
  `dial_font_size`, `arm_font_size` and `ring_width` (the width of the ring band, 26 px default, 26 to 48 px). A tap on a
  mark of the dial selects that level (`direct_select`, from `handle_size` 80). A level name too long for its mark (under 9 px) shows the level's icon; without one, the text gets smaller.
- **Unavailable:** the dial is never locked by an entity, the card has none. Only the items show their state.
- **Size:** `back_arm_length` is the short arm along the bar, as in rotary. `level_arm_length` has no effect in this mode.
  The card takes the size the ring needs, a larger `ring_width` makes it bigger.
- **Visual editor:** the quick start tile **Planumshift** asks nothing and writes two empty levels; the items are set in YAML.
  The form shows mode (Advanced), orientation, `handle_size` and `thickness`.
- **Colours:** the buttons take their colours from the variables in [Planumshift ring](appearance.md#planumshift-ring). A fixed `color` of a level colours its handle and ring while the level is active; an item's `color` colours its place. Order: item rule, item `color`, level rule, level `color`.

| Option | Default | Description |
| --- | --- | --- |
| `levels` | required | List of 2 to 8 levels: `name`, `icon`, `color`, `hold_action`, `items` (up to 10 places, `null` = empty), `states` |
| `start_level` | `0` | Index (from 0) of the level the card shows after a reload |
| `level_ring` | `follow` | `follow` (the ring slides with the handle) or `fixed` (it stays) |
| `remember_level` | `false` | `true`: the level chosen last is shown after a reload (kept per browser) |
| `back_arm_length` | `40` | Length of the short arm along the bar in px (8 to 120) |
| `planumshift.direction`, `.wrap`, `.direct_select`, `.dial_font_size`, `.arm_font_size` | as `rotaryshift:` | Dial options for all levels |
| `planumshift.show` | `icon` | `icon` or `text`: what a level shows on the dial |
| `planumshift.ring_width` | `26` | Width of the ring band in px (26 to 48) |
| item `entity` / `entities`, `name`, `icon`, `icon_off`, `tap_action`, `color`, `states` | none | See *Item keys* and *Rules (states)* above |

Other sizes and the handle options are as in [Mode rotary](#mode-rotary).

## Mode `orbis`

Orbisshift: a round handle with a **full ring**, one place for each option of a `select` or `input_select` (twelve at most),
the places sharing the whole circle. No bar, no cross arms, no swipe and no levels: the card is the handle and the ring.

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

An air conditioner: the select picks the mode, `COOL` blinks while a cooling run is active, and holding the handle starts it.

```yaml
type: custom:slabton-card
mode: orbis
entity: input_select.clima_mode
orbis:
  states:
    COOL:
      color: "#03a9f4"
      rules:
        - { entity: climate.living, attribute: hvac_action, value: cooling, color: "#1565c0", animation: blink }
      hold_action:
        action: perform-action
        perform_action: script.turn_on
        target: { entity_id: script.cooling_run }
```

- **Ring:** one place for each option, together a full circle: with N options each place is 360°/N wide (12 options: 30° each,
  4 options: 90° each, 2 options: two half rings, 1 option: one closed ring). The first place is centered on top, the others follow
  in the order of the options of the entity: clockwise, or counter-clockwise with `orbis.direction: left`. The ring stands still;
  when the select gets or loses options, the places are drawn again. The size of the ring and the card is that of twelve places
  whatever N is: it grows with `handle_size` and `ring_width` until one of twelve places is 24 px wide along the arc.
- **Tap and hold:** a tap on a place sends its option (`select.select_option` or `input_select.select_option`). A tap on the
  handle sends the next option (after the last one the first), a **double tap** the previous one; a single tap on the handle
  therefore acts after a short wait. Holding the handle runs a hold action (see below). Arrow keys on the handle step to the next and the
  previous option. The option sent shows at once and stands in for the state for up to 3 s.
- **Nudge:** a tap on a place (also Enter or Space on a focused place) nudges the handle towards that place, by 12 % of the
  handle in about 0.26 s, and it springs back. The active place nudges too and sends nothing. A tap, double tap or hold on the
  handle, a change from outside, an empty place and a blocked card do not nudge. With reduced motion in the system the handle
  stays still.
- **Active option:** its place is lit in the handle colour, and a **LED** on the handle points at it, round the dot in the
  middle (the dot has a dark halo ring, as in the rotaryshift). `orbis.sign_color` colors the LED.
- **Number of options:** there are no empty places. **More than twelve:** the first twelve are used, the card warns once in the
  console. **No options:** one faint, closed ring that does nothing.
- **Unavailable:** the ring is faint and nothing runs, also without options. An entity that is `unknown` counts as unavailable.
  `allow_unavailable_actions: true` lets actions through while the entity is unavailable.
- **Texts:** a place shows the text of its option, or its icon with `orbis.show: icon` (an option without an icon shows its
  text). `orbis.labels` renames options, `orbis.icons` gives them icons. The text runs on the arc of the ring, turned with its
  place, as in the rotiferashift: the places in the lower half run the other way round, so the text reads upright (a place at
  3 or 9 o'clock reads along the vertical). An icon stays upright. The room for a text is the arc of its place on the middle of the
  band (360°/N, 30° with twelve options), but no more than the arc the text runs on (80°), so it grows with fewer options, with
  `handle_size` and with `ring_width`. A text that is too wide gets smaller (down to 7 px), then is
  cut; a place with only an icon or a cut text has the full text as hover text. `--slabton-ring-font-size` sets the largest size.
- **States:** `orbis.states` sets, per option, a `color` (it tints the place and the handle while the option is active), an
  `icon` (wins over `orbis.icons`, whatever `show` says) and an `animation` (`pulse` or `blink`, runs while the option is
  active; it moves the place and its icon or text).
- **Rules:** `orbis.states.<option>.rules` change `color`, `icon` and `animation` of the active option by the state of an
  entity. The first rule that fits wins and goes before the fixed values of the option. Each rule needs an `entity` and one of
  `value` or `from`; with `attribute` it reads that attribute instead of the state. See [Rules (states)](reference.md#rules-states).
- **Hold action:** holding the handle runs `orbis.states.<option>.hold_action` of the active option, else the `hold_action`
  of the card, else more-info. `action: none` does nothing, and so do `cycle`, `cycle_back`, `toggle` without an `entity` and
  unsupported actions (with a note in the console). A tap on the handle right before the hold is dropped.
- **Colours:** the places take their colours from the variables of the other rings: see
  [Planumshift ring](appearance.md#planumshift-ring).
- **Visual editor:** the quick start tile **Orbisshift** writes `mode: orbis` for the picked select. The form shows entity,
  mode (Advanced), `handle_size` and the direction of rotation.

| Option | Default | Description |
| --- | --- | --- |
| `entity` | required | A `select` or `input_select` entity |
| `handle_size` | `100` | Size of the handle in px; the ring grows round it |
| `orbis.direction` | `right` | `right` (clockwise) or `left` (counter-clockwise): the way the places run round the ring |
| `orbis.sign_color` | handle icon color | Color of the LED |
| `orbis.show` | `text` | `text` or `icon`: what a place shows |
| `orbis.labels` | none | Map `option: text` |
| `orbis.icons` | none | Map `option: icon` (used with `show: icon`) |
| `orbis.states` | none | Map `option: { color, icon, animation, rules, hold_action }` |
| `hold_action` | more-info | Action of holding the handle, for options without their own |
| `orbis.ring_width` | `26` | Width of the ring band in px (26 to 48) |
| `allow_unavailable_actions` | `false` | Actions run while the entity is unavailable |

The handle is always round. Name, icon, header and look options work as in the other shift modes; options of the bar modes
(`orientation`, `thickness`, `levels`, `rotaryshift` and the like) have no effect: the card says so once in the console.

