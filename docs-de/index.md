---
title: slABton
---

# ![slABton](/assets/heading-light.svg#only-light)![slABton](/assets/heading-dark.svg#only-dark)

[![CI](https://github.com/arboeh/slABton/actions/workflows/ci.yml/badge.svg)](https://github.com/arboeh/slABton/actions/workflows/ci.yml)
[![CodeQL](https://github.com/arboeh/slABton/actions/workflows/dynamic/github-code-scanning/codeql/badge.svg)](https://github.com/arboeh/slABton/security/code-scanning)
[![codecov](https://codecov.io/gh/arboeh/slABton/graph/badge.svg)](https://codecov.io/gh/arboeh/slABton)
[![HACS](https://github.com/arboeh/slABton/actions/workflows/hacs.yml/badge.svg)](https://github.com/arboeh/slABton/actions/workflows/hacs.yml)
[![Release](https://img.shields.io/github/v/release/arboeh/slABton)](https://github.com/arboeh/slABton/releases)
[![Lizenz: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue.svg)](https://github.com/arboeh/slABton/blob/main/LICENSE)

Slider-Button-Bar-Karte für Home Assistant: eine Bar mit verschiebbarem Griff-Button.
Mehrere Zustände schalten, per Swipe sperren / entsperren oder einen Wert anzeigen.

<video autoplay loop muted playsinline poster="/assets/promo/slabton-promo-poster.png" style="width: 100%; border-radius: 8px; margin: 1.5rem 0;">
  <source src="/assets/promo/slabton-promo.webm" type="video/webm">
  <source src="/assets/promo/slabton-promo.mp4" type="video/mp4">
</video>

## Rotaryshift

Ein Wählrad für jede Optionsliste: ein großer runder Griff mit den Optionen drumherum. Ein Wisch oder Tipp auf den langen Arm wählt die nächste Option, auf den kurzen Arm die vorige; der lange Arm zeigt die aktive Option.

![Rotaryshift](/assets/shots/rotaryshift-light.png#only-light)![Rotaryshift](/assets/shots/rotaryshift-dark.png#only-dark)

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

Ein Rotaryshift mit Kreuz: entlang der Bar das Wählrad, zwei weitere Arme quer zur Bar wechseln zwischen Ebenen, jede Ebene mit eigenem Select. Bis zu zehn Ebenen liegen auf einem Ring um den Griff; die aktive steht auf dem Querarm, die übrigen zeigen ihr Icon oder ihren Namen. Ein Tipp auf eine Ebene oder eine Option des Wählrads wählt sie.

![Rotiferashift](/assets/shots/rotiferashift-light.png#only-light)![Rotiferashift](/assets/shots/rotiferashift-dark.png#only-dark)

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

Ein Wählrad über Ebenen mit einem festen Ring aus Tasten: den Griff zur nächsten Ebene drehen, der Ring zeigt die Elemente dieser Ebene (Schalter, Lichter, Kameras). Ein Tipp schaltet einen Schalter oder ein Licht, ein Tipp auf ein anderes Element öffnet dessen More-info. Siehe [Modus planum](modes.md#modus-planum).

![Planumshift](/assets/shots/planumshift-light.png#only-light)![Planumshift](/assets/shots/planumshift-dark.png#only-dark)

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

Ein runder Griff mit einem vollen Ring, ein Platz je Option eines `select` oder `input_select` (höchstens zwölf). Ein Tipp auf einen Platz wählt seine Option, ein Tipp auf den Griff die nächste, ein Doppeltipp die vorige. Siehe [Modus orbis](modes.md#modus-orbis).

![Orbisshift](/assets/shots/orbisshift-light.png#only-light)![Orbisshift](/assets/shots/orbisshift-dark.png#only-dark)

```yaml
type: custom:slabton-card
mode: orbis
entity: input_select.scene
name: Szene
orbis:
  direction: right
  labels: { Off: Aus }
  states:
    Eco: { color: green, icon: mdi:leaf }
```

## Stickshift

Eine feste Schaltkulisse mit einem Punkt je Zustand: ein Tipp auf einen Punkt springt direkt in diesen Zustand.

![Stickshift](/assets/shots/stickshift-light.png#only-light)![Stickshift](/assets/shots/stickshift-dark.png#only-dark)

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

Ein Kreuz aus vier Armen um einen Griff: den Griff zu einem Arm ziehen oder den Arm antippen führt seine Aktion aus, der Griff fällt zurück in die Mitte.

![Traverseshift](/assets/shots/traverseshift-light.png#only-light)![Traverseshift](/assets/shots/traverseshift-dark.png#only-dark)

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

## Funktionen

- Griffformen: rund (Standard), oval, eckig
- Griffposition: `flex` (folgt dem Wert), `fixed`, `switch`, `start`, `mid`, `end`
- Horizontal und vertikal, `ltr` und `rtl`
- Modi: `rotary` (Rotaryshift: ein Wählrad, das die Optionen eines `select` durchschaltet), `rotifera` (Rotiferashift: ein Rotaryshift mit Kreuz, das zwischen bis zu zehn Ebenen auf einem Ring wechselt, jede mit eigenem `select`), Stickshift (`stickshift:`, siehe oben), `traverse` (Traverseshift: ein Kreuz aus vier Armen, je mit eigener Aktion), `state`, `lock`, `value` (Presets Thermometer, Energy, SoC), `counter`, `timer`, `clock` (digital und analog)
- Planumshift (`mode: planum`): ein Wählrad über bis zu acht Ebenen, ein fester Ring aus zehn Tasten zeigt die Elemente (Schalter, Lichter, Kameras) der aktiven Ebene
- Orbisshift (`mode: orbis`): ein voller Ring mit einem Platz je Option eines `select` (höchstens zwölf); ein Tipp auf einen Platz wählt sie
- Analoguhr: Zifferblatt mit Stunden-, Minuten- und Sekundenzeiger im Griff (`clock.display: analog`)
- Timer: Home-Assistant-`timer.*` oder Countdown auf ein `input_datetime` / `input_date`, Pulsieren bei Ablauf, Zeitzonen
- Text in der Bar (`value_text.template`) mit einfachen Platzhaltern, ohne Templates
- Bar-Wert aus einer eigenen Entity (`bar:`)
- Doppelte Bar (`double:`): zwei Entitäten als zwei Balken auf einer Bar, die sich an einem verschiebbaren Nullpunkt treffen (nur Anzeige); jede Seite linear oder logarithmisch (`double.start.scale`, `double.end.scale`)
- Schwellenfarben (`thresholds:`) nach Wertbereich, runde Füllung (`bar_fill_rounded`), Skalenbeschriftung mit Null (`scale.labels`)
- Skala in der Bar (`scale:`): Striche, Position, Größe, Farbe, Beschriftung; stündliche Striche im Modus Uhr
- Log-Skala (`bar.scale: log`): eine logarithmische Bar für Bereiche über mehrere Größenordnungen, etwa Ladeleistung von 1 W bis 150 kW
- Modus `value` bei `input_number` / `number`: Ziehen oder Pfeiltasten setzen den Wert (`step`, `drag: false`)
- Schriftgröße und Farbe der Texte (`text:`)
- Texte auf Deutsch und Englisch, Sprache folgt Home Assistant
- Aktionen Klick, Doppelklick, Halten
- Icon je Zustand, Positionszahl oder Text im Griff
- Optionale separate Schalter bei Start, Mitte, Ende
- Schalter zeigen den Zustand ihrer eigenen Entity: Icon und Icon-Farbe je Zustand (`switches.<slot>.states`)
- Griff-Zonen (`handle_zones`): eigene Aktionen und eigenes Griff-Icon bei Start, Mitte und Ende
- Stickshift (`stickshift:`): feste Schaltkulisse mit einem anklickbaren Punkt je Zustand, optional eigene Aktion je Punkt
- Material-3-Look: tonale Bahn, gefüllter Griff mit Icon, das auf jeder Farbe lesbar bleibt, Hover-, Fokus- und Druck-Zustandsebenen
- Timer-Aktionen (`timer.start_action`, `timer.end_action`) und Swipe zum Starten oder Stoppen eines Timers
- Header und Header-Icon
- Animationen: `none`, `slide`, `fade`, `pulse`, `shimmer` (beachtet reduzierte Bewegung)
- Theme-fähig, Farben und CSS-Variablen überschreibbar
- Balance: `bar.origin` füllt die Bar ab der Mitte oder einem Wert (Balance, Leistung gegen Einspeisung)
- Segmentierte Bar (`bar.segments`): Lamellen oder Pegel-Segmente, ganze Segmente aktiv oder inaktiv
- Lautstärke und Licht: Player-Lautstärke und Licht-Helligkeit aus der Bar setzen (`bar.attribute`)
- Media Keys: Stickshift mit vorherigem / nächstem Titel, Stopp, Pause und Play für einen `media_player.*`
- Ladefluss (`bar.charging_entity`): ein Lichtband läuft über die Füllung, solange der Akku lädt oder entlädt
- Target-Marke (`target:`): ein zweiter Wert als nur lesbare Marke auf der Bar
- Aktionen auf dem Wert-Text (`value_text.tap_action` u. a.), wenn der Text außerhalb der Bar steht
- Visueller Editor
