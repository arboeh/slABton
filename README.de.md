<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/heading-dark.svg">
  <img alt="slABton" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/heading-light.svg" height="40">
</picture>

[![CI](https://github.com/arboeh/slABton/actions/workflows/ci.yml/badge.svg)](https://github.com/arboeh/slABton/actions/workflows/ci.yml)
[![CodeQL](https://github.com/arboeh/slABton/actions/workflows/dynamic/github-code-scanning/codeql/badge.svg)](https://github.com/arboeh/slABton/security/code-scanning)
[![codecov](https://codecov.io/gh/arboeh/slABton/graph/badge.svg)](https://codecov.io/gh/arboeh/slABton)
[![Docs](https://github.com/arboeh/slABton/actions/workflows/docs.yml/badge.svg)](https://slabton.de/de/)
[![HACS](https://github.com/arboeh/slABton/actions/workflows/hacs.yml/badge.svg)](https://github.com/arboeh/slABton/actions/workflows/hacs.yml)
[![Release](https://img.shields.io/github/v/release/arboeh/slABton)](https://github.com/arboeh/slABton/releases)
[![Lizenz: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue.svg)](LICENSE)

[English](README.md) | **Deutsch**

Slider-Button-Bar-Karte für Home Assistant: eine Bar mit verschiebbarem Griff-Button.
Mehrere Zustände schalten, per Swipe sperren / entsperren oder einen Wert anzeigen.

**[Dokumentation](https://slabton.de/de/)** · **[Live-Demo](https://slabton.de/de/demo/)**

**Installation:** in HACS nach **slABton** suchen ([Details](#installation)).

![slABton Promo-Video](https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/promo/slabton-promo.gif)

## Rotaryshift

Ein Wählrad für jede Optionsliste: ein großer runder Griff mit den Optionen drumherum. Ein Wisch oder Tipp auf den langen Arm wählt die nächste Option, auf den kurzen Arm die vorige; der lange Arm zeigt die aktive Option. Ein Tipp auf die Marke einer Option am Wählrad wählt sie direkt (ab `handle_size: 80`; `direct_select: false` schaltet das ab).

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

Ein Rotaryshift mit Kreuz: entlang der Bar das Wählrad, zwei weitere Arme quer zur Bar wechseln zwischen Ebenen, jede Ebene mit eigenem Select. Bis zu zehn Ebenen liegen auf einem Ring um den Griff; die aktive steht auf dem Querarm, die übrigen zeigen ihr Icon oder ihren Namen. Der Ring dreht sich, ein Tipp auf eine Ebene oder auf eine Marke des Wählrads wählt sie direkt. `level_values: show` setzt den Wert jeder Ebene neben ihren Platz am Ring, `rotiferashift.ring_width` macht den Ring breiter, und `remember_level: true` zeigt nach einem Neuladen die zuletzt gewählte Ebene.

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

Ein Wählrad über Ebenen mit einem festen Ring aus Tasten: den Griff zur nächsten Ebene drehen, der Ring um den Griff zeigt die Elemente dieser Ebene (Schalter, Lichter, Kameras). Ein Tipp schaltet einen Schalter oder ein Licht, ein Tipp auf ein anderes Element öffnet dessen More-info. Regeln (`states:`) färben ein Element oder eine Ebene nach ihrem Zustand, ein Fächer aus Stücken um die Mitte des Griffs markiert die Ebenen, die Aufmerksamkeit brauchen.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/planumshift-dark.png">
  <img alt="Planumshift mit der Kamera-Steuerung einer Ebene im Ring" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/planumshift-light.png" width="480">
</picture>

Das Bild zeigt die Kamera-Karte eines echten Dashboards, mit erfundenen Entities: eine Ebene für alle Kameras, danach eine Ebene je Kamera.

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

Die ganze Karte mit fünf Ebenen ist das Beispiel **Planumshift** in der [Demo](https://slabton.de/de/demo/). Das Bild zeigt die Ebene `lawn`: ihre `color` färbt Griff und Ring, der rote Fächer zeigt auf die Ebene `door`, die einen Alarm hat. Farben für alle Tasten auf einmal kommen aus `styles:`, siehe [Planumshift-Ring](docs-de/appearance.md#planumshift-ring).

## Orbisshift

Ein runder Griff mit einem vollen Ring, ein Platz je Option eines `select` oder `input_select` (höchstens zwölf); die Plätze teilen sich den ganzen Kreis. Ein Tipp auf einen Platz wählt seine Option, ein Tipp auf den Griff nimmt die nächste, ein Doppeltipp die vorige. Eine LED am Griff zeigt auf die aktive Option; Halten des Griffs führt eine Halte-Aktion aus (standardmäßig More-Info). `orbis.states` gibt Optionen eine eigene Farbe, ein eigenes Icon oder eine Animation.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/orbisshift-dark.png">
  <img alt="Orbisshift mit den Szenen eines Wohnzimmers auf einem vollen Ring" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/orbisshift-light.png" width="480">
</picture>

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

Alle Optionen, Regeln und Halte-Aktionen: [Modus orbis](docs-de/modes.md#modus-orbis).

## Stickshift

Eine feste Schaltkulisse mit einem Punkt je Zustand: ein Tipp auf einen Punkt springt direkt in diesen Zustand.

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

Ein Kreuz aus vier Armen um einen Griff: den Griff zu einem Arm ziehen oder den Arm antippen führt seine Aktion aus, der Griff fällt zurück in die Mitte.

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

## Galerie

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/state-dark.png">
  <img alt="Modus state" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/state-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/clock-analog-dark.png">
  <img alt="Analoguhr" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/clock-analog-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/value-scale-dark.png">
  <img alt="Wert mit Skala" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/value-scale-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/switch-states-dark.png">
  <img alt="Switch mit Zustands-Icon" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/switch-states-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/handle-zones-dark.png">
  <img alt="Griff-Zonen-Icon" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/handle-zones-light.png" width="480">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/soc-bar-dark.png">
  <img alt="Batterie-Balken ohne Griff, mit Ladefluss und Zielmarke" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/soc-bar-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/power-bar-dark.png">
  <img alt="Leistungsbalken ohne Kartenrahmen" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/power-bar-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/cover-segments-dark.png">
  <img alt="Jalousie mit segmentierter Bar" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/cover-segments-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/charge-mode-dark.png">
  <img alt="Lademodus als Stickshift mit Skala" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/charge-mode-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/balance-dark.png">
  <img alt="Balance, Füllung ab Mitte" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/balance-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/volume-dark.png">
  <img alt="Lautstärke eines Media Players" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/volume-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/light-dark.png">
  <img alt="Licht-Helligkeit" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/light-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/media-keys-dark.png">
  <img alt="Medientasten eines Players" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/media-keys-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/double-bar-dark.png">
  <img alt="Doppelbalken: zwei Entitäten auf einer Bar, Nullpunkt verschoben" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/double-bar-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/log-scale-dark.png">
  <img alt="Logarithmische Bar von 1 kW bis 150 kW" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/log-scale-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/double-log-dark.png">
  <img alt="Doppelbalken mit einer logarithmischen Seite" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/double-log-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/rotiferashift-icons-dark.png">
  <img alt="Rotiferashift mit sechs Ebenen und Ebenen-Icons" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/rotiferashift-icons-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/scale-labels-dark.png">
  <img alt="Skala mit Beschriftung an den Enden und am Nullpunkt" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/scale-labels-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/thresholds-dark.png">
  <img alt="Bar nach Wertbereich eingefärbt" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/thresholds-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/round-fill-dark.png">
  <img alt="Runde Füllung" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/round-fill-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/gradient-temperature-dark.png">
  <img alt="Farbverlauf von Blau über Grün nach Rot" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/gradient-temperature-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/gradient-battery-dark.png">
  <img alt="Segmentierter Batteriebalken mit Verlauf" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/gradient-battery-light.png" width="480">
</picture>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/thresholds-text-dark.png">
  <img alt="Schwellenfarben mit Wertetext außen" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/shots/thresholds-text-light.png" width="480">
</picture>

Die neuen Galerie-Karten sind Presets in der [Live-Demo](https://slabton.de/demo/). Der Batterie-Balken:

```yaml
type: custom:slabton-card
entity: sensor.car_battery
mode: value
name: Batterie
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

## Funktionen

- Modi: `rotary` (Rotaryshift: ein Wählrad, das die Optionen eines `select` durchschaltet), `rotifera` (Rotiferashift: ein Rotaryshift mit Kreuz, das zwischen bis zu zehn Ebenen auf einem Ring wechselt, jede mit eigenem `select`), `planum` (Planumshift: ein Wählrad über bis zu acht Ebenen mit festem Ring aus Tasten für die Elemente der aktiven Ebene), `orbis` (Orbisshift: ein Griff mit vollem Ring, ein Platz je Option eines `select`, höchstens zwölf), Stickshift (`stickshift:`, siehe oben), `traverse` (Traverseshift: ein Kreuz aus vier Armen, je mit eigener Aktion), `state`, `lock`, `value` (Presets Thermometer, Energy, SoC), `counter`, `timer`, `clock` (digital und analog)
- Log-Skala (`bar.scale: log`): eine logarithmische Bar für Bereiche über mehrere Größenordnungen, etwa Ladeleistung von 1 W bis 150 kW
- Regeln (`states:`) an Planumshift-Elementen und -Ebenen sowie an Rotiferashift-Ebenen: Farbe, Icon sowie Pulsieren oder Blinken je Zustand; Fächer aus Alarm-Stücken im Griff des Planumshift; Hover-Texte bei Stellen, die nur ein Icon zeigen
- Griffformen und Griffpositionen; horizontal und vertikal, `ltr` und `rtl`
- Aktionen Klick, Doppelklick, Halten und Ziehen; Pfeiltasten bei `input_number` / `number` / `cover`
- Text in der Bar mit einfachen Platzhaltern (ohne Templates), Skala mit Beschriftung, innen oder außerhalb der Bar
- Doppelte Bar (`double:`): zwei Entitäten als zwei Balken auf einer Bar, die sich an einem verschiebbaren Nullpunkt treffen (nur Anzeige); jede Seite linear oder logarithmisch (`double.start.scale`, `double.end.scale`)
- Schwellenfarben (`thresholds:`) nach Wertbereich, runde Füllung (`bar_fill_rounded`), Skalenbeschriftung mit Null (`scale.labels`)
- Covers (`cover.*`): Ziehen setzt die Position, Tippen öffnet oder schließt, Halten stoppt, die Fahrt wird live gezeigt
- Bar-Wert aus einem Entity-Attribut (`bar.attribute`), zum Beispiel Cover-Position oder Climate-Temperatur
- Switches zeigen den Zustand ihrer eigenen Entity (Icon und Icon-Farbe je Zustand, `switches.<slot>.states`); der Griff hat je Zone eigene Aktionen und ein Icon (`handle_zones`)
- Stickshift (`stickshift:`): feste Schaltkulisse mit einem anklickbaren Punkt je Zustand, ein Tipp springt direkt in einen Zustand, optional eigene Aktion je Punkt
- Material-3-Look: tonale Bahn, gefüllter Griff mit Icon, das auf jeder Farbe lesbar bleibt, Hover-, Fokus- und Druck-Zustandsebenen
- Timer-Aktionen (`timer.start_action`, `timer.end_action`) und Swipe zum Starten oder Stoppen eines Timers
- Farben, Schriftgrößen und CSS-Variablen; Theme-fähig; beachtet reduzierte Bewegung
- Licht-Helligkeit und Player-Lautstärke aus der Bar setzen (`mode: value` mit `bar.attribute: brightness` oder `volume_level`): Griff ziehen, Tipp schaltet um
- Schnellstart im visuellen Editor: Kachel mit Live-Vorschau wählen (Uhr, Timer, Schloss, Thermometer, Thermostat, Jalousie, Balance, Lautstärke, Licht, Player, Batterie, Farbverlauf, Schwellenfarben, Leistung, Doppelte Bar, Traverseshift, Rotaryshift, Rotiferashift, Planumshift, Orbisshift), eine Frage beantworten, fertig; das Ergebnis ist eine normale Config
- Segmentierte Bar (`bar.segments`): die Bar als Lamellen oder Pegel-Segmente, ganze Segmente aktiv oder inaktiv
- Balance: `bar.origin` füllt die Bar ab der Mitte oder einem Wert (Balance, Leistung gegen Einspeisung)
- Media Keys: Stickshift mit vorherigem / nächstem Titel, Stopp, Pause und Play für einen `media_player.*`
- Ladefluss (`bar.charging_entity`): ein Lichtband läuft über die Füllung, solange der Akku lädt oder entlädt
- Target-Marke (`target:`): ein zweiter Wert als nur lesbare Marke auf der Bar
- Aktionen auf dem Wert-Text (`value_text.tap_action` u. a.), wenn der Text außerhalb der Bar steht; ein `value_text:`-Block für den Wert-Text einer Bar und jeder Seite von `double:`
- Texte auf Deutsch und Englisch, visueller Editor mit den Kernoptionen (alle anderen Optionen in YAML, siehe [Konfiguration](https://slabton.de/de/configuration/))

## Installation

### HACS

[![Dieses Repository in HACS öffnen](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=arboeh&repository=slABton&category=plugin)

1. HACS öffnen und nach **slABton** suchen.
2. **slABton** herunterladen, Browser neu laden.

Rückfall, falls die Suche es nicht findet: HACS, Dreipunktmenü, **Benutzerdefinierte Repositories**,
`https://github.com/arboeh/slABton` hinzufügen, Typ **Dashboard**, danach wie oben installieren.

### Manuell

1. `dist/slabton.js` nach `/config/www/slabton.js` kopieren.
2. Dashboard-Ressource anlegen: URL `/local/slabton.js`, Typ **JavaScript-Modul**.

## Schnellstart

```yaml
type: custom:slabton-card
entity: input_select.heating_mode
```

Der Modus folgt der Domain der Entity: `lock` / `alarm_control_panel` ergeben `lock`, `sensor` / `number` /
`input_number` ergeben `value`, `counter` ergibt `counter`, `timer` ergibt `timer`, alles andere `state`.
`input_datetime` / `input_date`, `clock`, `rotary`, `rotifera`, `planum` und `orbis` brauchen ein ausdrückliches `mode:`.

Switch mit eigener Entity, Icon und Farbe je Zustand und einem Skript als `tap_action`:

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

Alle Optionen, Beispiele und Screenshots stehen auf der Website:

- [Konfiguration](https://slabton.de/de/configuration/): allgemeine Optionen
- [Modi](https://slabton.de/de/modes/): state, lock, value, counter, timer, clock, traverse, rotary, rotifera, planum, orbis
- [Darstellung](https://slabton.de/de/appearance/): Bar-Wert, Platzhalter, Text, Skala, Header, Styling
- [Referenz](https://slabton.de/de/reference/): Sprachen, reservierte Namen, Entwicklung, Roadmap

Swipe zum Sperren / Entsperren ist eine Komfortgeste, **keine Sicherheitsgrenze**. Siehe [SECURITY.md](SECURITY.md).

## Entwicklung

```bash
npm install
npm run lint
npm test
npm run build
```

`dist/slabton.js` ist die einzige Release-Datei. Die Quellen der Website liegen in `docs/` und `docs-de/` (Zensical);
Quellcode-Aufbau und das Hinzufügen einer Sprache stehen in der [Referenz](https://slabton.de/de/reference/).

## Lizenz

[GNU Affero General Public License v3.0 only](LICENSE) (AGPL-3.0-only). Versionen bis 1.8.0 bleiben unter der [Mozilla Public License 2.0](https://www.mozilla.org/MPL/2.0/) (MPL-2.0) nutzbar.

Name und Logo: den Namen *slABton* und das AB-Logo nicht für eigene Produkte oder Forks verwenden; Forks umbenennen. Die Nennung des Projekts zur Herkunftsangabe ist erlaubt.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/logo-dark.svg">
  <img alt="AB Logo" src="https://raw.githubusercontent.com/arboeh/slABton/main/docs/assets/logo-light.svg" height="64">
</picture>
