"""Render card screenshots for the docs from the demo page (docs/demo-app).

Usage (after `npm run build`; set CHROMIUM_PATH to reuse an installed Chromium):
    pip install -r requirements-screenshots.txt
    python scripts/docs-screenshots.py

    python scripts/docs-screenshots.py --gallery          # only the README gallery shots
    python scripts/docs-screenshots.py balance volume     # only the named shots

Writes docs/assets/shots/<name>-light.png and <name>-dark.png. Without arguments the folder is cleared
and every shot is rendered; with shot names or --gallery only those files are rewritten.
The clock is frozen so the output is reproducible. The demo page supplies the
mock Home Assistant entities and real MDI icons.
"""

import argparse
import functools
import http.server
import os
import pathlib
import shutil
import sys
import threading
from typing import Any

from playwright.sync_api import Page, sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEMO = ROOT / "docs" / "demo-app"
OUT = ROOT / "docs" / "assets" / "shots"

# Frozen time: Berlin shows 12:10:30 on 2026-11-15.
FIXED_TIME = "2026-11-15T11:10:30Z"
STAGE_WIDTH_PX = 560

HEATING = "input_select.heating_mode"
STATES_WITH_ICONS = [
    {"value": "Off", "icon": "mdi:power"},
    {"value": "Auto", "icon": "mdi:calendar-clock"},
    {"value": "On", "icon": "mdi:fire"},
    {"value": "Idle", "icon": "mdi:sleep"},
]
BERLIN_ANALOG = {"display": "analog", "time_zone": "Europe/Berlin", "seconds": True, "face": {"numbers": "quarters"}}

# Output name -> card config (type is added automatically).
SHOTS: dict[str, dict[str, Any]] = {
    # State and switches
    "state": {"entity": HEATING, "name": "Heating", "icon": "mdi:radiator", "states": STATES_WITH_ICONS},
    # Name kept for the docs links (Schritt 6 renames it with them); the option behind it is gone, the handle now stays inside the bar.
    "state-overhang": {"entity": HEATING, "name": "Oval handle", "handle_shape": "oval", "states": STATES_WITH_ICONS},
    "state-vertical": {"entity": HEATING, "name": "Vertical", "orientation": "vertical", "length": 180, "states": STATES_WITH_ICONS},
    "switches": {
        "entity": HEATING,
        "states": STATES_WITH_ICONS,
        "switches": {
            "start": {"icon": "mdi:power", "tap_action": {"action": "none"}},
            "mid": {"icon": "mdi:cog", "tap_action": {"action": "none"}},
            "end": {"icon": "mdi:fire", "tap_action": {"action": "none"}},
        },
    },
    # 1.2.0: switch states, handle zones, stickshift
    "switch-states": {
        "entity": "cover.living_room", "name": "Living room shutter", "handle_content": "icon",
        "switches": {
            "end": {
                "entity": "sensor.cover_living_room_mode", "icon": "mdi:calendar-clock", "name": "Auto / Stop",
                "tap_action": {"action": "none"},
                "states": [
                    {"value": "auto", "icon": "mdi:calendar-clock", "color": "green"},
                    {"value": "heat_protection", "icon": "mdi:weather-sunny", "color": "orange"},
                    {"value": "off", "icon": "mdi:power", "color": "grey"},
                ],
            },
        },
    },
    "handle-zones": {
        "entity": "cover.living_room", "name": "Living room shutter", "handle_content": "icon",
        "handle_zones": {
            "end": {
                "entity": "sensor.cover_living_room_mode",
                "states": [
                    {"value": "auto", "icon": "mdi:calendar-clock", "color": "green"},
                    {"value": "off", "icon": "mdi:power", "color": "grey"},
                ],
            },
        },
    },
    "stickshift": {
        "entity": HEATING, "name": "Stickshift", "stickshift": True, "thickness": 64, "handle_size": 88,
        "states": [
            {"value": "Off", "icon": "mdi:power", "color": "blue"},
            {"value": "Auto", "icon": "mdi:calendar-clock", "color": "green"},
            {"value": "On", "icon": "mdi:fire", "color": "red"},
        ],
    },
    # Lock, value, counter
    "lock": {"entity": "lock.front_door", "name": "Front door", "mode": "lock"},
    "value": {"entity": "sensor.living_room_temperature", "mode": "value", "preset": "thermometer", "name": "Living room"},
    "value-scale": {"entity": "sensor.battery_soc", "mode": "value", "preset": "soc", "name": "Battery", "scale": {"ticks": 10, "labels": True}},
    "counter": {"entity": "counter.guests", "name": "Guests", "value_text": {"template": "{value} of 10"}, "counter": {"max": 10}},
    # Timer
    "timer": {"entity": "timer.sauna", "name": "Sauna", "timer": {"info": "{state}"}},
    "timer-paused": {"entity": "timer.tea", "name": "Tea", "timer": {"info": "{state}"}},
    "timer-date": {
        "entity": "input_datetime.festival", "mode": "timer", "name": "Festival",
        "timer": {"info": "{remaining_text} to go", "span": 7},
    },
    "timer-vertical": {"entity": "timer.sauna", "name": "Sauna", "orientation": "vertical", "length": 200, "timer": {"info": "{remaining}"}},
    # Clock
    "clock-digital": {"mode": "clock", "name": "Berlin", "clock": {"time_zone": "Europe/Berlin", "hour_format": 24, "seconds": True}},
    "clock-analog": {"mode": "clock", "name": "Berlin", "thickness": 56, "handle_size": 64, "clock": BERLIN_ANALOG},
    "clock-large": {
        "mode": "clock", "name": "New York", "thickness": 40, "handle_size": 112,
        "clock": {"display": "analog", "time_zone": "America/New_York", "hour_format": 12, "seconds": True, "face": {"numbers": "all"}},
    },
    "clock-colors": {
        "mode": "clock", "name": "Colors", "thickness": 56, "handle_size": 72,
        "fill_color": "#ff9800", "bar_color": "#37474f", "handle_color": "#fff8e1",
        "styles": {"dial-color": "#ff6f00", "hands-color": "#263238", "second-hand-color": "#d32f2f"},
        "clock": BERLIN_ANALOG,
    },
    # Bar value, colors, header, text
    "bar-entity": {
        "entity": "timer.sauna", "name": "Sauna", "value_text": {"template": "{value}"},
        "bar": {"entity": "sensor.living_room_temperature", "min": 0, "max": 40, "unit": "°C", "decimals": 1},
    },
    "colors": {
        "entity": "sensor.battery_soc", "mode": "value", "preset": "soc", "name": "Battery",
        "bar_color": "#263238", "fill_color": "#4caf50", "handle_color": "#e8f5e9", "text_color": "#1b5e20",
        "scale": {"ticks": 10},
    },
    "colors-warm": {
        "entity": HEATING, "name": "Heating", "icon": "mdi:radiator", "states": STATES_WITH_ICONS,
        "bar_color": "#4e342e", "fill_color": "#ff7043", "handle_color": "#fff3e0", "handle_shape": "square",
    },
    "state-color": {
        "entity": HEATING, "name": "Heating", "icon": "mdi:radiator", "bar_state_color": True,
        "states": [
            {"value": "Off", "icon": "mdi:power", "color": "blue"},
            {"value": "Auto", "icon": "mdi:calendar-clock", "color": "green"},
            {"value": "On", "icon": "mdi:fire", "color": "red"},
            {"value": "Idle", "icon": "mdi:sleep", "color": "orange"},
        ],
    },
    "header-icon-right": {"entity": HEATING, "name": "Heating", "icon": "mdi:radiator", "header_icon_position": "right", "states": STATES_WITH_ICONS},
    "header-bottom": {"entity": HEATING, "name": "Heating", "icon": "mdi:radiator", "header_position": "bottom", "states": STATES_WITH_ICONS},
    "header-text": {
        "entity": HEATING, "name": "Heating", "icon": "mdi:radiator", "states": STATES_WITH_ICONS,
        "text": {"header": {"font_size": 18, "color": "#ff9800", "icon_color": "#2196f3"}},
    },
    "text-appearance": {
        "entity": "timer.tea", "name": "Tea", "icon": "mdi:timer-outline",
        "value_text": {"template": "{state}"},
        "thickness": 56, "handle_size": 52,
        "text": {
            "header": {"font_size": 16, "color": "#ff9800", "icon_color": "#2196f3"},
            "value": {"font_size": 14},
        },
    },
}

# README gallery: the same cards as the gallery examples in docs/demo-app/examples.js (generic entity names).
GALLERY_SHOTS: dict[str, dict[str, Any]] = {
    "soc-bar": {
        "entity": "sensor.battery_soc", "mode": "value", "name": "Battery", "header_align": "center",
        "header_icon_position": "none", "thickness": 42, "handle_shape": "none", "handle_content": "none",
        "value_text": {"template": "{value}", "align": "center", "valign": "center"},
        "fill_color": "#4caf50", "border_radius": 12, "decimals": 0, "unit": "%",
        "bar": {"charging_entity": "input_select.battery_state"},
        "target": {"entity": "sensor.battery_charge_limit", "placement": "center"},
    },
    "power-bar": {
        "entity": "sensor.home_power", "mode": "value", "header_position": "none", "card_frame": False,
        "thickness": 32, "handle_shape": "none", "handle_content": "none", "min": 0, "max": 12000, "decimals": 0,
        "border_radius": 10, "fill_color": "#ff9800",
        "value_text": {"template": "{value}", "align": "end", "valign": "center"},
    },
    "cover-segments": {
        "entity": "cover.living_room", "name": "Living room shutter", "handle_shape": "square",
        "bar": {"segments": {"count": 25, "gap": 2, "on_color": "#2196f3", "off_color": "#757575"}},
    },
    "charge-mode": {
        "entity": "select.charger_mode", "name": "Charge mode", "icon": "mdi:ev-station", "stickshift": True,
        "thickness": 56, "handle_size": 76,
        "states": [
            {"value": "Off", "icon": "mdi:power", "color": "grey"},
            {"value": "Solar", "icon": "mdi:weather-sunny", "color": "green"},
            {"value": "Min+Solar", "icon": "mdi:solar-power-variant", "color": "orange"},
            {"value": "Fast", "icon": "mdi:flash", "color": "red"},
        ],
        "scale": {"ticks": 3, "labels": True, "labels_placement": "outside"},
    },
    "balance": {
        "entity": "input_number.balance", "mode": "value", "name": "Balance", "icon": "mdi:scale-balance",
        "bar": {"origin": "center"},
    },
    "volume": {
        "entity": "media_player.speaker", "mode": "value", "name": "Volume", "icon": "mdi:volume-high",
        "bar": {"attribute": "volume_level", "unit": "%"},
    },
    "light": {
        "entity": "light.ceiling", "mode": "value", "name": "Ceiling light",
        "bar": {"attribute": "brightness", "unit": "%"},
    },
    "media-keys": {"entity": "media_player.speaker", "name": "Speaker", "stickshift": True},
    "double-bar": {
        "mode": "value", "name": "Battery and power", "thickness": 36,
        "double": {
            "zero": 40,
            "value_text": {"position": "outside", "side": "start", "baseline": "baseline", "gap": 8},
            "start": {
                "entity": "sensor.battery_soc", "unit": "%", "decimals": 0, "color": "#4caf50",
                "value_text": {"align": "end", "gap": 4},
            },
            "end": {
                "entity": "sensor.home_power", "min": 0, "max": 6000, "unit": "W", "decimals": 0, "color": "#ff9800",
                "value_text": {"align": "start", "gap": 20},
            },
        },
        "text": {"start": {"font_size": 18, "color": "#4caf50"}, "end": {"font_size": 12, "color": "#ff9800"}},
    },
    "scale-labels": {
        "entity": "input_number.balance", "mode": "value", "name": "Scale labels", "icon": "mdi:scale-balance", "decimals": 0,
        "bar": {"origin": "center", "min": -100, "max": 100},
        "scale": {"ticks": 4, "labels": "ends_zero", "labels_placement": "outside"},
    },
    "thresholds": {
        "entity": "sensor.home_power", "mode": "value", "name": "Grid power", "icon": "mdi:flash",
        "thickness": 36, "handle_shape": "none", "handle_content": "none", "decimals": 0,
        "bar": {"min": 0, "max": 12000, "unit": "W"},
        "value_text": {"template": "{value}", "align": "center", "valign": "center"},
        "thresholds": [
            {"from": 0, "color": "green"}, {"from": 2000, "color": "yellow"},
            {"from": 4000, "color": "orange"}, {"from": 8000, "color": "red"},
        ],
    },
    "round-fill": {
        "entity": "sensor.battery_soc", "mode": "value", "name": "Battery", "icon": "mdi:battery",
        "thickness": 36, "handle_shape": "none", "handle_content": "none", "border_radius": 18,
        "fill_color": "#4caf50", "bar_fill_rounded": True, "decimals": 0, "unit": "%",
        "value_text": {"template": "{value}", "align": "center", "valign": "center"},
    },
    # 1.6.0: gradient fill, sizes from theme variables, value text outside with a large font, threshold text colors.
    # `--demo-bar-thickness` / `--demo-handle-size` come from demo.css.
    "gradient-temperature": {
        "entity": "sensor.living_room_temperature", "mode": "value", "preset": "thermometer", "name": "Living room",
        "min": 10, "max": 30,
        "bar": {"gradient": [
            {"value": 10, "color": "#2196f3"}, {"value": 20, "color": "#4caf50"}, {"value": 30, "color": "#f44336"},
        ]},
    },
    "gradient-battery": {
        "entity": "sensor.battery_soc", "mode": "value", "name": "Battery", "icon": "mdi:battery", "decimals": 0, "unit": "%",
        "bar": {
            "segments": {"count": 20, "gap": 2},
            "gradient": [
                {"value": 0, "color": "#f44336"}, {"value": 30, "color": "#ffc107"},
                {"value": 60, "color": "#4caf50"}, {"value": 100, "color": "#4caf50"},
            ],
        },
    },
    "gradient-handle": {
        "entity": "input_number.target_temperature", "mode": "value", "name": "Target temperature",
        "bar": {"gradient": [
            {"value": 15, "color": "#2196f3"}, {"value": 20, "color": "#4caf50"}, {"value": 25, "color": "#f44336"},
        ]},
    },
    "var-size": {
        "entity": "input_number.target_temperature", "mode": "value", "name": "Target temperature",
        "thickness": "var(--demo-bar-thickness, 36px)", "handle_size": "var(--demo-handle-size, 44px)",
    },
    "text-outside-start": {
        "entity": "sensor.level_empty", "mode": "value", "name": "Level at 0 %", "thickness": 40, "handle_size": 48,
        "decimals": 0, "unit": "%", "handle_content": "text", "value_text": {"position": "outside"},
        "styles": {"handle-text-size": "28px"},
    },
    "text-outside-end": {
        "entity": "sensor.level_full", "mode": "value", "name": "Level at 100 %", "thickness": 40, "handle_size": 48,
        "decimals": 0, "unit": "%", "handle_content": "text", "value_text": {"position": "outside"},
        "styles": {"handle-text-size": "28px"},
    },
    "thresholds-text": {
        "entity": "sensor.home_power", "mode": "value", "name": "Grid power", "thickness": 28, "handle_shape": "none",
        "handle_content": "text", "border_radius": 14, "bar_fill_rounded": True, "decimals": 0,
        "bar": {"min": 0, "max": 6000, "unit": "W"}, "value_text": {"position": "outside"},
        "thresholds": [
            {"from": 0, "color": "#4caf50", "text_color": "#4caf50"},
            {"from": 2000, "color": "#ffc107", "text_color": "#ffc107"},
            {"from": 4000, "color": "#f44336", "text_color": "#f44336"},
        ],
    },
    # 1.7.0: shift modes (same cards as the demo examples with the same ids) and the logarithmic bar.
    "rotaryshift": {
        "mode": "rotary", "entity": HEATING, "name": "Heating mode",
        "rotaryshift": {"direction": "right", "sign": "led"},
    },
    "rotaryshift-full": {
        "mode": "rotary", "entity": HEATING, "name": "Heating mode", "bar_length": "full", "handle_effect": "raised",
        "styles": {"bar-border": "2px solid var(--primary-color)", "handle-border": "2px solid var(--card-background-color)"},
        "rotaryshift": {
            "show": "icon",
            "icons": {"Off": "mdi:power", "Auto": "mdi:calendar-clock", "On": "mdi:fire", "Idle": "mdi:sleep"},
        },
    },
    "rotiferashift": {
        "mode": "rotifera", "name": "Heating", "start_level": 1, "handle_size": 130,
        "levels": [
            {"name": "Sound", "entity": "select.heating_sound"},
            {"name": "Default", "entity": HEATING},
            {"name": "Settings", "entity": "select.heating_settings"},
        ],
        "rotiferashift": {"sign": "led"},
    },
    # The camera card of the README (same card as the demo example `planumshift`), on its lawn level.
    "planumshift": {'mode': 'planum',
     'name': 'Cameras',
     'planumshift': {'show': 'text'},
     'levels': [{'name': 'all',
                 'icon': 'mdi:view-grid',
                 'items': [{'entities': ['switch.lawn_cam_detect',
                                         'switch.lawn_cam_motion',
                                         'switch.lawn_cam_recordings',
                                         'switch.lawn_cam_snapshots'],
                            'icon': 'mdi:grass',
                            'icon_off': 'mdi:eye-off'},
                           {'entity': 'switch.garden_cam_armed',
                            'icon': 'mdi:flower',
                            'icon_off': 'mdi:eye-off',
                            'tap_action': {'action': 'perform-action',
                                           'perform_action': 'script.camera_privacy',
                                           'data': {'camera': 'garden'}}},
                           {'entities': ['switch.door_cam_stream', 'switch.door_cam_detect'],
                            'icon': 'mdi:door',
                            'icon_off': 'mdi:eye-off',
                            'tap_action': {'action': 'perform-action',
                                           'perform_action': 'script.camera_privacy',
                                           'data': {'camera': 'door'}}},
                           {'entities': ['switch.hall_cam_stream', 'switch.hall_cam_detect'],
                            'icon': 'mdi:coat-rack',
                            'icon_off': 'mdi:eye-off',
                            'tap_action': {'action': 'perform-action',
                                           'perform_action': 'script.camera_privacy',
                                           'data': {'camera': 'hall'}}},
                           {'entity': 'input_boolean.audio_detection',
                            'icon': 'mdi:ear-hearing',
                            'icon_off': 'mdi:ear-hearing-off'}]},
                {'name': 'lawn',
                 'icon': 'mdi:grass',
                 'color': '#43a047',
                 'hold_action': {'action': 'more-info', 'entity': 'camera.lawn'},
                 'items': [None,
                           {'entity': 'switch.lawn_cam_detect', 'icon': 'mdi:motion-sensor', 'icon_off': 'mdi:motion-sensor-off'},
                           {'entity': 'switch.lawn_cam_motion', 'icon': 'mdi:run', 'icon_off': 'mdi:run'},
                           {'entity': 'switch.lawn_cam_recordings', 'icon': 'mdi:record-rec', 'icon_off': 'mdi:record'},
                           {'entity': 'switch.lawn_cam_snapshots', 'icon': 'mdi:camera', 'icon_off': 'mdi:camera-off'},
                           {'entity': 'switch.lawn_cam_audio_detection', 'icon': 'mdi:microphone', 'icon_off': 'mdi:microphone-off'},
                           {'entity': 'camera.lawn', 'icon': 'mdi:video', 'icon_off': 'mdi:video'},
                           None,
                           None,
                           None]},
                {'name': 'garden',
                 'icon': 'mdi:flower',
                 'color': '#fb8c00',
                 'states': [{'entity': 'switch.garden_cam_armed', 'value': 'on', 'color': '#db4437'},
                            {'entity': 'select.garden_cam_position', 'value': 'back', 'icon': 'mdi:grass'}],
                 'hold_action': {'action': 'more-info', 'entity': 'camera.garden'},
                 'items': [{'entity': 'switch.garden_cam_armed',
                            'icon': 'mdi:shield-check',
                            'icon_off': 'mdi:shield-off',
                            'tap_action': {'action': 'perform-action',
                                           'perform_action': 'script.camera_privacy',
                                           'data': {'camera': 'garden'}}},
                           {'entity': 'switch.garden_cam_detect', 'icon': 'mdi:motion-sensor', 'icon_off': 'mdi:motion-sensor-off'},
                           {'entity': 'switch.garden_cam_motion', 'icon': 'mdi:run', 'icon_off': 'mdi:run'},
                           {'entity': 'switch.garden_cam_recordings', 'icon': 'mdi:record-rec', 'icon_off': 'mdi:record'},
                           {'entity': 'switch.garden_cam_snapshots', 'icon': 'mdi:camera', 'icon_off': 'mdi:camera-off'},
                           {'entity': 'switch.garden_cam_audio_detection',
                            'icon': 'mdi:microphone',
                            'icon_off': 'mdi:microphone-off'},
                           {'entity': 'camera.garden', 'icon': 'mdi:video', 'icon_off': 'mdi:video'},
                           {'entity': 'binary_sensor.garden_cam_stream_alert',
                            'icon': 'mdi:alert-circle',
                            'icon_off': 'mdi:check-circle-outline'},
                           {'entity': 'select.garden_cam_position',
                            'icon': 'mdi:pan-horizontal',
                            'tap_action': {'action': 'perform-action',
                                           'perform_action': 'select.select_next',
                                           'target': {'entity_id': 'select.garden_cam_position'}}},
                           None]},
                {'name': 'door',
                 'icon': 'mdi:door',
                 'hold_action': {'action': 'more-info', 'entity': 'camera.door'},
                 'items': [{'entities': ['switch.door_cam_stream', 'switch.door_cam_detect'],
                            'icon': 'mdi:shield-check',
                            'icon_off': 'mdi:shield-off',
                            'tap_action': {'action': 'perform-action',
                                           'perform_action': 'script.camera_privacy',
                                           'data': {'camera': 'door'}}},
                           {'entity': 'switch.door_cam_detect', 'icon': 'mdi:motion-sensor', 'icon_off': 'mdi:motion-sensor-off'},
                           {'entity': 'switch.door_cam_motion', 'icon': 'mdi:run', 'icon_off': 'mdi:run'},
                           {'entity': 'switch.door_cam_recordings', 'icon': 'mdi:record-rec', 'icon_off': 'mdi:record'},
                           {'entity': 'switch.door_cam_snapshots', 'icon': 'mdi:camera', 'icon_off': 'mdi:camera-off'},
                           {'entity': 'switch.door_cam_audio_detection', 'icon': 'mdi:microphone', 'icon_off': 'mdi:microphone-off'},
                           {'entity': 'camera.door', 'icon': 'mdi:video', 'icon_off': 'mdi:video'},
                           {'entity': 'binary_sensor.door_cam_stream_alert',
                            'icon': 'mdi:alert-circle',
                            'states': [{'value': 'on', 'color': '#db4437', 'animation': 'pulse', 'badge': True}],
                            'icon_off': 'mdi:check-circle-outline'},
                           None,
                           None]},
                {'name': 'hall',
                 'icon': 'mdi:coat-rack',
                 'hold_action': {'action': 'more-info', 'entity': 'camera.hall'},
                 'items': [{'entities': ['switch.hall_cam_stream', 'switch.hall_cam_detect'],
                            'icon': 'mdi:shield-check',
                            'icon_off': 'mdi:shield-off',
                            'tap_action': {'action': 'perform-action',
                                           'perform_action': 'script.camera_privacy',
                                           'data': {'camera': 'hall'}}},
                           {'entity': 'switch.hall_cam_detect', 'icon': 'mdi:motion-sensor', 'icon_off': 'mdi:motion-sensor-off'},
                           {'entity': 'switch.hall_cam_motion', 'icon': 'mdi:run', 'icon_off': 'mdi:run'},
                           {'entity': 'switch.hall_cam_recordings', 'icon': 'mdi:record-rec', 'icon_off': 'mdi:record'},
                           {'entity': 'switch.hall_cam_snapshots', 'icon': 'mdi:camera', 'icon_off': 'mdi:camera-off'},
                           {'entity': 'switch.hall_cam_audio_detection', 'icon': 'mdi:microphone', 'icon_off': 'mdi:microphone-off'},
                           {'entity': 'camera.hall', 'icon': 'mdi:video', 'icon_off': 'mdi:video'},
                           {'entity': 'binary_sensor.hall_cam_stream_alert',
                            'icon': 'mdi:alert-circle',
                            'icon_off': 'mdi:check-circle-outline'},
                           None,
                           None]}],
     'styles': {'ring-opacity': '0.4', 'ring-mixed-opacity': '0.7'},
     'start_level': 1},
    # 2.0.0: six levels on the level ring, with icons and the values of the inactive levels on petals (same card as the demo example `rotiferashift-icons`).
    "rotiferashift-icons": {
        "mode": "rotifera", "name": "Home", "start_level": 1, "handle_size": 130, "level_wrap": True, "level_values": "show",
        "levels": [
            {"name": "Sound", "icon": "mdi:volume-high", "entity": "select.heating_sound"},
            {
                "name": "Heating", "icon": "mdi:radiator", "entity": HEATING, "show": "icon",
                "icons": {"Off": "mdi:power", "Auto": "mdi:calendar-clock", "On": "mdi:fire", "Idle": "mdi:sleep"},
            },
            {"name": "Settings", "icon": "mdi:tune-variant", "entity": "select.heating_settings"},
            {
                "name": "Charger", "icon": "mdi:ev-station", "entity": "select.charger_mode", "show": "icon",
                "icons": {"Off": "mdi:power", "Solar": "mdi:weather-sunny", "Min+Solar": "mdi:solar-power-variant", "Fast": "mdi:flash"},
            },
            {
                "name": "Battery", "icon": "mdi:battery", "entity": "input_select.battery_state", "show": "icon",
                "icons": {"charging": "mdi:battery-charging", "discharging": "mdi:battery-minus", "idle": "mdi:battery"},
            },
            {"name": "Frost", "icon": "mdi:snowflake", "entity": "select.heating_extra"},
        ],
        "rotiferashift": {"sign": "led"},
    },
    # 2.2.0: orbisshift on the select of the demo example, with texts on the arc instead of icons.
    "orbisshift": {
        "mode": "orbis", "entity": "input_select.living_scene", "name": "Scene", "handle_size": 100,
        "orbis": {"labels": {"Cinema": "Movie"}, "states": {"Night": {"color": "#3949ab"}, "Party": {"color": "#d81b60"}}},
    },
    "traverseshift": {
        "mode": "traverse", "name": "Ceiling light", "handle_size": 56, "thickness": 32,
        "traverseshift": {
            "arms": "icon",
            "up": {"icon": "mdi:plus", "tap_action": {"action": "none"}},
            "down": {"icon": "mdi:minus", "tap_action": {"action": "none"}},
            "left": {"icon": "mdi:lightbulb-off", "tap_action": {"action": "none"}},
            "right": {"icon": "mdi:lightbulb-on", "tap_action": {"action": "none"}},
        },
    },
    "log-scale": {
        "entity": "sensor.home_power", "mode": "value", "name": "Charging power", "icon": "mdi:flash",
        "bar": {"scale": "log", "min": 1000, "max": 150000, "unit": "W", "decimals": 0},
        "scale": {"labels": "all"},
    },
    # 1.8.0: log scale per side of the double bar, with the zero point off center (same card as the demo example `double-log`).
    "double-log": {
        "mode": "value", "name": "EV power", "thickness": 32, "decimals": 0,
        "double": {
            "zero": 30,
            "value_text": {"position": "inside"},
            "start": {
                "name": "Discharging", "entity": "sensor.ev_discharge_power", "unit": "W",
                "min": 1, "max": 10000, "scale": "log", "color": "#2196f3",
            },
            "end": {
                "name": "Charging", "entity": "sensor.home_power", "min": 0, "max": 11000, "scale": "linear", "color": "#4caf50",
            },
        },
    },
}
ALL_SHOTS: dict[str, dict[str, Any]] = {**SHOTS, **GALLERY_SHOTS}

STAGE_CSS = (
    f"#stage {{ width: {STAGE_WIDTH_PX}px; border: 0 !important; min-height: 0 !important; }}"
    " body { background: transparent !important; }"
)

RENDER_JS = """
(config) => {
  const stage = document.getElementById("stage");
  stage.replaceChildren();
  const card = document.createElement("slabton-card");
  card.setConfig({ type: "custom:slabton-card", ...config });
  card.hass = window.SLABTON_MOCK.hass;
  stage.appendChild(card);
}
"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format: str, *args: Any) -> None:
        """Silence per-request logging."""


def serve_demo() -> tuple[http.server.ThreadingHTTPServer, str]:
    """Serve docs/demo-app on a free local port (fetch() of icons.json needs http)."""
    handler = functools.partial(QuietHandler, directory=str(DEMO))
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_address[1]}/index.html"


def select_shots(argv: list[str]) -> tuple[dict[str, dict[str, Any]], bool]:
    """Return the shots to render and whether they are all of them (then the output folder is cleared first)."""
    parser = argparse.ArgumentParser(description="Render the docs card screenshots.")
    parser.add_argument("names", nargs="*", help="shot names to render (default: all)")
    parser.add_argument("--gallery", action="store_true", help="render only the README gallery shots")
    args = parser.parse_args(argv)
    names = [*args.names, *(GALLERY_SHOTS if args.gallery else [])]
    if not names:
        return ALL_SHOTS, True
    unknown = [name for name in names if name not in ALL_SHOTS]
    if unknown:
        sys.exit(f"unknown shot(s): {', '.join(unknown)}")
    return {name: ALL_SHOTS[name] for name in names}, False


def capture(page: Page, theme: str, shots: dict[str, dict[str, Any]]) -> None:
    for name, config in shots.items():
        page.evaluate(RENDER_JS, config)
        page.wait_for_timeout(250)
        page.locator("#stage").screenshot(path=str(OUT / f"{name}-{theme}.png"))


def main() -> None:
    shots, clear_output = select_shots(sys.argv[1:])
    built = ROOT / "dist" / "slabton.js"
    if not built.exists():
        sys.exit("dist/slabton.js missing, run `npm run build` first")
    shutil.copyfile(built, DEMO / "slabton.js")
    if clear_output:
        shutil.rmtree(OUT, ignore_errors=True)
    OUT.mkdir(parents=True, exist_ok=True)
    server, url = serve_demo()
    try:
        with sync_playwright() as p:
            # Optional: CHROMIUM_PATH points at an existing chrome executable (skips `playwright install`).
            browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH") or None)
            context = browser.new_context(
                viewport={"width": 700, "height": 900},
                device_scale_factor=2,
                reduced_motion="reduce",
                locale="en-US",
                timezone_id="UTC",
                color_scheme="light",
            )
            page = context.new_page()
            page.clock.set_fixed_time(FIXED_TIME)
            page.goto(url)
            page.add_style_tag(content=STAGE_CSS)
            page.wait_for_selector("slabton-card")
            capture(page, "light", shots)
            page.click("#theme")
            page.wait_for_timeout(200)
            capture(page, "dark", shots)
            browser.close()
    finally:
        server.shutdown()
    print(f"wrote {len(shots) * 2} images to {OUT}")


if __name__ == "__main__":
    main()
