# Modi

In jedem Modus folgen Bar und Griff Material 3: tonaler Track, Füllung und Griff in der Zustandsfarbe (ohne Zustandsfarbe die
Primärfarbe), Icon und Text in passend heller oder dunkler Farbe, Schatten der Stufe 1 und State Layer bei Hover, Fokus und Drücken.
Ein langer Griff-Text (Wert, Timer, Uhr) schrumpft, bis er in den Griff passt. Gesetzte Farben gewinnen; die Einzelheiten und der
Weg zur früheren Optik stehen unter [Darstellung](appearance.md#material-3-optik).

## Übersicht

Zuerst die Shift-Modi, dann die übrigen.

| Modus | Was er tut |
| --- | --- |
| [`rotary`](#modus-rotary) | Rotaryshift: ein Wählrad, das die Optionen eines `select` durchschaltet |
| [`rotifera`](#modus-rotifera) | Rotiferashift: ein Wählrad mit Kreuz, wechselt zwischen Ebenen, jede mit eigenem `select` |
| [`planum`](#modus-planum) | Planumshift: ein Wählrad über Ebenen, ein fester Ring aus Tasten zeigt die Elemente der aktiven Ebene |
| [`orbis`](#modus-orbis) | Orbisshift: ein Griff mit vollem Ring, ein Platz je Option eines `select` (höchstens zwölf) |
| [Stickshift](#stickshift) | eine feste Schaltkulisse mit einem Punkt je Zustand (`stickshift: true` im Modus `state`) |
| [`traverse`](#modus-traverse) | Traverseshift: ein Kreuz aus vier Armen, je mit eigener Aktion |
| [`state`](#modus-state) | durch die Zustände einer Entität schalten |
| [`lock`](#modus-lock) | zum Sperren und Entsperren wischen |
| [`value`](#modus-value) | einen Wert anzeigen und setzen, auch logarithmisch (`bar.scale: log`) |
| [`counter`](#modus-counter) | hoch- und herunterzählen |
| [`timer`](#modus-timer) | ein Timer oder Countdown |
| [`clock`](#modus-clock) | digitale und analoge Uhr |

## Modus `state`

![Modus state](/assets/shots/state-light.png#only-light)
![Modus state](/assets/shots/state-dark.png#only-dark)

![Modus state mit ovalem Griff](/assets/shots/state-overhang-light.png#only-light)
![Modus state mit ovalem Griff](/assets/shots/state-overhang-dark.png#only-dark)

Klick schaltet durch die Zustände. Halten öffnet More-Info (mit `hold_reverse: true` schaltet es stattdessen zurück). Ziehen rastet auf den nächsten Zustand ein.
Zustände kommen aus `states:`, sonst aus der Entity (`options`, `hvac_modes`), sonst `off` / `on`.

```yaml
type: custom:slabton-card
entity: input_select.heizung_modus
name: Heizung
states:
  - { value: "Aus", icon: mdi:power }
  - { value: "Auto", icon: mdi:calendar-clock }
  - { value: "An", icon: mdi:fire }
  - { value: "Idle", icon: mdi:sleep }
hold_reverse: true
```

Ovaler Griff; der Griff bleibt in der Bar:

```yaml
type: custom:slabton-card
entity: input_select.heating_mode
handle_shape: oval
```

Mit `bar_state_color: true` färbt sich die ganze Bar in der Farbe des aktuellen Zustands, siehe [Zustandsfarbe](appearance.md#zustandsfarbe).

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `states` | aus Entity | Liste mit `value`, `label`, `icon`, `text`, `color` |
| `hold_reverse` | `false` | Halten schaltet rückwärts |
| `drag` | `true` | Ziehen erlauben (nur mit `handle_position: flex`) |

![Modus state, vertikal](/assets/shots/state-vertical-light.png#only-light)
![Modus state, vertikal](/assets/shots/state-vertical-dark.png#only-dark)

![Separate Schalter bei Start, Mitte und Ende](/assets/shots/switches-light.png#only-light)
![Separate Schalter bei Start, Mitte und Ende](/assets/shots/switches-dark.png#only-dark)

Switches können mit `states` den Zustand ihrer Entity zeigen, der Griff mit `handle_zones` je Zone eigene Aktionen und ein Icon haben: siehe [Switch-Zustände und Griff-Zonen](configuration.md#switch-zustande-und-griff-zonen).

> Ein Licht oder ein Media-Player im Modus `state` zeigt und schaltet nur. Um Helligkeit oder Lautstärke mit der Bar zu setzen, nutze `mode: value` zusammen mit `bar.attribute`, siehe [Ein Attribut setzen](configuration.md#ein-attribut-setzen).

### Stickshift

`stickshift:` ersetzt die Bar durch eine feste Schaltkulisse (die Bar selbst, ihre Füllung und ihr Rand entfallen) mit einem direkt anklickbaren Punkt je Zustand (wie
die Schaltkulisse einer Automatik-Schaltung): `O---O---O---O`. Die Punkte liegen gleichmäßig verteilt hinter dem
Griff, der Griff ruht auf dem Punkt des aktiven Zustands. Ein Tipp auf einen beliebigen Punkt springt direkt in
diesen Zustand (0 auf 3 ohne 1 und 2); Ziehen des Griffs rastet wie bisher auf einem Punkt ein. Jeder Zustand kann
zusätzlich eine eigene Aktion ausführen, unabhängig von der Haupt-Entity.

```yaml
type: custom:slabton-card
entity: input_select.heizung_modus
name: Heizung
stickshift: true
states:
  - { value: "Aus", icon: mdi:power }
  - { value: "Auto", icon: mdi:calendar-clock }
  - value: "An"
    icon: mdi:fire
    tap_action:
      action: perform-action
      perform_action: script.turn_on
      target: { entity_id: script.boost }
  - { value: "Idle", icon: mdi:sleep }
```

`stickshift: true` nimmt die Standardwerte; eine Map schaltet ihn durch ihr Vorhandensein ein (`enabled: false`
schaltet wieder aus). Nur der Modus `state` unterstützt ihn; anderswo wird er mit Konsolenwarnung ignoriert, ebenso
bei `bar.attribute` auf der Haupt-Entity und bei nur einem konfigurierten Zustand; ein `handle_position` außer `flex`
wird auf `flex` zurückgesetzt. Der visuelle Editor hat dafür keine Auswahl; Stickshift setzt du in YAML.

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `shape` | `round` | Form der Punkte: `round`, `oval`, `square` |
| `point_size` | 80 % von `handle_size` | Punktgröße in px (8 bis `handle_size`, nie größer als der Griff) |
| `point_opacity` | `0.55` | Stärke des Farbtons eines inaktiven Punkts (0 bis 1): Textfarbe über der Kartenfarbe, mit weichem Rand. Icon und Text bleiben voll sichtbar. Hover und Fokus legen stattdessen eine helle Überlagerung auf. Vor 1.3.0 dämpfte sie Rahmen und Hintergrund |
| `active_color` | `color` des Zustands | Füllung des Griffs am aktiven Punkt (CSS-Farbe); Icon und Text werden passend hell oder dunkel. Ohne Farbe ist der Griff in der Primärfarbe gefüllt. Mit gesetzter `handle_color` gewinnt diese, das Icon behält die Zustandsfarbe |
| `gate` | dünne Linie | Nur zwischen den Punkten, von Punktrand zu Punktrand. `false` blendet sie aus, oder eine Map: `visible` (`true`), `size` in px (`4`, 1 bis 40), `color`. Fester Stil: keine Zustandsfarbe, keine Fortschrittsfüllung |

Inaktive Punkte zeigen, was der Griff in diesem Zustand zeigt: das `icon`, sonst `text`, `label` oder den `value`,
in der `color` des Zustands. Die Punkte sind echte Buttons mit dem `label` (sonst dem `value`) als zugänglichem
Namen; der aktive trägt `aria-current`.

Aktionen je Zustand (`tap_action`, `double_tap_action`, `hold_action`, je mit optionaler eigener `entity` wie bei den
[Griff-Zonen](configuration.md#switch-zustande-und-griff-zonen)):

- Tipp auf einen inaktiven Punkt: erst der Zustandswechsel, dann die `tap_action` dieses Punkts. Den Griff auf einen
  Punkt ziehen oder eine Pfeiltaste, die dort landet, macht dasselbe.
- Tipp auf den aktiven Punkt (den Griff): nur dessen `tap_action`, kein Zustandswechsel. Ohne eine gilt die
  Karten-Aktion oder der Modus-Standard (durchschalten).
- Doppeltipp und Halten führen die `double_tap_action` / `hold_action` nur des aktiven Punkts (des Griffs) aus, ohne den Zustand
  zu ändern. Auf einem inaktiven Punkt ist langes Drücken nur ein Tipp: es wählt den Zustand.
- Pfeiltasten schalten wie bisher; Enter und Leertaste wählen den fokussierten Punkt.

Bei vielen Zuständen können sich die Punkte auf einer kurzen Bar überlappen; die Karte warnt, wenn `length` für die
Punkte zu klein ist (`states` in der Konfiguration gelistet). Farben und CSS-Variablen: [Aussehen](appearance.md#stickshift).

### Medientasten

Ein Stickshift auf einem `media_player` ohne `states:` zeigt statt aus / an die Medientasten. Gezeichnet werden nur die Tasten, die der Player unterstützt (aus seinen `supported_features`):

| Taste | Service | Aktiv, wenn der Player ist |
| --- | --- | --- |
| Vorheriger Titel | `media_player.media_previous_track` | nie (Aktionspunkt) |
| Stopp | `media_player.media_stop` | `idle`, `standby`, `off`, `on` |
| Pause | `media_player.media_pause` | `paused` |
| Abspielen | `media_player.media_play` | `playing`, `buffering` |
| Nächster Titel | `media_player.media_next_track` | nie (Aktionspunkt) |

- Vorheriger und nächster Titel sind Aktionspunkte: Ein Tipp oder ein Loslassen des Griffs über ihnen ruft den Service auf und lässt den Punkt kurz aufleuchten. Der Griff bewegt sich nicht, es wird kein Zustand gesetzt, Ziehen rastet dort nicht ein.
- Ein Tipp auf die aktive Taste tut standardmäßig nichts; eine `tap_action` der Karte ersetzt das.
- Ist der Player in einem anderen Zustand (z. B. `unknown`), gibt es keine aktive Taste; der Griff ruht dann auf der ersten Zustandstaste, nie auf vorherigem Titel.
- Unterstützt der Player nur vorherigen und nächsten Titel, gibt es keine Punkte. Die Positionsnummer (`handle_content: position`) zählt die Aktionspunkte mit: Pause steht bei 3 von 5.
- Bestehende Karten dieser Art zeigen jetzt Medientasten statt aus / an. Mit `states:` bleibt es bei aus / an.
- Konfigurierte `states:` gewinnen. Ohne `stickshift` bleibt ein Player bei aus / an.
- Die Schnellstart-Kachel **Player** setzt `mode: state` und `stickshift: true`.

## Modus `lock`

![Modus lock](/assets/shots/lock-light.png#only-light)
![Modus lock](/assets/shots/lock-dark.png#only-dark)

Den Griff über die Bar wischen, um zu entsperren oder zu sperren.

```yaml
type: custom:slabton-card
entity: alarm_control_panel.haus
mode: lock
arm_service: alarm_arm_home
swipe_threshold: 85
```

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `swipe_threshold` | 85 | Wischstrecke in % (30 bis 100) |
| `unlock_action`, `lock_action` | nach Domain | Aufgerufene Aktion überschreiben |
| `arm_service` | `alarm_arm_away` | Scharfschalt-Service für Alarmzentralen |

Alarm-Panels, die zum Scharf- oder Unscharfschalten einen Code verlangen, werden nicht unterstützt:
der Swipe sendet keinen Code, der Service-Aufruf scheitert (siehe Browser-Konsole). Codes gehören nicht in die Karten-Konfiguration.

Die Pfeiltasten sperren oder entsperren in diesem Modus nicht, ein versehentlicher Tastendruck öffnet also keine Tür.

Swipe to lock / unlock ist eine Komfortgeste, **keine Sicherheitsgrenze**.
Keine Alarmcodes in der Config ablegen. Siehe [SECURITY.md](https://github.com/arboeh/slABton/blob/main/SECURITY.md).

## Modus `value`

![Modus value, Thermometer](/assets/shots/value-light.png#only-light)
![Modus value, Thermometer](/assets/shots/value-dark.png#only-dark)

Die Bar füllt sich nach Wert, der Wert steht im Griff. Bei `input_number` und `number` lässt sich der Griff ziehen oder mit den Pfeiltasten verschieben; die Karte ruft beim Loslassen `<domain>.set_value` auf, nicht während des Ziehens. `sensor` bleibt reine Anzeige. Mit `bar.attribute` lässt sich auch die Bar eines Lichts (`brightness`) oder Media-Players (`volume_level`) setzen, nur mit `mode: value`, siehe [Ein Attribut setzen](configuration.md#ein-attribut-setzen).

```yaml
type: custom:slabton-card
entity: sensor.wohnzimmer_temperatur
mode: value
preset: thermometer
```

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `preset` | `none` | `thermometer` (-10 bis 40, °C), `energy` (0 bis 5000, W), `soc` (0 bis 100, %) |
| `min`, `max` | Preset oder 0 / 100 | Wertebereich. Ohne diese Werte nehmen `input_number` / `number` die Attribute `min` / `max` der Entity |
| `unit` | Preset | Einheit |
| `decimals` | Preset oder 1 | Nachkommastellen |
| `step` | Attribut `step` der Entity | Schrittweite (auch `bar.step`), mindestens `1e-9` (ein kleinerer Wert wird mit Warnung ignoriert); ohne Schrittweite wird der Wert nur auf `decimals` gerundet |
| `drag` | `true` | Ziehen und Pfeiltasten bei `input_number` / `number`. `false` schaltet sie ab. Kein Ziehen bei `handle_position` außer `flex`, bei eigener `bar.entity` oder wenn max nicht größer als min ist |

Pfeiltasten verschieben den Wert um einen Schritt (ohne Schrittweite: 1 % des Bereichs; auf einer Log-Bar, `bar.scale: log`, 1 % der Barlänge, siehe [Logarithmische Skala](configuration.md#logarithmische-skala-barscale)). Ein Bereich mit max nicht größer als min lässt die Bar leer, meldet eine Konsolenwarnung und deaktiviert das Ziehen.

### Covers

Ein `cover`-Entity braucht kein `mode`: `entity: cover.living_room` läuft im Modus `value` und zeigt die Position
(`current_position`). 0 ist zu, 100 ist offen; die Füllung zeigt, wie weit das Cover offen ist. Einheit `%`, keine Nachkommastellen, Bereich 0 bis 100 (`min` / `max` sind möglich).

```yaml
type: custom:slabton-card
entity: cover.living_room
```

| Geste | Aktion | Voraussetzung |
| --- | --- | --- |
| Griff loslassen, Pfeiltasten (1 % je Druck) | `cover.set_cover_position` | `current_position` und `supported_features` Bit 4 (Position setzen) |
| Tippen | `cover.toggle`; `open_cover` oder `close_cover`, wenn die Entity nur eines kann; more-info, wenn keines | Bit 1 (öffnen), 2 (schließen) |
| Halten | `cover.stop_cover` | Bit 8 (Stopp) |

Eigene `tap_action` / `hold_action` gewinnen. Ein Dienst, den die Entity nicht unterstützt, wird nie aufgerufen.

- **Fahrt:** Solange der Zustand `opening` oder `closing` ist, folgt der Griff der gemeldeten Position. Mit `animation: pulse` pulst der Rahmen der Bar. Nach dem eigenen Ziehen bleibt der Griff auf dem Ziel, bis das Cover angekommen ist; meldet das Cover binnen 10 s keine Bewegung oder bleibt es stehen, springt der Griff auf die gemeldete Position zurück.
- **Ohne `current_position`** zeigt die Karte den Zustand (`open`, `closed`, `opening`, `closing`); Tippen schaltet um, kein Ziehen.
- **Bestehende Konfigurationen:** Ein Cover mit `states`, `bar.entity` oder `bar.attribute` und ohne `mode:` bleibt im Modus `state`, siehe [Referenz](reference.md#covers).
- **Garagentore und Tore:** Tippen schaltet ohne Rückfrage um, und die Karte kennt keine Bestätigungsabfrage: ein `confirmation` in einer Aktion wird ignoriert. Für ein Tor, das nicht versehentlich fahren darf, `tap_action: { action: more-info }` und `drag: false` setzen und es im Dialog bedienen.

## Modus `counter`

![Modus counter](/assets/shots/counter-light.png#only-light)
![Modus counter](/assets/shots/counter-dark.png#only-dark)

Zeigt eine `counter.*`-Entity. Die Bar füllt sich zwischen Minimum und Maximum.
Tippen zählt um eins hoch, Doppeltippen um eins runter (`counter.increment` / `counter.decrement`).
Halten öffnet More-Info. Ein Zurücksetzen gibt es nicht als Standard; wer es will, setzt eine eigene `hold_action` (sie ersetzt More-Info):
`hold_action: {action: perform-action, perform_action: counter.reset, target: {entity_id: counter.gaeste}}`.

```yaml
type: custom:slabton-card
entity: counter.gaeste
name: Gäste
value_text: { template: "{value} von 10" }
counter:
  max: 10
```

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `counter.min`, `counter.max` | siehe unten | Bereich der Bar |

Reihenfolge des Bereichs: `counter.min/max`, dann `bar.min/max` (oder flaches `min` / `max`), dann die
Entity-Attribute `minimum` / `maximum`, dann 0 / 100. Den Zähler durch Ziehen zu setzen wird noch nicht unterstützt.

## Modus `timer`

![Modus timer](/assets/shots/timer-light.png#only-light)
![Modus timer](/assets/shots/timer-dark.png#only-dark)

Zwei Quellen:

- **`timer.*`** (Home-Assistant-Timer, gilt geräteübergreifend). Die Bar leert sich von der vollen Dauer bis null.
  Tippen startet oder pausiert einen laufenden Timer. Halten bricht ab. Doppeltippen öffnet More-Info (der Tipp wartet 300 ms, um einen Doppeltipp zu erkennen).
- **`input_datetime.*` mit Datum oder `input_date.*`** (`mode: timer` setzen): Countdown auf diesen Zeitpunkt.
  Die Bar ist ab `timer.span` Tagen Restzeit voll und leert sich bis zum Ziel. Tippen öffnet More-Info.
  Ein `input_datetime` nur mit Uhrzeit wird nicht unterstützt (Anzeige `–`, Warnung in der Konsole).

```yaml
type: custom:slabton-card
entity: timer.sauna
name: Sauna
value_text: { template: "noch {remaining_text}" }
timer:
  info: "Ende {target}"
```

Countdown auf ein Datum:

```yaml
type: custom:slabton-card
entity: input_datetime.schuetzenfest
mode: timer
name: Schützenfest
value_text: { template: "noch {remaining_text} bis Schützenfest" }
timer:
  time_zone: Europe/Berlin
  span: 60
```

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `timer.pulse` | `true` | Bar pulsiert, wenn der Timer abläuft oder das Ziel erreicht ist |
| `timer.pulse_seconds` | 10 | Wie lange es pulsiert; `0` = bis zum Tippen auf die Karte |
| `timer.info` | keiner | Zusatztext mit [Platzhaltern](appearance.md#platzhalter): neben dem Griff (horizontal), über der Bar (vertikal) |
| `timer.time_zone` | Home Assistant | Zeitzone, in der `input_datetime` / `input_date` gelesen wird (IANA-Name) |
| `timer.span` | 30 | Countdown auf ein Datum: Tage Restzeit, ab denen die Bar voll ist |
| `timer.start_action` | keine | Aktion, wenn die Karte einen `timer.*`-Timer startet, siehe [Start- und Ende-Aktion](#timer-start-und-ende-aktion) |
| `timer.end_action` | keine | Aktion, wenn der Timer endet (Ablauf, oder die Karte bricht ab), siehe unten |

Das Pulsieren startet nur, wenn die Karte den Ablauf mitbekommt (oder Home Assistant das Ende meldet).
Ein vorzeitig abgebrochener Timer und das Öffnen des Dashboards nach dem Ende pulsieren nicht. Ein Tippen
während des Pulsierens beendet nur das Pulsieren. Bei reduzierter Bewegung gibt es statt der Animation eine
feste Hervorhebung.
Das Pulsieren wirkt auch mit [`bar.segments`](appearance.md#segmentierte-bar): es liegt an der Bar, nicht an der Füllung, die die Segmente ersetzen.
Die Anzeige tickt einmal pro Sekunde im Browser, nur solange die Karte sichtbar und der Tab im Vordergrund ist;
der Tick ruft keinen Service auf. Endzeiten von Timern stammen von der Serveruhr: weicht die Browseruhr ab,
weicht die Anzeige um diese Differenz ab.

Sommerzeit: Eine Uhrzeit, die es nicht gibt (Umstellung im Frühjahr), wird hinter die Lücke geschoben; eine,
die es zweimal gibt (Herbst), meint die spätere. Ein unbekannter Zeitzonenname ist ein Konfigurationsfehler.

### Timer: Start- und Ende-Aktion

Bei einer `timer.*`-Entity kann die Karte ein Gerät zusammen mit dem Timer schalten, ohne Skript oder
Automation: `timer.start_action` läuft beim Start des Timers, `timer.end_action` an seinem Ende. Beide nehmen eine
`perform-action` (siehe unten). Die Laufzeit ist die `duration` des Timer-Helpers.

```yaml
type: custom:slabton-card
entity: timer.klima_20min
name: Klima
timer:
  start_action:
    action: perform-action
    perform_action: climate.turn_on
    target: { entity_id: climate.wohnzimmer }
  end_action:
    action: perform-action
    perform_action: climate.turn_off
    target: { entity_id: climate.wohnzimmer }
```

- **Start:** Tippen, oder den Griff vom Anfang der Bar über die Mitte wischen. Zuerst läuft die
  Start-Aktion, danach `timer.start`. Das Fortsetzen eines pausierten Timers führt sie nicht erneut aus. Ein Start
  von außerhalb der Karte (Automation, andere Karte) löst sie nicht aus.
- **Ende:** Läuft der Timer ab, läuft die Ende-Aktion einmal je Lauf, auch mit `timer.pulse: false`.
  Auch Halten (`timer.cancel`) führt sie aus, damit das Gerät nicht dauerhaft an bleibt. Pause nicht.
- **Wisch (Schalter-Darstellung):** Sind `start_action` und `end_action` beide gesetzt, steht der Griff bei
  ausgeschaltetem Timer am Anfang der Bar, die Bar ist leer; ein laufender Timer entleert sich vom vollen Ende dorthin
  zurück. Den Griff aus "Aus" über die Mitte ziehen startet den Timer. Läuft er oder ist er pausiert, startet das Ziehen
  in das volle Ende ihn neu (einen pausierten setzt es fort; die Start-Aktion läuft dabei nicht erneut), das Ziehen
  zurück in das Anfangsende stoppt ihn (`timer.cancel`, danach die Ende-Aktion). Ein zu kurzer Zug springt zurück.
  `drag: false` schaltet den Wisch ab. Ohne beide Aktionen verhält sich die Karte wie bisher (volle Bar bei bereit, kein Wisch).
- Beide Aktionen müssen eine `perform-action` sein: sie laufen ohne Bedienung, daher werden `toggle`, `more-info`,
  `navigate` und `url` mit einer Warnung in der Konsole ignoriert (ein Toggle schaltet das Gerät wieder um, wenn zwei
  Karten ihn ausführen).
- Die Ende-Aktion läuft auch, wenn du zu einer Karte zurückkehrst, die verborgen war (andere Ansicht, Tab im
  Hintergrund), als der Timer ablief; sie läuft nie, wenn die Karte den Timer nicht laufen sah. Sie geht verloren, wenn
  die Timer-Entity während eines Laufs `unavailable` wird (Neustart von Home Assistant). Zwei Karten für denselben Timer
  führen sie doppelt aus: idempotente Aktionen wählen (`climate.turn_off`, kein Toggle).
- Ein laufender Timer, dessen Griff schon in den äußeren 10 % am vollen Ende steht, lässt sich nicht per Ziehen neu
  starten, einer in den äußeren 10 % am Anfang nicht per Ziehen stoppen: dort Tippen oder Halten nutzen.
- Schlägt `timer.start` nach der Start-Aktion fehl, bleibt das Gerät ohne Timer an; der Fehler steht in der Browser-Konsole.
- Nicht für Countdown-Ziele (`input_datetime` / `input_date`): dort kennt die Karte weder Start noch Ende; die
  Aktionen werden mit einer Warnung in der Konsole ignoriert.

**Die Ende-Aktion läuft nur, solange ein Dashboard mit der Karte offen ist.** Die Karte führt sie im Browser aus. Ist
beim Ablauf kein solches Dashboard offen, passiert nichts und das Gerät bleibt an. Bei mehreren offenen Dashboards
(Handy, Tablet) führt jedes die Ende-Aktion aus: eine Aktion wählen, die sich gefahrlos wiederholen lässt, etwa
`climate.turn_off`, nicht `toggle`. Für ein sicheres Ende zusätzlich eine Automation auf das Ereignis
`timer.finished` des Helpers anlegen. Die `end_action` bleibt auf der Karte (der Wisch braucht beide Aktionen): bei
offenem Dashboard laufen beide, was bei einer wiederholbaren Aktion unschädlich ist:

```yaml
automation:
  - alias: Klima aus nach Timer
    triggers:
      - trigger: event
        event_type: timer.finished
        event_data:
          entity_id: timer.klima_20min
    actions:
      - action: climate.turn_off
        target:
          entity_id: climate.wohnzimmer
```

![Pausierter Timer](/assets/shots/timer-paused-light.png#only-light)
![Pausierter Timer](/assets/shots/timer-paused-dark.png#only-dark)

![Countdown auf ein Datum](/assets/shots/timer-date-light.png#only-light)
![Countdown auf ein Datum](/assets/shots/timer-date-dark.png#only-dark)

![Vertikaler Timer](/assets/shots/timer-vertical-light.png#only-light)
![Vertikaler Timer](/assets/shots/timer-vertical-dark.png#only-dark)

## Modus `clock`

![Digitaluhr](/assets/shots/clock-digital-light.png#only-light)
![Digitaluhr](/assets/shots/clock-digital-dark.png#only-dark)

![Analoguhr](/assets/shots/clock-analog-light.png#only-light)
![Analoguhr](/assets/shots/clock-analog-dark.png#only-dark)

Uhr, keine Entity nötig. Der Griff zeigt die Uhrzeit digital oder als Zifferblatt (analog), die Bar füllt sich mit dem Tagesfortschritt.

```yaml
type: custom:slabton-card
mode: clock
name: Berlin
clock:
  time_zone: Europe/Berlin
  hour_format: 24
  seconds: true
```

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `clock.display` | `digital` | `digital` (Text) oder `analog` (Zifferblatt im Griff, siehe unten). `analog` braucht `handle_content: text` und `handle_size` von mindestens 32; sonst `digital` mit Warnung |
| `clock.time_zone` | Home Assistant | IANA-Name, z. B. `America/New_York` |
| `clock.hour_format` | `auto` | `auto` (Standard der Sprache), `12`, `24` |
| `clock.seconds` | `false` | Sekunden anzeigen; bei `analog` auch der Sekundenzeiger |
| `clock.face.numbers` | `none` | `none`, `quarters` (12, 3, 6, 9) oder `all` (1 bis 12). Nur analog. Braucht `handle_size` 48 (`quarters`) bzw. 72 (`all`); ein kleinerer Griff fällt eine Stufe zurück, mit Warnung |
| `clock.face.ticks` | `true` | Strichmarken am Rand des Zifferblatts. Nur analog |

Analoguhr (`clock.display: analog`): der Griff zeigt ein Zifferblatt mit Stunden- und Minutenzeiger; `clock.seconds`
fügt einen Sekundenzeiger hinzu. Die Zeiger springen einmal pro Sekunde (nur Änderung des `transform`, ohne Animation).
Farben: siehe [Styling](appearance.md#styling).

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

![Analoguhr größer als die Bar](/assets/shots/clock-large-light.png#only-light)
![Analoguhr größer als die Bar](/assets/shots/clock-large-dark.png#only-dark)

![Analoguhr mit eigenen Farben](/assets/shots/clock-colors-light.png#only-light)
![Analoguhr mit eigenen Farben](/assets/shots/clock-colors-dark.png#only-dark)

## Modus `traverse`

Traverseshift: ein Kreuz aus vier Armen (`up`, `right`, `down`, `left`) mit dem Griff in der Mitte. Den Griff zu einem
Arm ziehen oder den Arm antippen: die Aktion dieser Richtung läuft, und der Griff springt zurück in die Mitte. Keine Entity nötig.

```yaml
type: custom:slabton-card
name: Heizung
traverseshift:
  up:
    tap_action: { action: perform-action, perform_action: script.heizung_waermer }
  down:
    tap_action: { action: perform-action, perform_action: script.heizung_kuehler }
  left:
    tap_action: { action: perform-action, perform_action: script.heizung_zurueck }
  right:
    tap_action: { action: perform-action, perform_action: script.heizung_weiter }
```

- **Ziehen:** der Griff folgt dem Finger entlang der dominanten Achse. Beim Loslassen läuft die Aktion dieser Richtung,
  der Griff federt zurück. Eine Bewegung unter der Ziehschwelle tut nichts.
- **Tippen** auf einen Arm: die Aktion läuft, der Griff fährt zu diesem Arm und zurück.
- **Halten:** mit `hold_action` läuft die Aktion der Richtung einmal. Ohne sie wiederholt eine gehaltene Richtung ihre
  `tap_action` etwa alle 300 ms, bis du loslässt. Ein wiederholtes `toggle` schaltet immer wieder um: dort nur wiederholsichere Aktionen nutzen.
- **Tastatur:** die Pfeiltasten lösen die Richtung aus; Enter und Leertaste lösen die `tap_action` des fokussierten Arms
  aus. Eine gehaltene Pfeiltaste wiederholt nur eine Richtung, die ihre Tipp-Aktion wiederholt. Die `hold_action` ist per Tastatur nicht erreichbar.
- Ein Arm ohne Aktion ist inaktiv: Standard-Cursor, kein Hover, als deaktiviert angekündigt.
- Ein gedrückter Arm und der Griff leuchten nach einer Aktion kurz auf.
- **Griff-Inhalt:** in Ruhe zeigt der Griff `handle_text`, sonst das Icon der Karte. Solange eine Richtung aktiv ist,
  zeigt er das Icon dieser Richtung; mit `traverseshift.knob: text` stattdessen deren `text`.
- **Arme:** `traverseshift.arms: icon` oder `text` zeigt auf jedem Arm das Icon oder den Text seiner Richtung.
- **Nicht verfügbar:** ist `entity` gesetzt und die Entity `unavailable` oder `unknown`, ist das Kreuz gesperrt, außer mit
  `allow_unavailable_actions: true`. Ohne `entity` sperrt sich das Kreuz nie.
- Eine Geste endet ohne Aktion, wenn das Fenster den Fokus verliert, die Seite verlassen oder ausgeblendet wird oder die Karte entfernt wird.

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `handle_size` | 60 | Griffgröße in px (8 bis 200); eine Theme-Variable (`var()`) wird hier nicht gelesen, es gilt der Standard |
| `thickness` | 30 | Dicke der Arme in px; nie mehr als `handle_size` (ein größerer Wert wird mit Warnung verkleinert) |
| `arm_length` | 20 | Länge eines Arms über den Griff hinaus in px (8 bis 120) |
| `handle_shape` | `round` | `round`, `square` oder `oval`; `none` geht hier nicht: Warnung, es gilt `round` |
| `handle_effect` | `flat` | `flat` oder `raised`: halbrunder Griff mit Lichtfleck, Schatten und weichem Schlagschatten; flacher beim Drücken |
| `styles: bar-border` / `styles: handle-border` | keiner | Rand der Arme und des Griffs, eine CSS-Border wie `2px solid red`. Bei dicker Bar neben dem Griff kreuzen sich die Ränder der beiden Arme am Griff |
| `handle_text` | keiner | Kurzer Text auf dem Griff in Ruhe; ersetzt das Icon der Karte |
| `allow_unavailable_actions` | `false` | Hält das Kreuz aktiv, während `entity` nicht verfügbar ist |
| `traverseshift.arms` | `none` | Was jeder Arm zeigt: `none`, `icon`, `text` |
| `traverseshift.knob` | `icon` | Was der Griff zeigt, solange eine Richtung aktiv ist: `icon` oder `text` |
| `traverseshift.<richtung>.tap_action` | keiner | Aktion des Arms (`up`, `right`, `down`, `left`) |
| `traverseshift.<richtung>.hold_action` | keiner | Aktion beim Halten, läuft einmal (siehe oben) |
| `traverseshift.<richtung>.icon` | `mdi:chevron-<richtung>` | Icon des Arms und des Griffs, solange die Richtung aktiv ist |
| `traverseshift.<richtung>.text` | keiner | Text für den Arm (`arms: text`) oder den Griff (`knob: text`) |
| `traverseshift.<richtung>.name` | Richtungsname | Zugänglicher Name des Arms |

- `cycle` und `cycle_back` haben hier keine Bedeutung: sie werden mit Warnung ignoriert. `toggle` und `more-info` brauchen eine Entity,
  an der Aktion (`entity:`) oder an der Karte; ohne sie werden sie mit Warnung ignoriert.
- Optionen anderer Modi (etwa `bar`, `scale`, `thresholds`, `stickshift`, `double`, `animation`) werden mit Warnung ignoriert.
- Der visuelle Editor bietet die Schnellstart-Kachel **Traverseshift** (ohne Frage). Ihr Formular enthält Entity (optional),
  Griffgröße, Dicke und Griff-Form. `name`, `icon`, `arm_length` und die vier Richtungen setzt man in YAML.
- Icons auf den Armen gehören nicht zu dieser Version.

## Modus `rotary`

Rotaryshift: ein Wählrad. Zwei Arme mit einem großen Griff in der Mitte. Der Griff ist ein Zifferblatt: bis zu 8 Optionen einer
`select`- oder `input_select`-Entity stehen gleichmäßig darum, die aktive dreht sich zum langen Arm, wo ihr Text steht. Jeder
Schritt ruft `select.select_option` (bzw. `input_select.select_option`) auf.

```yaml
type: custom:slabton-card
entity: input_select.raum_szene
mode: rotary
name: Szene
rotaryshift:
  show: icon
  icons:
    Off: mdi:power
    Eco: mdi:leaf
    Comfort: mdi:sofa
```

- **Schritt:** Den Griff ziehen oder einen Arm antippen wählt auf dem langen Arm die nächste Option (in Drehrichtung von
  `rotaryshift.direction`), auf dem kurzen Arm die vorherige. Danach fällt der Griff in die Mitte zurück.
- **Tipp auf eine Marke (Direktwahl):** ein Tipp auf eine andere Option am Zifferblatt wählt sie sofort. Es zählt der ganze
  Sektor der Marke, nicht nur Icon oder Text. Dafür braucht es `handle_size` ab 80 und `rotaryshift.direct_select: true`
  (Standard). Während das Zifferblatt dreht (320 ms), nimmt der Ring keinen Tipp an. Mit der Maus wird der Zeiger über einer
  wählbaren Marke zur Hand. Ab vier Optionen ist am Handy ein `handle_size` von mindestens 120 sinnvoll.
- **Tippen auf den Griff:** ein Tipp in die Mitte oder auf den Sektor der aktiven Option (dort sitzt die Markierung) wählt die
  nächste Option, ein Doppeltipp (zweiter Tipp innerhalb von 280 ms) die vorherige. Ein einzelner Tipp wirkt nach 280 ms. Die
  Mitte ist ein Kreis von mindestens 44 px (36 % von `handle_size`). Ohne Direktwahl oder unter 80 px gilt das für den ganzen Griff.
- **Halten:** Halten auf dem Griff wiederholt den nächsten Schritt (nach 500 ms, dann alle 300 ms). Halten auf dem langen Arm
  führt dessen `hold_action` einmal aus, wenn gesetzt; sonst wiederholt es die Schritte.
- **Umlauf:** mit `rotaryshift.wrap: true` (Standard) folgt auf die letzte Option die erste und umgekehrt. Bei `false` stoppen die Enden.
- **Tastatur:** die Pfeiltasten lösen den Arm in ihrer Richtung aus (links und rechts, bei senkrechter Bar oben und unten);
  Enter und Leertaste den fokussierten Arm. `hold_action` ist per Tastatur nicht erreichbar.
- **Zustand:** Gezeigt wird der Zustand der Entity. Nach einem Schritt bleibt die gesendete Option stehen, bis die Entity sie
  meldet, höchstens 3 s. Eine Änderung der Entity von außen wird übernommen.
- **Nicht verfügbar:** Ist `entity` `unavailable` oder `unknown`, ist das Wählrad gesperrt, außer mit
  `allow_unavailable_actions: true`. Eine Entity ohne `options` sperrt es ebenfalls.
- **Arme:** Der lange Arm zeigt die aktive Option (Text oder Icon, siehe `show`), der kurze nur einen Pfeil. Die Griffmitte
  ist immer der Punkt der Achse: ein Karten-`icon` erscheint nur in der Kopfzeile (vor 2.1.0 stand es in der Griffmitte). Die Icons der Optionen auf dem Zifferblatt (`show: icon`) stehen aufrecht, in jeder Stellung des Zifferblatts.
- **Vertikal:** Mit `direction: right` (Standard) liegt der lange Arm oben, das Zifferblatt dreht im Uhrzeigersinn; mit `left` liegt er unten, gegen den Uhrzeigersinn.
- **Balkenlänge:** `bar_length: full` streckt einen waagerechten Balken auf die Breite der Karte. Der lange Arm wächst; Griff und kurzer Arm bleiben an ihrem Platz, der Weg des Griffs behält `arm_length`. Ein senkrechter Balken hat keine bekannte Höhe: `full` warnt und bleibt bei `auto`.
- **Rand und Griff-Effekt:** `styles: { bar-border: 2px solid red, handle-border: 1px solid white }` zieht einen Rand um den Balken und um den Griff (der Rand des Griffs zählt zu seiner Größe). `handle_effect: raised` gibt dem Griff eine halbrunde Form. Beides wirkt auch bei `traverse`. Der Kontrast der Beschriftung auf dem hellen Lichtfleck ist nicht gemessen; bei hellen Griff-Farben selbst prüfen.
- `handle_shape` ist immer rund; ein anderer Wert warnt und wird ignoriert. Optionen anderer Modi warnen und werden ignoriert.
- Bis zu 8 Optionen: die ersten 8 zählen, der Rest wird mit Warnung ignoriert.
- Der visuelle Editor bietet die Schnellstart-Kachel **Rotaryshift** (fragt nach einer `select`- oder `input_select`-Entity,
  schreibt `mode: rotary`); der Block `rotaryshift:` wird in YAML gesetzt. Ihr Formular enthält Entity, Modus (Erweitert),
  Ausrichtung, `handle_size` und `thickness`; `name`, `icon`, die Armlängen und `bar_length` setzt man in YAML.

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `orientation` | `horizontal` | `horizontal` (Arme links und rechts) oder `vertical` (Arme oben und unten) |
| `handle_size` | 140 | Größe des Griffs (Zifferblatt) in px |
| `thickness` | 44 | Dicke der Arme in px; nie mehr als `handle_size` |
| `arm_length` | 110 | Länge des langen Arms über den Griff hinaus in px (8 bis 120) |
| `back_arm_length` | 30 | Länge des kurzen Arms in px (8 bis 120) |
| `bar_length` | `auto` | `auto`: Der Balken ist so lang, wie Griff und Arme ergeben. `full`: so breit wie die Karte, der lange Arm nimmt den Rest (nur waagerecht; senkrecht warnt es und bleibt bei `auto`) |
| `handle_effect` | `flat` | `flat` oder `raised`: halbrunder Griff mit Lichtfleck, Schatten und weichem Schlagschatten; flacher beim Drücken (auch bei traverse) |
| `styles: bar-border` | keiner | Rand des Balkens, eine CSS-Border wie `2px solid red` (auch bei traverse) |
| `styles: handle-border` | keiner | Rand des Griffs, eine CSS-Border wie `1px solid white` (auch bei traverse) |
| `rotaryshift.direction` | `right` | Drehrichtung: `right` (im Uhrzeigersinn; der lange Arm liegt rechts, bei senkrechtem Balken oben) oder `left` (gegen den Uhrzeigersinn; der lange Arm liegt links, bei senkrechtem Balken unten) |
| `rotaryshift.wrap` | `true` | Die Enden führen zum jeweils anderen Ende; `false` stoppt dort |
| `rotaryshift.direct_select` | `true` | Ein Tipp auf eine Marke wählt diese Option (ab `handle_size` 80) |
| `rotaryshift.show` | `text` | Was eine Option zeigt: `text` oder `icon` (ohne Icon zeigt sie den Text) |
| `rotaryshift.sign` | `led` | Markierung der aktiven Option am Rand des Zifferblatts: `led` oder `arrow` |
| `rotaryshift.labels` | keine | Map `Option: Text`; ersetzt den Text einer Option |
| `rotaryshift.icons` | keine | Map `Option: mdi-Icon`; wird mit `show: icon` genutzt |
| `rotaryshift.dial_font_size` | automatisch | Schriftgröße auf dem Zifferblatt in px (8 bis 48) |
| `rotaryshift.arm_font_size` | automatisch | Schriftgröße im langen Arm in px (8 bis 48) |
| `rotaryshift.sign_color` | Theme | CSS-Farbe der Markierung |
| `allow_unavailable_actions` | `false` | Hält das Wählrad aktiv, während `entity` nicht verfügbar ist |

## Modus `rotifera`

Rotiferashift: ein Wählrad mit einem Kreuz. Entlang der Bar ist es das Zifferblatt des Modus [rotary](#modus-rotary). Zwei weitere
Arme quer zur Bar schalten zwischen **Ebenen**; jede Ebene hat ihre eigene `select`- oder `input_select`-Entity mit eigenen Optionen.

```yaml
type: custom:slabton-card
mode: rotifera
name: Heizung
levels:
  - name: Einstellungen
    entity: input_select.heizung_einstellungen
  - name: Standard
    entity: input_select.heizung_modus
    show: icon
    icons:
      Off: mdi:power
      Eco: mdi:leaf
      Comfort: mdi:sofa
  - name: Ton
    entity: input_select.heizung_ton
start_level: 1
```

- **Ebenen:** `levels` listet zwei bis zehn Ebenen. Sie liegen auf einem Ring um den Griff, je Ebene ein Platz: Ebene 1 auf Platz 1,
  Ebene 2 auf Platz 2 usw. Der Ring hat zehn Plätze: vier Viertelbänder zu je zwei Plätzen, dazu zwei Plätze auf den Querarmen.
  Der ganze Ring dreht sich, daher steht die aktive Ebene immer auf dem aktiven Querarm, hervorgehoben. Leere Plätze bleiben sichtbar.
- **Querarme:** der Arm nach oben bzw. rechts führt zur nächsten Ebene, der nach unten bzw. links zurück zur vorherigen. Standardmäßig
  laufen die Ebenen nicht um: an der ersten und an der letzten Ebene entfällt der Querarm, der über das Ende führt, samt seiner Rille auf dieser Seite; der Arm der aktiven Ebene bleibt, gedimmt, ohne Aktion. Mit
  `level_wrap: true` führen die Enden weiter, auch über leere Plätze.
- **Armseite und Reihenfolge:** `level_arm_side: start` (Standard, oben bzw. links) oder `end` bestimmt den Querarm, der die aktive Ebene trägt.
  `level_direction: rtl` (Standard) setzt Ebene 2 links neben Ebene 1, der obere Arm dreht den Ring im Uhrzeigersinn; `ltr` kehrt es um.
- **Ring:** `level_ring: follow` (Standard) lässt den Ring mit dem Griff wandern, wenn dieser quer zur Bar gleitet, `fixed` lässt ihn stehen. Der Ring dreht in beiden
  Fällen als ein Stück, mit kurzer Animation (aus bei reduzierter Bewegung).
- **Ring-Text und Icons:** eine Ebene zeigt auf dem Ring ihr `icon`; ohne Icon ihren `name` als Text auf dem Bogen, unten aufrecht.
- **Regeln:** `states:` an einer Ebene ändert ihren Platz am Ring, solange die Regel passt: `icon`, `color` und `animation` (`pulse` oder `blink`). Die Regel liest das Select der Ebene oder eine eigene `entity`. Einzelheiten unter [Regeln (states)](reference.md#regeln-states).
- **Werte:** `level_values: show` setzt an jede inaktive Ebene einen kleinen Arm radial außen an ihrem Platz, im Stil der
  Querarme, mit dem Wert des Selects dieser Ebene (Icon oder Text, wie beim Wählrad: `show`, `icons`, `labels`). Eine Ebene ohne
  Wert hat keinen Arm. Die aktive Ebene hat keinen Arm (ihr Wert steht im Griff), die Ebene auf dem gegenüberliegenden Querarm ebenfalls nicht.
- **Je Ebene:** `entity` (Pflicht, `select` oder `input_select`), `name`, `icon`, `show`, `labels`, `icons` und `hold_action`.
  Tippen, Doppeltippen, Halten und die Pfeiltasten am Wählrad wirken auf die Entity der aktuellen Ebene.
  `hold_action` läuft vom langen Arm aus; `toggle` und `more-info` ohne Entity wirken auf die Entity der Ebene.
- **Farben:** der Ring hat vier Farbgruppen: Ebenen 1 bis 3 (Gruppe 1), Ebenen 4 und 5 (Gruppe 2), Ebenen 6 bis 8 (Gruppe 3),
  Ebenen 9 und 10 (Gruppe 4). Die Farben gehören zu den Ebenen und drehen mit. Man setzt sie über `styles:`
  (`--slabton-ring-color-1` bis `-4`, alle Variablen: [Styling](appearance.md#ebenenring)); Griff, Füllung und Schwellenfarben bleiben unberührt.
- **Querarme:** Tippen, Ziehen oder eine Pfeiltaste quer zur Bar wechselt die Ebene; Halten auf einem Arm wirkt wie ein Tipp.
  Der Name (`name`, sonst der `friendly_name` ihrer Entity, sonst die Nummer) ist das zugängliche Label. Der Ebenenwechsel funktioniert auch, wenn die Entity der Ebene nicht verfügbar ist.
- **Direktwahl:** ein Tipp auf eine Option am Wählrad wählt sie, wie im [Modus rotary](#modus-rotary); ein Tipp auf eine Ebene
  am Ring oder auf ihren Wert-Arm wechselt zu dieser Ebene. `rotiferashift.direct_select: false` schaltet beides ab.
- **Start:** die Ebene lebt nur im Browser. Nach einem Neuladen startet die Karte bei `start_level` (Index ab 0, Standard die erste Ebene);
  der aktive Arm zeigt sie. Mit `remember_level: true` zeigt die Karte stattdessen die zuletzt gewählte Ebene, siehe [Gemerkte Ebene](reference.md#gemerkte-ebene). Ein Ebenenwechsel ändert nie eine Entity.
- **Gemeinsame Wählrad-Optionen:** `direction`, `wrap`, `direct_select`, `sign`, `dial_font_size`, `arm_font_size` und `sign_color` stehen im Block
  `rotiferashift:` und gelten für alle Ebenen. Kartenebene-`entity`, `hold_action`, `labels`, `icons`, `show`, `sign` und der Block
  `rotaryshift:` werden mit Warnung ignoriert.
- **Größe:** `level_arm_length` ist die Länge eines Querarms über den Griff hinaus; der Standard ist der Standard von
  `back_arm_length` (hier 40 px). Ein Querarm ist mindestens bis zum Ringrand lang und hat ein rundes äußeres Ende; das Ende
  zum Ring hin ist gerade. Die Karte nimmt die Größe, die Ring und Wert-Arme brauchen. Das Minimum ist 16 px; ein kleinerer Wert warnt und wird auf 16 gesetzt.
- **Entfallen:** `levels[].color`, `level_dots` und `level_dots_side` werden mit Warnung ignoriert. Die Farben stehen in `styles:`,
  `level_values` steuert die Wert-Arme.
- **Visueller Editor:** die Schnellstart-Kachel **Rotiferashift** fragt nach einer `select`- oder `input_select`-Entity und schreibt
  zwei Ebenen mit dieser Entity. Die Ebenen setzt man in YAML; das Formular zeigt Modus (Erweitert), Ausrichtung, `handle_size`, `thickness` und `level_values`; die übrigen Größen und die `level_*`-Optionen stehen in YAML
  (siehe [Visueller Editor](configuration.md#visueller-editor)).

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `levels` | Pflicht | Liste aus 2 bis 10 Ebenen: `entity`, `name`, `icon`, `show`, `labels`, `icons`, `hold_action`, `states` |
| `start_level` | `0` | Index (ab 0) der Ebene, die die Karte nach einem Neuladen zeigt |
| `remember_level` | `false` | `true`: die zuletzt gewählte Ebene wird nach einem Neuladen gezeigt (je Browser gespeichert) |
| `level_wrap` | `false` | `true`: die Enden führen weiter, auf den Querarmen und am Ring |
| `level_direction` | `rtl` | `rtl` oder `ltr`: Reihenfolge der Ebenen am Ring |
| `level_arm_side` | `start` | `start` (oben bzw. links) oder `end` (unten bzw. rechts): der Querarm der aktiven Ebene |
| `level_ring` | `follow` | `follow` (die Plätze gleiten mit dem Griff) oder `fixed` (sie bleiben stehen) |
| `level_values` | `hide` | `show`: ein kleiner Arm außen an jeder inaktiven Ebene zeigt ihren Wert |
| `level_arm_length` | `40` | Länge eines Querarms über den Griff hinaus in px (16 bis 120), mindestens bis zum Ringrand |
| `back_arm_length` | `40` | Länge des kurzen Arms entlang der Bar in px (8 bis 120) |
| `rotiferashift.direction`, `.wrap`, `.direct_select`, `.sign`, `.dial_font_size`, `.arm_font_size`, `.sign_color` | wie `rotaryshift:` | Wählrad-Optionen für alle Ebenen |
| `rotiferashift.ring_width` | `26` | Breite des Ringbands in px (26 bis 48); ein breiterer Ring vergrößert die Karte |

Weitere Größen und die Griff-Optionen wie bei [Modus rotary](#modus-rotary).

## Modus `planum`

Planumshift: ein Wählrad über **Ebenen** mit einem festen Ring aus Tasten. Der Griff dreht sich durch die Ebenen wie das Wählrad
eines Rotaryshift, dahinter steht aber kein `select`: eine Ebene ist eine Seite der Karte. Der Ring um den Griff zeigt die
Elemente der aktiven Ebene, zum Beispiel je Kamera eine Ebene mit ihrem Privatsphären-Schalter und ihrem More-info.

```yaml
type: custom:slabton-card
mode: planum
name: Kameras
levels:
  - name: Garten
    icon: mdi:cctv
    items:
      - { entity: switch.garten_kamera_privat, name: Privat, icon: mdi:eye-off, icon_off: mdi:eye }
      - { entity: camera.garten, name: Garten, icon: mdi:cctv }
  - name: Tür
    items:
      - { entity: switch.tuer_kamera_privat, name: Privat, icon: mdi:eye-off, icon_off: mdi:eye }
```

- **Ebenen:** `levels` listet zwei bis acht Ebenen; mehr werden mit Warnung verworfen. Drehen am Wählrad zeigt die nächste oder
  vorige Ebene, an Home Assistant geht nichts. Eine Ebene zeigt ihr `icon` am Wählrad, ohne Icon ihren `name` (siehe
  `planumshift.show`). Halten am langen Arm führt das `hold_action` der Ebene aus.
- **Start:** die Ebene lebt nur im Browser. Nach einem Neuladen startet die Karte bei `start_level` (Index ab 0, Standard die erste Ebene). `remember_level: true` zeigt stattdessen die zuletzt gewählte Ebene.
- **Ring:** zehn Plätze, zwei Halbkreise zu je fünf: oben und unten bei einer waagerechten Bar, links und rechts bei einer senkrechten.
  Der Ring dreht sich nicht. Die Plätze füllen sich in Listenreihenfolge im Uhrzeigersinn: Plätze 1 bis 5 von links auf dem oberen
  Halbkreis (senkrecht von unten auf der linken Seite), Plätze 6 bis 10 von rechts auf dem unteren Halbkreis (senkrecht von oben auf der rechten Seite).
- **Elemente:** `items` einer Ebene hat bis zu zehn Plätze. `null` lässt einen Platz leer (er bleibt sichtbar und tut nichts), eine
  kürzere Liste lässt den Rest leer.
- **Schlüssel eines Elements:** `entity` oder `entities` (eine Liste aus bis zu 20 Entitäten, die ein Knopf gemeinsam schaltet),
  `name` (sonst der `friendly_name` der Entität), `icon`, `icon_off` (solange das Element aus ist), `tap_action`, `color` (feste Farbe seines Platzes), `states` (Regeln, siehe unten). Ein Element braucht
  eine Entität, `entities` oder eine `tap_action`.
- **Tippen und Halten:** ein Schalt-Element (alle Entitäten aus `switch`, `input_boolean` oder `light`) schaltet beim Tippen: sind alle
  an, gehen alle aus, sonst gehen alle an; ein gemischtes Element geht an. Jedes andere Element öffnet beim Tippen das More-info.
  `tap_action` ersetzt das. Halten öffnet das More-info. Vor einem Tipp gibt es keine Bestätigung.
- **Zustände:** an zeigt das Segment in der Griff-Farbe, aus ein blasses, gemischt (einige Entitäten an) ein halb getöntes.
  Ein Element, dessen Entitäten alle `unavailable` sind, ist grau und tut nichts. Ein Anzeige-Element ohne Icon zeigt den Zustand
  seiner Entität als Text. Nach einem Tipp zeigt sich der erwartete Zustand sofort; kommt die Meldung nicht innerhalb von 3 s, gilt wieder der echte.
- **Regeln (`states:`):** eine Regel an einem Element ändert seinen Platz, solange sie passt: `color` füllt das Segment voll, `icon` ersetzt `icon` / `icon_off`, `animation` (`pulse` oder `blink`) bewegt den Platz, `badge: true` markiert die Ebene. Eine Regel mit `entity` liest diese Entität; ohne sie den eigenen Zustand des Elements (bei einer Gruppe ihren Status). Eine Regel an einer Ebene setzt `icon` und `color` der Ebene am Wählrad und am Ring und nennt eine `entity`. Einzelheiten unter [Regeln (states)](reference.md#regeln-states).
- **Fächer (`badge: true`):** jede Ebene mit einem Element, dessen Regel `badge: true` setzt, bekommt ein Stück eines Rings um die Griffmitte, das in die Richtung ihrer Marke (Icon oder Name) am Wählrad zeigt. Ein Stück ist so breit wie sein Anteil am Kreis (360° geteilt durch die Zahl der Ebenen, abzüglich einer kleinen Fuge) und hat zu den Nachbarn eine helle Linie; es gibt also höchstens so viele Stücke wie Ebenen (8). Die Stücke drehen mit dem Wählrad. Ein Stück hat die `color` der Regel, sonst `--slabton-badge-color`, sonst die Fehlerfarbe des Themes; zählt ist das erste solche Element in der Reihenfolge der Plätze. Auch die aktive Ebene zeigt ihr Stück. Die Option heißt weiter `badge`. Radius: 0,055 bis 0,115 mal `handle_size`.
- **Ring folgt:** `level_ring: follow` (Standard) lässt den Ring mit dem Griff über die Bar gleiten, `fixed` hält ihn am Ruheplatz.
- **Mitte:** die Griffmitte ist der Punkt der Achse, darum liegt der Fächer. Das Karten-`icon` erscheint nur in der Kopfzeile. `center_icon` entfiel in 2.1.0: es warnt in der Konsole und wird ignoriert.
- **Hover:** eine Marke am Wählrad oder ein Ringplatz, der nur ein Icon zeigt, hat einen Hover-Text mit Name und Zustand, siehe [Hover-Text](reference.md#hover-text).
- **Wählrad:** die Optionen stehen im Block `planumshift:`: `direction`, `wrap`, `show` (Standard `icon`, oder `text`),
  `direct_select`, `dial_font_size`, `arm_font_size` und `ring_width` (Breite des Ringbands, Standard 26 px, 26 bis 48 px).
  Ein Tipp auf eine Marke des Wählrads wählt diese Ebene (`direct_select`, ab `handle_size` 80). Ein Ebenenname, der für seine Marke zu lang ist (unter 9 px), zeigt das Icon der Ebene; ohne Icon wird die Schrift kleiner.
- **Nicht verfügbar:** das Wählrad wird nie durch eine Entität gesperrt, die Karte hat keine. Nur die Elemente zeigen ihren Zustand.
- **Größe:** `back_arm_length` ist der kurze Arm entlang der Bar, wie bei Rotary. `level_arm_length` wirkt in diesem Modus nicht.
  Die Karte nimmt die Größe, die der Ring braucht; ein größeres `ring_width` macht sie größer.
- **Visueller Editor:** die Schnellstart-Kachel **Planumshift** fragt nichts und schreibt zwei leere Ebenen; die Elemente setzt man in YAML.
  Das Formular zeigt Modus (Erweitert), Ausrichtung, `handle_size` und `thickness`.
- **Farben:** die Tasten nehmen ihre Farben aus den Variablen unter [Planumshift-Ring](appearance.md#planumshift-ring). Eine feste `color` der Ebene färbt Griff und Ring, solange die Ebene aktiv ist; die `color` eines Elements seinen Platz. Reihenfolge: Regel am Element, `color` am Element, Regel an der Ebene, `color` der Ebene.

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `levels` | Pflicht | Liste aus 2 bis 8 Ebenen: `name`, `icon`, `color`, `hold_action`, `items` (bis 10 Plätze, `null` = leer), `states` |
| `start_level` | `0` | Index (ab 0) der Ebene, die die Karte nach einem Neuladen zeigt |
| `level_ring` | `follow` | `follow` (der Ring gleitet mit dem Griff) oder `fixed` (er bleibt stehen) |
| `remember_level` | `false` | `true`: die zuletzt gewählte Ebene wird nach einem Neuladen gezeigt (je Browser gespeichert) |
| `back_arm_length` | `40` | Länge des kurzen Arms entlang der Bar in px (8 bis 120) |
| `planumshift.direction`, `.wrap`, `.direct_select`, `.dial_font_size`, `.arm_font_size` | wie `rotaryshift:` | Wählrad-Optionen für alle Ebenen |
| `planumshift.show` | `icon` | `icon` oder `text`: was eine Ebene am Wählrad zeigt |
| `planumshift.ring_width` | `26` | Breite des Ringbands in px (26 bis 48) |
| Element `entity` / `entities`, `name`, `icon`, `icon_off`, `tap_action`, `color`, `states` | keine | Siehe *Schlüssel eines Elements* und *Regeln (states)* oben |

Weitere Größen und die Griff-Optionen wie bei [Modus rotary](#modus-rotary).

## Modus `orbis`

Orbisshift: ein runder Griff mit einem **vollen Ring**, ein Platz je Option eines `select` oder `input_select` (höchstens
zwölf); die Plätze teilen sich den ganzen Kreis. Keine Bar, keine Kreuzarme, kein Wischen und keine Ebenen: die Karte besteht
aus Griff und Ring.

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

Eine Klimaanlage: das Select wählt den Modus, `COOL` blinkt, solange ein Kühllauf läuft, und Halten des Griffs startet ihn.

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

- **Ring:** ein Platz je Option, zusammen ein voller Kreis: bei N Optionen ist jeder Platz 360°/N breit (12 Optionen: je 30°,
  4 Optionen: je 90°, 2 Optionen: zwei Halbringe, 1 Option: ein geschlossener Ring). Der erste Platz sitzt mittig oben, die
  übrigen folgen in der Reihenfolge der Optionen der Entität: im Uhrzeigersinn, mit `orbis.direction: left` dagegen. Der Ring
  steht still; bekommt oder verliert das Select Optionen, werden die Plätze neu gezeichnet. Größe von Ring und Karte sind die
  von zwölf Plätzen, egal wie groß N ist: sie wachsen mit `handle_size` und `ring_width`, bis einer von zwölf Plätzen am Bogen 24 px breit ist.
- **Tippen und Halten:** ein Tipp auf einen Platz sendet seine Option (`select.select_option` oder `input_select.select_option`).
  Ein Tipp auf den Griff sendet die nächste Option (nach der letzten die erste), ein **Doppeltipp** die vorige; ein einzelner
  Tipp auf den Griff wirkt deshalb kurz verzögert. Halten des Griffs führt eine Halte-Aktion aus (siehe unten). Die Pfeiltasten am Griff wechseln zur
  nächsten und zur vorigen Option. Die gesendete Option erscheint sofort und steht bis zu 3 s für den Zustand.
- **Stups:** ein Tipp auf einen Platz (auch Enter oder Leertaste auf einem fokussierten Platz) stupst den Griff in Richtung
  dieses Platzes, um 12 % des Griffs in etwa 0,26 s, und er springt zurück. Der aktive Platz stupst ebenfalls und sendet nichts.
  Tipp, Doppeltipp oder Halten auf dem Griff, eine Änderung von außen, ein leerer Platz und eine gesperrte Karte stupsen nicht.
  Bei eingestellter reduzierter Bewegung im System bleibt der Griff ruhig.
- **Aktive Option:** ihr Platz leuchtet in der Griff-Farbe, und eine **LED** auf dem Griff zeigt darauf, um den Punkt in der
  Mitte (der Punkt hat einen dunklen Halo-Ring wie beim Rotaryshift). `orbis.sign_color` färbt die LED.
- **Zahl der Optionen:** es gibt keine leeren Plätze. **Mehr als zwölf:** die ersten zwölf gelten, die Karte warnt einmal in
  der Konsole. **Keine Optionen:** ein blasser, geschlossener Ring, der nichts tut.
- **Nicht verfügbar:** der Ring ist blass und nichts läuft, auch ohne Optionen. Eine Entität im Zustand `unknown` gilt als nicht verfügbar. `allow_unavailable_actions: true` lässt Aktionen
  durch, solange die Entität nicht verfügbar ist.
- **Texte:** ein Platz zeigt den Text seiner Option, mit `orbis.show: icon` sein Icon (eine Option ohne Icon zeigt ihren Text).
  `orbis.labels` benennt Optionen um, `orbis.icons` gibt ihnen Icons. Der Text läuft auf dem Bogen des Rings, mit dem Platz
  gedreht, wie beim Rotiferashift: die Plätze in der unteren Hälfte laufen andersherum, damit der Text aufrecht liest (ein
  Platz auf 3 oder 9 Uhr liest senkrecht). Ein Icon bleibt aufrecht. Platz für einen Text ist der Bogen seines Platzes auf der
  Mitte des Bands (360°/N, bei zwölf Optionen 30°), höchstens aber der Bogen, auf dem der Text läuft (80°); er wächst also mit
  weniger Optionen, mit `handle_size` und mit `ring_width`. Ein zu breiter Text wird kleiner (bis 7 px) und dann
  gekürzt; ein Platz mit nur einem Icon oder gekürztem Text hat den vollen Text als Hover-Text. `--slabton-ring-font-size` setzt die größte Schrift.
- **States:** `orbis.states` setzt je Option eine `color` (färbt Platz und Griff, solange die Option aktiv ist), ein `icon`
  (gewinnt gegen `orbis.icons`, egal was `show` sagt) und eine `animation` (`pulse` oder `blink`, läuft, solange die Option aktiv ist;
  sie bewegt den Platz und sein Icon oder seinen Text).
- **Regeln:** `orbis.states.<option>.rules` ändern `color`, `icon` und `animation` der aktiven Option nach dem Zustand einer
  Entität. Die erste passende Regel gewinnt und geht den festen Werten der Option vor. Jede Regel braucht eine `entity` und
  eines von `value` oder `from`; mit `attribute` liest sie dieses Attribut statt des Zustands. Siehe [Regeln (states)](reference.md#regeln-states).
- **Halte-Aktion:** Halten des Griffs führt `orbis.states.<option>.hold_action` der aktiven Option aus, sonst die `hold_action`
  der Karte, sonst More-Info. `action: none` tut nichts, ebenso `cycle`, `cycle_back`, `toggle` ohne `entity` und nicht
  unterstützte Aktionen (mit Hinweis in der Konsole). Ein Tipp auf den Griff direkt vor dem Halten verfällt.
- **Farben:** die Plätze nehmen ihre Farben aus den Variablen der anderen Ringe: siehe
  [Planumshift-Ring](appearance.md#planumshift-ring).
- **Visueller Editor:** die Schnellstart-Kachel **Orbisshift** schreibt `mode: orbis` für das gewählte Select. Das Formular
  zeigt Entität, Modus (Erweitert), `handle_size` und die Drehrichtung.

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `entity` | Pflicht | Eine `select`- oder `input_select`-Entität |
| `handle_size` | `100` | Größe des Griffs in px; der Ring wächst um ihn |
| `orbis.direction` | `right` | `right` (Uhrzeigersinn) oder `left` (dagegen): wie die Plätze um den Ring laufen |
| `orbis.sign_color` | Icon-Farbe des Griffs | Farbe der LED |
| `orbis.show` | `text` | `text` oder `icon`: was ein Platz zeigt |
| `orbis.labels` | keine | Map `option: text` |
| `orbis.icons` | keine | Map `option: icon` (mit `show: icon`) |
| `orbis.states` | keine | Map `option: { color, icon, animation, rules, hold_action }` |
| `hold_action` | More-Info | Aktion beim Halten des Griffs, für Optionen ohne eigene |
| `orbis.ring_width` | `26` | Breite des Ringbands in px (26 bis 48) |
| `allow_unavailable_actions` | `false` | Aktionen laufen, solange die Entität nicht verfügbar ist |

Der Griff ist immer rund. Name, Icon, Kopfzeile und Look-Optionen gelten wie bei den anderen Shift-Modi; Optionen der Bar-Modi
(`orientation`, `thickness`, `levels`, `rotaryshift` und Ähnliches) wirken nicht: die Karte sagt das einmal in der Konsole.

