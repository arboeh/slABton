// Demo presets. Entity ids refer to the mock entities in mock-hass.js.
// Order: the shift modes first (rotary, rotifera, stickshift, traverse), then the rest.
window.SLABTON_EXAMPLES = [
  {
    id: "rotaryshift",
    label: "Rotaryshift (dial)",
    yaml: `type: custom:slabton-card
mode: rotary
entity: input_select.heating_mode
name: Heating mode
rotaryshift:
  direction: right
  sign: led
`,
  },
  {
    id: "rotaryshift-full",
    label: "Rotaryshift, full width with edge and raised handle",
    yaml: `type: custom:slabton-card
mode: rotary
entity: input_select.heating_mode
name: Heating mode
bar_length: full
handle_effect: raised
styles:
  bar-border: 2px solid var(--primary-color)
  handle-border: 2px solid var(--card-background-color)
rotaryshift:
  show: icon
  icons:
    Off: mdi:power
    Auto: mdi:calendar-clock
    On: mdi:fire
    Idle: mdi:sleep
`,
  },
  {
    id: "rotiferashift",
    label: "Rotiferashift (dial with levels)",
    yaml: `type: custom:slabton-card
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
`,
  },
  {
    id: "rotiferashift-icons",
    label: "Rotiferashift, six levels on the ring with icons and values",
    yaml: `type: custom:slabton-card
mode: rotifera
name: Home
start_level: 1
handle_size: 130
# The level ring round the knob: the active level always stands on the upper cross arm, the others turn round it.
# The icon of each level sits on its place (a level without one shows its name on the ring).
level_wrap: true
# A petal at each inactive level shows the option it has set.
level_values: show
levels:
  - name: Sound
    icon: mdi:volume-high
    entity: select.heating_sound
  - name: Heating
    icon: mdi:radiator
    entity: input_select.heating_mode
    show: icon
    icons:
      Off: mdi:power
      Auto: mdi:calendar-clock
      On: mdi:fire
      Idle: mdi:sleep
  - name: Settings
    icon: mdi:tune-variant
    entity: select.heating_settings
  - name: Charger
    icon: mdi:ev-station
    entity: select.charger_mode
    show: icon
    icons:
      Off: mdi:power
      Solar: mdi:weather-sunny
      Min+Solar: mdi:solar-power-variant
      Fast: mdi:flash
  - name: Battery
    icon: mdi:battery
    entity: input_select.battery_state
    show: icon
    icons:
      charging: mdi:battery-charging
      discharging: mdi:battery-minus
      idle: mdi:battery
  - name: Frost
    icon: mdi:snowflake
    entity: select.heating_extra
rotiferashift:
  sign: led
`,
  },
  {
    id: "planumshift",
    label: "Planumshift (camera controls, one level per camera)",
    yaml: `type: custom:slabton-card
mode: planum
name: Cameras
# Level "all" arms the cameras, one level per camera for its switches. Hold the long arm: live picture.
# Colors: fixed per level and place, or by a state (states:). A fan piece in the middle of the handle marks a level that needs a look (badge: true).
levels:
- name: all
  icon: mdi:view-grid
  items:
  - entities: [switch.lawn_cam_detect, switch.lawn_cam_motion, switch.lawn_cam_recordings, switch.lawn_cam_snapshots]
    icon: mdi:grass
    icon_off: mdi:eye-off
  - entity: switch.garden_cam_armed
    icon: mdi:flower
    icon_off: mdi:eye-off
    tap_action:
      action: perform-action
      perform_action: script.camera_privacy
      data: {camera: garden}
  - entities: [switch.door_cam_stream, switch.door_cam_detect]
    icon: mdi:door
    icon_off: mdi:eye-off
    tap_action:
      action: perform-action
      perform_action: script.camera_privacy
      data: {camera: door}
  - entities: [switch.hall_cam_stream, switch.hall_cam_detect]
    icon: mdi:coat-rack
    icon_off: mdi:eye-off
    tap_action:
      action: perform-action
      perform_action: script.camera_privacy
      data: {camera: hall}
  - {entity: input_boolean.audio_detection, icon: 'mdi:ear-hearing', icon_off: 'mdi:ear-hearing-off'}
- name: lawn
  icon: mdi:grass
  color: "#43a047"
  hold_action: {action: more-info, entity: camera.lawn}
  items:
  - null
  - {entity: switch.lawn_cam_detect, icon: 'mdi:motion-sensor', icon_off: 'mdi:motion-sensor-off'}
  - {entity: switch.lawn_cam_motion, icon: 'mdi:run', icon_off: 'mdi:run'}
  - {entity: switch.lawn_cam_recordings, icon: 'mdi:record-rec', icon_off: 'mdi:record'}
  - {entity: switch.lawn_cam_snapshots, icon: 'mdi:camera', icon_off: 'mdi:camera-off'}
  - {entity: switch.lawn_cam_audio_detection, icon: 'mdi:microphone', icon_off: 'mdi:microphone-off'}
  - {entity: camera.lawn, icon: 'mdi:video', icon_off: 'mdi:video'}
  - null
  - null
  - null
- name: garden
  icon: mdi:flower
  color: "#fb8c00"
  # Red while the camera is armed; another icon while it looks to the back.
  states:
  - {entity: switch.garden_cam_armed, value: "on", color: "#db4437"}
  - {entity: select.garden_cam_position, value: back, icon: mdi:grass}
  hold_action: {action: more-info, entity: camera.garden}
  items:
  - entity: switch.garden_cam_armed
    icon: mdi:shield-check
    icon_off: mdi:shield-off
    tap_action:
      action: perform-action
      perform_action: script.camera_privacy
      data: {camera: garden}
  - {entity: switch.garden_cam_detect, icon: 'mdi:motion-sensor', icon_off: 'mdi:motion-sensor-off'}
  - {entity: switch.garden_cam_motion, icon: 'mdi:run', icon_off: 'mdi:run'}
  - {entity: switch.garden_cam_recordings, icon: 'mdi:record-rec', icon_off: 'mdi:record'}
  - {entity: switch.garden_cam_snapshots, icon: 'mdi:camera', icon_off: 'mdi:camera-off'}
  - {entity: switch.garden_cam_audio_detection, icon: 'mdi:microphone', icon_off: 'mdi:microphone-off'}
  - {entity: camera.garden, icon: 'mdi:video', icon_off: 'mdi:video'}
  - {entity: binary_sensor.garden_cam_stream_alert, icon: 'mdi:alert-circle', icon_off: 'mdi:check-circle-outline'}
  - entity: select.garden_cam_position
    icon: mdi:pan-horizontal
    tap_action:
      action: perform-action
      perform_action: select.select_next
      target: {entity_id: select.garden_cam_position}
  - null
- name: door
  icon: mdi:door
  hold_action: {action: more-info, entity: camera.door}
  items:
  - entities: [switch.door_cam_stream, switch.door_cam_detect]
    icon: mdi:shield-check
    icon_off: mdi:shield-off
    tap_action:
      action: perform-action
      perform_action: script.camera_privacy
      data: {camera: door}
  - {entity: switch.door_cam_detect, icon: 'mdi:motion-sensor', icon_off: 'mdi:motion-sensor-off'}
  - {entity: switch.door_cam_motion, icon: 'mdi:run', icon_off: 'mdi:run'}
  - {entity: switch.door_cam_recordings, icon: 'mdi:record-rec', icon_off: 'mdi:record'}
  - {entity: switch.door_cam_snapshots, icon: 'mdi:camera', icon_off: 'mdi:camera-off'}
  - {entity: switch.door_cam_audio_detection, icon: 'mdi:microphone', icon_off: 'mdi:microphone-off'}
  - {entity: camera.door, icon: 'mdi:video', icon_off: 'mdi:video'}
  - entity: binary_sensor.door_cam_stream_alert
    icon: mdi:alert-circle
    icon_off: mdi:check-circle-outline
    states:
    - {value: "on", color: "#db4437", animation: pulse, badge: true}
  - null
  - null
- name: hall
  icon: mdi:coat-rack
  hold_action: {action: more-info, entity: camera.hall}
  items:
  - entities: [switch.hall_cam_stream, switch.hall_cam_detect]
    icon: mdi:shield-check
    icon_off: mdi:shield-off
    tap_action:
      action: perform-action
      perform_action: script.camera_privacy
      data: {camera: hall}
  - {entity: switch.hall_cam_detect, icon: 'mdi:motion-sensor', icon_off: 'mdi:motion-sensor-off'}
  - {entity: switch.hall_cam_motion, icon: 'mdi:run', icon_off: 'mdi:run'}
  - {entity: switch.hall_cam_recordings, icon: 'mdi:record-rec', icon_off: 'mdi:record'}
  - {entity: switch.hall_cam_snapshots, icon: 'mdi:camera', icon_off: 'mdi:camera-off'}
  - {entity: switch.hall_cam_audio_detection, icon: 'mdi:microphone', icon_off: 'mdi:microphone-off'}
  - {entity: camera.hall, icon: 'mdi:video', icon_off: 'mdi:video'}
  - {entity: binary_sensor.hall_cam_stream_alert, icon: 'mdi:alert-circle', icon_off: 'mdi:check-circle-outline'}
  - null
  - null
styles: {ring-opacity: '0.4', ring-mixed-opacity: '0.7'}
`,
  },
  {
    id: "orbisshift",
    label: "Orbisshift (a ring of twelve places, one per option)",
    yaml: `type: custom:slabton-card
mode: orbis
entity: input_select.living_scene
name: Scene
handle_size: 100
# A LED on the handle points at the active place. right: clockwise, left: counter-clockwise.
# Tap the handle: next option, double tap: previous.
orbis:
  direction: right
  show: icon
  labels:
    Cinema: Movie
  icons:
    Off: mdi:power
    Day: mdi:weather-sunny
    Evening: mdi:fire
    Night: mdi:sleep
    Cinema: mdi:video
    Party: mdi:flash
  # A color, an icon or an animation while the option is active.
  states:
    Night: { color: "#3949ab" }
    Party: { color: "#d81b60", animation: pulse }
`,
  },
  {
    id: "stickshift",
    label: "State, stickshift",
    yaml: `type: custom:slabton-card
entity: input_select.heating_mode
name: Stickshift
stickshift: true
thickness: 64
handle_size: 88
states:
  - { value: "Off", icon: mdi:power, color: blue }
  - { value: "Auto", icon: mdi:calendar-clock, color: green }
  - { value: "On", icon: mdi:fire, color: red }
`,
  },
  {
    id: "traverseshift",
    label: "Traverseshift (cross)",
    yaml: `type: custom:slabton-card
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
`,
  },
  {
    id: "state",
    label: "State (select)",
    yaml: `type: custom:slabton-card
entity: input_select.heating_mode
name: Heating
icon: mdi:radiator
states:
  - { value: "Off", icon: mdi:power }
  - { value: "Auto", icon: mdi:calendar-clock }
  - { value: "On", icon: mdi:fire }
  - { value: "Idle", icon: mdi:sleep }
`,
  },
  {
    id: "oval",
    label: "State, oval handle",
    yaml: `type: custom:slabton-card
entity: input_select.heating_mode
name: Oval handle
handle_shape: oval
`,
  },
  {
    id: "state-color",
    label: "State, whole bar in the state color",
    yaml: `type: custom:slabton-card
entity: input_select.heating_mode
name: State color
bar_state_color: true
states:
  - { value: "Off", icon: mdi:power, color: blue }
  - { value: "Auto", icon: mdi:calendar-clock, color: green }
  - { value: "On", icon: mdi:fire, color: red }
  - { value: "Idle", icon: mdi:sleep, color: orange }
`,
  },
  {
    id: "vertical",
    label: "State, vertical",
    yaml: `type: custom:slabton-card
entity: input_select.heating_mode
name: Vertical
orientation: vertical
length: 200
`,
  },
  {
    id: "lock",
    label: "Lock (swipe)",
    yaml: `type: custom:slabton-card
entity: lock.front_door
name: Front door
mode: lock
swipe_threshold: 85
`,
  },
  {
    id: "value",
    label: "Value (sensor)",
    yaml: `type: custom:slabton-card
entity: sensor.living_room_temperature
mode: value
preset: thermometer
name: Living room
scale:
  ticks: 5
  labels: true
`,
  },
  {
    id: "labels-outside",
    label: "Value, labels outside",
    yaml: `type: custom:slabton-card
entity: sensor.living_room_temperature
mode: value
preset: thermometer
name: Labels outside
thickness: 20
scale:
  ticks: 5
  position: start
  labels: true
  labels_placement: outside
`,
  },
  {
    id: "ticks-outside",
    label: "Value, ticks and labels outside",
    yaml: `type: custom:slabton-card
entity: sensor.living_room_temperature
mode: value
preset: thermometer
name: Ticks outside
thickness: 20
scale:
  ticks: 5
  position: end
  ticks_placement: outside
  labels: true
  labels_placement: outside
`,
  },
  {
    id: "draggable",
    label: "Value (draggable number)",
    yaml: `type: custom:slabton-card
entity: input_number.target_temperature
mode: value
name: Target temperature
min: 15
max: 25
step: 0.5
unit: "°C"
`,
  },
  {
    id: "log",
    label: "Value, logarithmic bar",
    yaml: `type: custom:slabton-card
entity: sensor.home_power
mode: value
name: Charging power
icon: mdi:flash
bar:
  scale: log
  min: 1000
  max: 150000
  unit: W
  decimals: 0
scale:
  labels: all
`,
  },
  {
    id: "cover",
    label: "Cover (position)",
    yaml: `type: custom:slabton-card
entity: cover.living_room
name: Living room shutter
scale:
  ticks: 4
  labels: true
`,
  },
  {
    id: "cover-auto",
    label: "Cover with auto mode",
    yaml: `type: custom:slabton-card
entity: cover.living_room
name: Living room shutter
handle_content: icon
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
      - { value: "off", icon: mdi:power, color: grey }
handle_zones:
  start:
    entity: sensor.cover_living_room_mode
    states:
      - { value: auto, icon: mdi:calendar-clock, color: green }
      - { value: "off", icon: mdi:power, color: grey }
`,
  },
  {
    id: "cover-simple",
    label: "Cover (no position)",
    yaml: `type: custom:slabton-card
entity: cover.garage_door
name: Garage door
`,
  },
  {
    id: "counter",
    label: "Counter",
    yaml: `type: custom:slabton-card
entity: counter.guests
name: Guests
value_text:
  template: "{value} of 10"
counter:
  max: 10
`,
  },
  {
    id: "timer",
    label: "Timer",
    yaml: `type: custom:slabton-card
entity: timer.sauna
name: Sauna
timer:
  info: "{state}"
`,
  },
  {
    id: "timer-actions",
    label: "Timer, start and end action",
    yaml: `type: custom:slabton-card
entity: timer.sauna
name: Air conditioning, 20 min
icon: mdi:air-conditioner
timer:
  start_action:
    action: perform-action
    perform_action: climate.turn_on
    target: { entity_id: climate.living_room }
  end_action:
    action: perform-action
    perform_action: climate.turn_off
    target: { entity_id: climate.living_room }
`,
  },
  {
    id: "clock",
    label: "Clock (digital)",
    yaml: `type: custom:slabton-card
mode: clock
name: Berlin
clock:
  time_zone: Europe/Berlin
  hour_format: 24
  seconds: true
scale:
  labels: true
`,
  },
  {
    id: "analog",
    label: "Clock (analog)",
    yaml: `type: custom:slabton-card
mode: clock
name: New York
thickness: 56
handle_size: 64
clock:
  display: analog
  time_zone: America/New_York
  hour_format: 12
  seconds: true
  face:
    numbers: quarters
`,
  },
  {
    id: "bar-attribute",
    label: "Value from an attribute",
    yaml: `type: custom:slabton-card
entity: sensor.living_room_temperature
name: Humidity
icon: mdi:water-percent
bar:
  attribute: humidity
  min: 0
  max: 100
  unit: "%"
  decimals: 0
scale:
  ticks: 10
  labels: true
`,
  },
  {
    id: "styled",
    label: "Colors and text",
    yaml: `type: custom:slabton-card
entity: sensor.battery_soc
mode: value
preset: soc
name: Battery
fill_color: "#4caf50"
handle_shape: square
scale:
  ticks: 10
text:
  header: { font_size: 16, color: "#4caf50" }
`,
  },
  {
    id: "battery-flow",
    label: "Battery, charge flow",
    // The switch cycles the mock charging state (charging, discharging, idle) so the flow can be tried in the demo.
    yaml: `type: custom:slabton-card
entity: sensor.battery_soc
mode: value
preset: soc
name: Battery
bar:
  charging_entity: input_select.battery_state
switches:
  end:
    entity: input_select.battery_state
    name: Charging state (tap to switch)
    tap_action:
      action: perform-action
      perform_action: input_select.select_next
      target: { entity_id: input_select.battery_state }
    states:
      - { value: charging, icon: mdi:battery-charging, color: green }
      - { value: discharging, icon: mdi:battery-minus, color: orange }
      - { value: idle, icon: mdi:battery, color: grey }
`,
  },
];

// Gallery examples: the cards of the README gallery (docs/assets/shots), written with generic entity names.
window.SLABTON_EXAMPLES.push(
  {
    id: "soc-bar",
    label: "Battery bar (no handle, charge flow, target)",
    yaml: `type: custom:slabton-card
entity: sensor.battery_soc
mode: value
name: Battery
header_align: center
header_icon_position: none
thickness: 42
handle_shape: none
handle_content: none
value_text:
  template: "{value}"
  align: center
  valign: center
fill_color: "#4caf50"
border_radius: 12
decimals: 0
unit: "%"
bar:
  charging_entity: input_select.battery_state
target:
  entity: sensor.battery_charge_limit
  placement: center
`,
  },
  {
    id: "power-bar",
    label: "Power bar (no frame, value at the end)",
    yaml: `type: custom:slabton-card
entity: sensor.home_power
mode: value
header_position: none
card_frame: false
thickness: 32
handle_shape: none
handle_content: none
min: 0
max: 12000
decimals: 0
border_radius: 10
fill_color: "#ff9800"
value_text:
  template: "{value}"
  align: end
  valign: center
`,
  },
  {
    id: "cover-segments",
    label: "Cover, segmented bar",
    yaml: `type: custom:slabton-card
entity: cover.living_room
name: Living room shutter
handle_shape: square
bar:
  segments:
    count: 25
    gap: 2
    on_color: "#2196f3"
    off_color: "#757575"
`,
  },
  {
    id: "charge-mode",
    label: "Charge mode (stickshift with scale)",
    yaml: `type: custom:slabton-card
entity: select.charger_mode
name: Charge mode
icon: mdi:ev-station
stickshift: true
thickness: 56
handle_size: 76
states:
  - { value: "Off", icon: mdi:power, color: grey }
  - { value: "Solar", icon: mdi:weather-sunny, color: green }
  - { value: "Min+Solar", icon: mdi:solar-power-variant, color: orange }
  - { value: "Fast", icon: mdi:flash, color: red }
scale:
  ticks: 3
  labels: true
  labels_placement: outside
`,
  },
  {
    id: "balance",
    label: "Balance (fill from the center)",
    yaml: `type: custom:slabton-card
entity: input_number.balance
mode: value
name: Balance
icon: mdi:scale-balance
bar:
  origin: center
`,
  },
  {
    id: "volume",
    label: "Volume (media player)",
    yaml: `type: custom:slabton-card
entity: media_player.speaker
mode: value
name: Volume
icon: mdi:volume-high
bar:
  attribute: volume_level
  unit: "%"
`,
  },
  {
    id: "light",
    label: "Light brightness",
    yaml: `type: custom:slabton-card
entity: light.ceiling
mode: value
name: Ceiling light
bar:
  attribute: brightness
  unit: "%"
`,
  },
  {
    id: "media-keys",
    label: "Media keys (player)",
    yaml: `type: custom:slabton-card
entity: media_player.speaker
name: Speaker
stickshift: true
`,
  },
);

// Scale label modes and the double bar (two entities on one bar), tried with the mock entities above.
window.SLABTON_EXAMPLES.push(
  {
    id: "scale-modes",
    label: "Scale labels (ends and zero point)",
    yaml: `type: custom:slabton-card
entity: input_number.balance
mode: value
name: Scale labels
decimals: 0
bar:
  origin: center
  # Labels need a fixed range.
  min: -100
  max: 100
scale:
  ticks: 4
  # labels: off | ends | zero | ends_zero | all
  labels: ends_zero
  labels_placement: outside
`,
  },
  {
    id: "double-text",
    label: "Double bar (own text, size, color and gap per side)",
    yaml: `type: custom:slabton-card
mode: value
name: Battery and power
thickness: 36
double:
  zero: 40
  value_text:
    position: outside
    side: start
    baseline: baseline
    # Air between bar and text in px: the block value counts for a side without its own gap.
    gap: 8
  start:
    entity: sensor.battery_soc
    unit: "%"
    decimals: 0
    color: "#4caf50"
    value_text:
      align: end
      gap: 4
  end:
    entity: sensor.home_power
    min: 0
    max: 6000
    unit: W
    decimals: 0
    color: "#ff9800"
    value_text:
      align: start
      gap: 20
text:
  start: { font_size: 18, color: "#4caf50" }
  end: { font_size: 12, color: "#ff9800" }
`,
  },
);

// Gallery presets of 1.5.0: threshold colors, rounded fill (the double bar and the scale labels are above).
window.SLABTON_EXAMPLES.push(
  {
    id: "thresholds",
    label: "Threshold colors",
    yaml: `type: custom:slabton-card
entity: sensor.home_power
mode: value
name: Grid power
icon: mdi:flash
thickness: 36
handle_shape: none
handle_content: none
decimals: 0
bar:
  min: 0
  max: 12000
  unit: W
value_text:
  template: "{value}"
  align: center
  valign: center
thresholds:
  - { from: 0, color: green }
  - { from: 2000, color: yellow }
  - { from: 4000, color: orange }
  - { from: 8000, color: red }
`,
  },
  {
    id: "round-fill",
    label: "Rounded fill",
    yaml: `type: custom:slabton-card
entity: sensor.battery_soc
mode: value
name: Battery
icon: mdi:battery
thickness: 36
handle_shape: none
handle_content: none
border_radius: 18
fill_color: "#4caf50"
bar_fill_rounded: true
decimals: 0
unit: "%"
value_text:
  template: "{value}"
  align: center
  valign: center
`,
  },
);

// Gallery presets of 1.6.0: gradient fill, theme variables for sizes, value text outside a bar with a large font, threshold text colors.
// `--demo-bar-thickness` and `--demo-handle-size` are defined in demo.css (the demo page stands in for a theme).
window.SLABTON_EXAMPLES.push(
  {
    id: "gradient-temperature",
    label: "Gradient (temperature)",
    yaml: `type: custom:slabton-card
entity: sensor.living_room_temperature
mode: value
preset: thermometer
name: Living room
# The color hangs on the value over the whole range: the fill shows the part of the gradient up to the value.
min: 10
max: 30
bar:
  gradient:
    - { value: 10, color: "#2196f3" }
    - { value: 20, color: "#4caf50" }
    - { value: 30, color: "#f44336" }
`,
  },
  {
    id: "gradient-battery",
    label: "Gradient (battery, segments)",
    yaml: `type: custom:slabton-card
entity: sensor.battery_soc
mode: value
name: Battery
icon: mdi:battery
decimals: 0
unit: "%"
bar:
  # With segments each one takes the color of the gradient at its middle.
  segments: { count: 20, gap: 2 }
  gradient:
    - { value: 0, color: "#f44336" }
    - { value: 30, color: "#ffc107" }
    - { value: 60, color: "#4caf50" }
    - { value: 100, color: "#4caf50" }
`,
  },
  {
    id: "gradient-handle",
    label: "Gradient (draggable, with handle)",
    yaml: `type: custom:slabton-card
entity: input_number.target_temperature
mode: value
name: Target temperature
# No min / max: the range of the input_number (15 to 25) is the range of the gradient.
bar:
  gradient:
    - { value: 15, color: "#2196f3" }
    - { value: 20, color: "#4caf50" }
    - { value: 25, color: "#f44336" }
`,
  },
  {
    id: "var-size",
    label: "Sizes from theme variables",
    yaml: `type: custom:slabton-card
entity: input_number.target_temperature
mode: value
name: Target temperature
# The px of the fallback is the number the card checks with; the variable goes to the CSS.
thickness: "var(--demo-bar-thickness, 36px)"
handle_size: "var(--demo-handle-size, 44px)"
`,
  },
  {
    id: "text-outside-start",
    label: "Text outside, large font (0 %)",
    yaml: `type: custom:slabton-card
entity: sensor.level_empty
mode: value
name: Level at 0 %
thickness: 40
handle_size: 48
decimals: 0
unit: "%"
handle_content: text
value_text:
  position: outside
styles:
  handle-text-size: 28px
`,
  },
  {
    id: "text-outside-end",
    label: "Text outside, large font (100 %)",
    yaml: `type: custom:slabton-card
entity: sensor.level_full
mode: value
name: Level at 100 %
thickness: 40
handle_size: 48
decimals: 0
unit: "%"
handle_content: text
value_text:
  position: outside
styles:
  handle-text-size: 28px
`,
  },
  {
    id: "thresholds-text",
    label: "Threshold colors with text color, rounded fill",
    yaml: `type: custom:slabton-card
entity: sensor.home_power
mode: value
name: Grid power
thickness: 28
handle_shape: none
handle_content: text
border_radius: 14
bar_fill_rounded: true
decimals: 0
bar:
  min: 0
  max: 6000
  unit: W
value_text:
  position: outside
# text_color colors the text outside the bar by the value, like color colors the bar.
thresholds:
  - { from: 0, color: "#4caf50", text_color: "#4caf50" }
  - { from: 2000, color: "#ffc107", text_color: "#ffc107" }
  - { from: 4000, color: "#f44336", text_color: "#f44336" }
`,
  },
  {
    id: "double-log",
    label: "Double bar, log scale per side (EV discharging / charging)",
    yaml: `type: custom:slabton-card
mode: value
name: EV power
thickness: 32
decimals: 0
double:
  # The zero point may lie anywhere; each side maps its own range, here one side log and one linear.
  zero: 30
  value_text:
    position: inside
  start:
    name: Discharging
    entity: sensor.ev_discharge_power
    unit: W
    # A log side needs min above 0: 0 W is an empty side, 1 W starts at 5 % of the side, every decade after that is the same length.
    min: 1
    max: 10000
    scale: log
    color: "#2196f3"
  end:
    name: Charging
    entity: sensor.home_power
    min: 0
    max: 11000
    scale: linear
    color: "#4caf50"
`,
  },
);

// Translated example names (fallback: the English `label` above).
window.SLABTON_EXAMPLE_LABELS = {
  de: {
    state: "Zustand (Select)", oval: "Zustand, ovaler Griff", vertical: "Zustand, vertikal",
    lock: "Sperre (Swipe)", value: "Wert (Sensor)", "labels-outside": "Wert, Beschriftung außen", "ticks-outside": "Wert, Striche und Beschriftung außen", draggable: "Wert (ziehbare Zahl)", cover: "Jalousie (Position)", "cover-simple": "Jalousie (ohne Position)", "cover-auto": "Jalousie mit Auto-Modus", counter: "Zähler",
    stickshift: "Zustand, Stickshift", "state-color": "Zustand, ganze Bar in Zustandsfarbe", "timer-actions": "Timer, Start- und Endaktion",
    timer: "Timer", clock: "Uhr (digital)", analog: "Uhr (analog)", "bar-attribute": "Wert aus Attribut", styled: "Farben und Text",
    "battery-flow": "Batterie, Ladefluss",
    "soc-bar": "Batterie-Balken (ohne Griff, Ladefluss, Ziel)", "power-bar": "Leistungsbalken (ohne Rahmen, Wert am Ende)",
    "cover-segments": "Jalousie, segmentierte Bar", "charge-mode": "Lademodus (Stickshift mit Skala)",
    balance: "Balance (Füllung ab Mitte)", volume: "Lautstärke (Media Player)", light: "Licht-Helligkeit", "media-keys": "Medientasten (Player)",
    "scale-modes": "Skala-Beschriftung (Enden und Nullpunkt)", "double-text": "Doppelbalken (Text, Größe, Farbe und Abstand je Seite)",
    thresholds: "Schwellenfarben", "round-fill": "Runde Füllung",
    "gradient-temperature": "Farbverlauf (Temperatur)", "gradient-battery": "Farbverlauf (Batterie, Segmente)",
    "gradient-handle": "Farbverlauf (ziehbar, mit Griff)", "var-size": "Größen aus Theme-Variablen",
    "text-outside-start": "Text außen, große Schrift (0 %)", "text-outside-end": "Text außen, große Schrift (100 %)",
    "thresholds-text": "Schwellenfarben mit Textfarbe, runde Füllung",
    "double-log": "Doppelbalken, Log-Skala je Seite (E-Auto entladen / laden)",
    "rotiferashift-icons": "Rotiferashift, sechs Ebenen mit Icons und Farben",
    planumshift: "Planumshift (Kamera-Steuerung, eine Ebene je Kamera)",
    orbisshift: "Orbisshift (Ring aus zwölf Plätzen, einer je Option)",
  },
};
