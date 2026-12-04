# Modi

In jedem Modus folgen Bar und Griff Material 3: tonaler Track, Füllung und Griff in der Zustandsfarbe (ohne Zustandsfarbe die
Primärfarbe), Icon und Text in passend heller oder dunkler Farbe, Schatten der Stufe 1 und State Layer bei Hover, Fokus und Drücken.
Ein langer Griff-Text (Wert, Timer, Uhr) schrumpft, bis er in den Griff passt. Gesetzte Farben gewinnen; die Einzelheiten und der
Weg zur früheren Optik stehen unter [Darstellung](appearance.md#material-3-optik).

## Modus `state`

![Modus state](/assets/shots/state-light.png#only-light)
![Modus state](/assets/shots/state-dark.png#only-dark)

![Modus state mit Griff-Überstand](/assets/shots/state-overhang-light.png#only-light)
![Modus state mit Griff-Überstand](/assets/shots/state-overhang-dark.png#only-dark)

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

Handle ragt an beiden Enden heraus (Füllung am ersten Zustand leer, am letzten voll):

```yaml
type: custom:slabton-card
entity: input_select.heating_mode
handle_overhang: true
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
wird auf `flex` zurückgesetzt. Der visuelle Editor bietet die Auswahl **Darstellung: Standard / Stickshift** und die
Optionen unten; die Aktionen je Zustand bleiben YAML-only.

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

Pfeiltasten verschieben den Wert um einen Schritt (ohne Schrittweite: 1 % des Bereichs). Ein Bereich mit max nicht größer als min lässt die Bar leer, meldet eine Konsolenwarnung und deaktiviert das Ziehen.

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
- **Garagentore und Tore:** Tippen schaltet ohne Rückfrage um. Dort eine eigene `tap_action` mit `confirmation` setzen.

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
bar_text: "{value} von 10"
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
bar_text: "noch {remaining_text}"
timer:
  info: "Ende {target}"
```

Countdown auf ein Datum:

```yaml
type: custom:slabton-card
entity: input_datetime.schuetzenfest
mode: timer
name: Schützenfest
bar_text: "noch {remaining_text} bis Schützenfest"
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

