# Konfiguration

Minimal:

```yaml
type: custom:slabton-card
entity: input_select.heizung_modus
```

Der Modus folgt der Entity-Domain: `lock` / `alarm_control_panel` ergeben `lock`,
`sensor` / `number` / `input_number` ergeben `value`, `counter` ergibt `counter`, `timer` ergibt `timer`,
alles andere `state`. `input_datetime` / `input_date`, `clock`, `rotary`, `rotifera`, `planum` und `orbis` brauchen ein ausdrückliches `mode:`.

> Geändert in diesem Release: `counter.*`- und `timer.*`-Entities liefen bisher im Modus `state`.
> Mit `mode: state` bleibt das alte Verhalten.

## Schnellstart im visuellen Editor

Eine Karte, die noch nicht eingerichtet ist (nur `type`, `entity` und `name`), zeigt im visuellen Editor über dem
Formular einen **Schnellstart**: Kacheln mit Live-Vorschau und Kurztext. Eine Kachel wählen, und der Editor trägt die
Optionen ein:

| Kachel | Frage | Ergebnis |
| --- | --- | --- |
| Keine | keine | Schließt den Schnellstart, die Config bleibt wie sie ist |
| Uhr | keine | `mode: clock` |
| Timer | eine `timer.*`-Entity | `entity`, `mode: timer` |
| Schloss | eine `lock.*`- oder `alarm_control_panel.*`-Entity | `entity`, `mode: lock` |
| Thermometer | ein Temperatur-`sensor.*` | `entity`, `mode: value`, `min: -10`, `max: 40`, `unit: "°C"`, `decimals: 1`, `icon: mdi:thermometer` |
| Thermostat | eine `climate.*`-Entity | `entity`, `bar.attribute: current_temperature`, `bar.unit: "°C"`, `value_text: { template: "{value}" }`; der Modus bleibt `state` |
| Jalousie | eine `cover.*`-Entity | `entity`, `mode: value`, `orientation: vertical`, `thickness: 64`, `bar.segments` (10 Lamellen, grau geschlossen, blau offen; die Farben sind `var(--slabton-shutter-closed-color, #757575)` und `var(--slabton-shutter-open-color, #2196f3)`) |
| Balance / Positiv-Negativ | eine `input_number.*`- oder `number.*`-Entity | `entity`, `mode: value`, `bar.origin: center` (der Bereich kommt aus `min` und `max` der Entity) |
| Lautstärke | eine `media_player.*`-Entity | `entity`, `mode: value`, `bar.attribute: volume_level`, `bar.unit: "%"` |
| Player | eine `media_player.*`-Entity | `entity`, `mode: state`, `stickshift: true` (Medientasten, siehe [Medientasten](modes.md#medientasten)) |
| Licht | eine `light.*`-Entity | `entity`, `mode: value`, `bar.attribute: brightness`, `bar.unit: "%"` |
| Batterie | ein Batterie-`sensor.*` (`device_class: battery`), optional: eine Lade-Entity | `entity`, `mode: value`, `min: 0`, `max: 100`, `unit: "%"`, `decimals: 0`, `icon: mdi:battery`, mit Lade-Entity `bar.charging_entity` |
| Farbverlauf | ein `sensor.*` | `entity`, `mode: value`, `min: 0`, `max: 100`, `bar.gradient` von Blau (0) über Grün (50) nach Rot (100) |
| Schwellenfarben | ein `sensor.*` | `entity`, `mode: value`, `min: 0`, `max: 100`, `thresholds`: Grün ab 0, Gelb ab 60, Rot ab 85 |
| Leistung | ein `sensor.*` mit `device_class: power` | `entity`, `mode: value`, Bereich, Einheit und Icon des Energie-Presets (0 bis 5000 W), `thickness: 32`, `handle_shape: none`, `handle_content: none`, orange Füllung, `value_text` am Ende |
| Doppelte Bar | ein numerischer `sensor.*`, `input_number.*` oder `number.*`, optional: eine zweite für die Endseite | `mode: value`, `double: { start: { entity }, end: { entity } }` (ohne zweite Entity zeigen beide Seiten die erste) |
| Traverseshift | keine | `mode: traverse`; die Richtungen (`traverseshift:`) setzt man in YAML |
| Rotaryshift | eine `select.*`- oder `input_select.*`-Entity | `entity`, `mode: rotary`; die Optionen des Wählrads (`rotaryshift:`) setzt man in YAML |
| Rotiferashift | eine `select.*`- oder `input_select.*`-Entity | `mode: rotifera`, zwei `levels` mit dieser Entity; die übrigen Ebenen, Namen und Wählrad-Optionen setzt man in YAML |
| Planumshift | keine | `mode: planum`, zwei leere `levels`; Ebenen und Elemente setzt man in YAML |
| Orbisshift | eine `select.*`- oder `input_select.*`-Entität | `entity`, `mode: orbis`; Texte, Icons und States der Optionen (`orbis:`) setzt man in YAML |

- Das Ergebnis ist eine normale Config: jede Option bleibt im Code-Editor änderbar; das Formular zeigt nur die Kernoptionen (siehe [Visueller Editor](#visueller-editor)). Nichts verweist auf die Kachel zurück.
- Eine Kachel **ersetzt** die Optionen der Karte (Schlüssel, die Home Assistant selbst verwaltet, etwa `grid_options` und `visibility`, bleiben). Der Editor von Home Assistant hat kein Rückgängig; wähle "Keine", wenn die Karte schon passt.
- Den Schnellstart gibt es nur im visuellen Editor, nicht in YAML. Die Kacheln Thermometer und Batterie schreiben Bereich, Einheit, Nachkommastellen und Icon aus und nutzen kein `preset:` mehr; `preset:` setzt nur Bereichs-Vorgaben für den Modus `value` und wirkt in YAML weiter. Der visuelle Editor hat kein Feld für `preset`; das setzt du in YAML.
- `min` und `max` einer Kachel sind ausdrückliche Werte. Wechselst du danach die Entity auf eine `input_number` / `number` oder setzt `bar.attribute`, passe `min` und `max` an oder lösche sie, sonst gewinnen sie gegen den Bereich der Entity.
- Im visuellen Editor steht die Option `mode` in der eingeklappten Sektion **Erweitert**, direkt unter der Entity.
- Sobald die Karte eine weitere Option hat, erscheint der Schnellstart nicht mehr.
- **Thermostat** liest nur die gemessene Temperatur (Bar nur lesend, der Griff behält seine normalen Aktionen). Der Bereich kommt aus `min_temp` / `max_temp` der Entity.
- **Jalousie** listet jede `cover.*`, nicht nur Jalousien: ein Garagentor oder Tor erscheint auch, und ein Tipp schaltet es ohne Rückfrage um. Wähle die Entity mit Bedacht. Die Lamellenfarben folgen den Variablen `--slabton-shutter-open-color` und `--slabton-shutter-closed-color` (Theme, ein Elternelement der Karte oder card-mod auf `:host`); ohne sie bleibt die Karte blau und grau, siehe [Segmentierte Bar](appearance.md#segmentierte-bar).
- **Balance** füllt von der Mitte des Bereichs aus, bei -100 bis 100 ist 0 also der neutrale Punkt; der Griff setzt die Entity. Bei einem nicht symmetrischen Bereich (etwa -50 bis 100) setze `bar.origin: 0` selbst, siehe [Füllung ab einem Ursprung](appearance.md#fullung-ab-einem-ursprung).
- **Lautstärke** und **Licht** listen jede `media_player.*` und `light.*` (die Auswahl filtert nur nach Domain). Ein Player ohne Lautstärke-Funktion und ein Licht, das sich nicht dimmen lässt (nur Farbmodus `onoff`), lassen sich nicht ziehen; der Tipp funktioniert weiter. Siehe [Ein Attribut setzen](#ein-attribut-setzen).
- **Batterie** listet nur Sensoren mit `device_class: battery`. Ein Heim-Akku, der das nicht meldet, fehlt in der Liste: wähle "Keine" und setze `min: 0`, `max: 100`, `unit: "%"` selbst (oder `preset: soc`). Die Kachel fragt optional nach einer Lade-Entity, siehe [Ladefluss](appearance.md#ladefluss).
- **Player** listet jede `media_player.*`. Ihre Tasten folgen den Funktionen des Players: vorheriger und nächster Titel sind Aktionspunkte, Stopp, Pause und Abspielen folgen dem Zustand des Players, siehe [Medientasten](modes.md#medientasten).
- **Farbverlauf** und **Schwellenfarben** bieten nur `sensor.*` an und schreiben den Bereich 0 bis 100. Ein Sensor mit anderem Bereich (etwa °C) braucht `min` und `max` in YAML, sonst stimmen Füllung und Stufen nicht.
- **Leistung** listet nur `sensor.*` mit `device_class: power`; Bereich 0 bis 5000 W.
- **Traverseshift** fragt nichts und schreibt nur `mode: traverse`; die vier Richtungen (`traverseshift:`) setzt man danach in YAML, siehe [Modus traverse](modes.md#modus-traverse).
- **Rotaryshift** listet `select.*` und `input_select.*` und schreibt nur `entity` und `mode: rotary`, siehe [Modus rotary](modes.md#modus-rotary).
- **Rotiferashift** listet `select.*` und `input_select.*`; die gewählte Entity wird die ersten zwei Ebenen, der Rest ist YAML, siehe [Modus rotifera](modes.md#modus-rotifera).
- **Planumshift** fragt nichts und schreibt `mode: planum` mit zwei leeren Ebenen; die Elemente setzt man in YAML, siehe [Modus planum](modes.md#modus-planum).
- **Orbisshift** listet `select.*` und `input_select.*` und schreibt nur `entity` und `mode: orbis`, siehe [Modus orbis](modes.md#modus-orbis).
- **Doppelte Bar** schreibt beide Seiten in `double:`; die zweite Frage ist optional. Ohne sie lesen beide Seiten die erste Entity: für eine zweite `double.end.entity` in YAML ändern. Bereich 0 bis 100, sofern `min` und `max` nicht gesetzt sind, siehe [Doppelte Bar](appearance.md#doppelte-bar).

## Visueller Editor

Das Formular zeigt die Kernoptionen. Alle anderen Optionen gibt es nur in YAML. Beim Speichern im Formular bleiben YAML-Optionen erhalten, die es nicht zeigt.

- Im Formular aller Modi außer traverse, rotary, rotifera, planum und orbis: `entity`, `name`, `icon`, `thickness`, `fill_color` und der Schalter `scale` (an oder aus; die Skalen-Optionen bleiben in YAML). Eine `thickness` als `var(--name)` erscheint als Textfeld.
- Sektion **Erweitert**: `mode`.
- Modus `traverse`: `entity` (optional), `handle_size`, `thickness` und `handle_shape` stehen im Formular; `name`, `icon`, `arm_length` und der Block `traverseshift:` (Richtungen) nur in YAML.
- Modus `rotary`: `entity` (Pflicht, `select` oder `input_select`), `orientation`, `handle_size` und `thickness` stehen im Formular; `name`, `icon`, `arm_length`, `back_arm_length`, `bar_length`, der Block `rotaryshift:`, `handle_effect` und die Ränder (`styles: bar-border`, `styles: handle-border`) nur in YAML.
- Modus `rotifera`: `orientation`, `handle_size`, `thickness` und `level_values` stehen im Formular; `levels`, `start_level`, `level_arm_length`, die Optionen `level_wrap`, `level_direction`, `level_arm_side`, `level_ring` und der Block `rotiferashift:` nur in YAML.
- Modus `planum`: `orientation`, `handle_size` und `thickness` stehen im Formular; `levels`, `start_level`, `level_ring`, die Elemente und der Block `planumshift:` gehen nur in YAML.
- Modus `orbis`: `entity` (Pflicht, `select` oder `input_select`), `handle_size` und die Drehrichtung (`orbis.direction`) stehen im Formular; `name`, `icon`, Texte, Icons und States der Optionen und `orbis.ring_width` nur in YAML.
- Modus `value`: `min`, `max`, `unit`. Diese Felder fehlen, wenn der Block `bar:` denselben Schlüssel setzt; dort ändern.
- Nur in YAML: `header_*`, `step`, `decimals`, `preset`, `drag`, `hold_reverse`, `allow_unavailable_actions`, `swipe_threshold`, `arm_service`, `style` und `stickshift`, `value_text`, `bar`, `target`, `text`, die Aktionen, die Blöcke `counter`, `timer` und `clock`, das Layout (außer `thickness`), die Farben (außer `fill_color`) und die Skalen-Optionen (außer dem Schalter).
- Unter dem Formular verlinkt ein Hinweis auf diese Seite.

## Allgemeine Optionen

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `entity` | Pflicht (nicht bei `clock`) | Entity-ID |
| `mode` | nach Domain | `state`, `lock`, `value`, `counter`, `timer`, `clock`, `traverse` (Traverseshift, siehe [Modus traverse](modes.md#modus-traverse)), `rotary` (Rotaryshift, siehe [Modus rotary](modes.md#modus-rotary)), `rotifera` (Rotiferashift, siehe [Modus rotifera](modes.md#modus-rotifera)), `planum` (Planumshift, siehe [Modus planum](modes.md#modus-planum)), `orbis` (Orbisshift, siehe [Modus orbis](modes.md#modus-orbis)) |
| `bar` | keiner | Bar-Wert getrennt vom Button, auch aus einem Attribut (`bar.attribute`), siehe [Bar-Wert](appearance.md#bar-wert); `bar.origin` startet die Füllung an einem Ursprung, siehe [Füllung ab einem Ursprung](appearance.md#fullung-ab-einem-ursprung); `bar.segments` teilt die Bar in Segmente, siehe [Segmentierte Bar](appearance.md#segmentierte-bar); `bar.gradient` färbt die Füllung nach Wert, siehe [Verlauf](appearance.md#verlauf) |
| `value_text` | keiner | Block für den Wert-Text: `template` (Text mit [Platzhaltern](appearance.md#platzhalter)), `position`, `align`, `valign`, `side`, `gap` und die `tap_action`, `double_tap_action`, `hold_action` eines Textes außerhalb der Bar. Die Seiten von `double:` nutzen denselben Block. Ein Text außerhalb einer waagerechten Bar bleibt bei 0 % und 100 % innerhalb der Bar-Enden (er wird nach innen geschoben, nicht abgeschnitten). Siehe [Wert-Text](appearance.md#wert-text) und [Textplatzierung](appearance.md#textplatzierung) |
| `name` | keiner | Header-Text |
| `icon` | nach Modus | Header- und Griff-Icon |
| `header_position` | `top` | `top`, `bottom`, `none` |
| `header_icon_position` | `left` | `left` (wie bei der Tile-Karte), `right`, `none` (kein Icon im Header, der Name bleibt) |
| `header_align` | `start` | `start`, `center`, `end`: Lage von Icon und Name in der Header-Zeile |
| `orientation` | `horizontal` | `horizontal`, `vertical` |
| `direction` | `ltr` | `ltr`, `rtl` |
| `length` | 0 | Bar-Länge in px (0 = volle Breite; vertikal Standard 160), oder ein Prozenttext wie `"80%"` der Kartenbreite (nur waagerecht, 1 bis 100). Haben Skalen-Beschriftungen an den Enden, hält die Bar Platz dafür, siehe [Skala](appearance.md#skala) |
| `thickness` | 48 | Bar-Dicke in px (12 bis 200) oder eine Theme-Variable `var(--name)` / `var(--name, 40px)`. Für die Prüfungen zählt der px-Wert des Fallbacks (ohne Fallback: 48); die Karte leitet ihre Maße aus der Variable ab. Alles andere warnt und nimmt den Standardwert |
| `handle_size` | 40 | Griffgröße in px (8 bis 200) oder eine Theme-Variable wie bei `thickness` (`var(--name, 40px)`) |
| `handle_shape` | `round` | `round`, `oval`, `square`, `none` (nur Text oder Icon, keine Bedienung, siehe [Griff ohne Form](appearance.md#griff-ohne-form)) |
| `handle_position` | `flex` | `flex`, `fixed`, `switch`, `start`, `mid`, `end` |
| `fixed_position` | 50 | Position in % bei `fixed` |
| `handle_content` | `icon` (`text` bei `value`, `counter`, `timer`, `clock`) | `icon`, `position`, `text`, `none` |
| `border_width` | 0 | Rand der Bar in px |
| `border_radius` | automatisch | Eckenradius der Bar in px |
| `card_frame` | `true` | `false`: Karte ohne Rand, Schatten und Hintergrund (Padding bleibt), siehe [Kartenrahmen](appearance.md#kartenrahmen) |
| `animation` | `slide` | `none`, `slide`, `fade`, `pulse`, `shimmer` |
| `bar_color`, `fill_color`, `handle_color`, `text_color`, `border_color` | Theme | CSS-Farben |
| `bar_state_color` | `false` | `true` färbt die ganze Bar in der Farbe des aktuellen Zustands (`states[].color`), siehe [Zustandsfarbe](appearance.md#zustandsfarbe) |
| `bar_fill_rounded` | `false` | `true` rundet das Wert-Ende der Füllung wie die Bar; nicht mit `bar.origin`, `bar.segments`, `stickshift`, siehe [Runde Füllung](appearance.md#runde-fullung) |
| `bar_track_from_fill` | `false` | `true` gibt der Spur einen Anteil der aktiven Farbe; wird mit `bar_color`, `styles` `bar-color` oder `bar_state_color` mit Warnung ignoriert; bei `double:` folgt die Spur der `color` jeder Seite, nicht ihrem `gradient` (Warnung), siehe [Spur aus der Füllfarbe](appearance.md#spur-aus-der-fullfarbe) |
| `thresholds` | keiner | Liste aus `{ from, color, text_color }`: Bar-Farbe und Textfarbe nach Wertbereich (Modus `value` oder `bar.entity`, nicht mit `stickshift`); eine `color` oder `text_color`, die CSS ablehnt (etwa `red 50%`), warnt und malt nichts, siehe [Schwellenfarben](appearance.md#schwellenfarben) |
| `styles` | keine | Map mit CSS-Variablen, siehe [Styling](appearance.md#styling) |
| `tap_action`, `double_tap_action`, `hold_action` | nach Modus | HA-Aktionen plus `cycle`, `cycle_back` |
| `switches` | keine | `start`, `mid`, `end`, je mit `entity`, `icon`, `name`, `states`, Aktionen, siehe [Switch-Zustände](#switch-zustande-und-griff-zonen) |
| `handle_zones` | keine | `start`, `mid`, `end`, je mit eigenen Aktionen, `entity`, `icon`, `states` für den Griff |
| `text` | Standardwerte | Schriftgröße und Farbe je Textbereich, siehe [Textdarstellung](appearance.md#textdarstellung) |
| `scale` | keine | Striche und Beschriftung, je innen oder außerhalb der Bar, siehe [Skala](appearance.md#skala) |
| `target` | keine | Zweiter, nur lesender Wert als Marke an der Bar (nur Modus `value`), siehe [Zielmarke](appearance.md#zielmarke) |
| `double` | keine | Zwei Entities als zwei Balken auf einer Bar mit verschiebbarem Nullpunkt, nur Anzeige (nur Modus `value`), die eigene `entity` der Karte ist optional, siehe [Doppelte Bar](appearance.md#doppelte-bar) |

Ein `cover`-Entity läuft ohne weitere Optionen im Modus `value`: Ziehen setzt die Position, Tippen schaltet um, Halten stoppt, siehe [Covers](modes.md#covers).

`call-service` (mit `service` / `service_data`) wird als veralteter Alias von `perform-action` akzeptiert und kann in einer späteren Version entfallen.

## Logarithmische Skala (`bar.scale`)

`bar.scale: log` bildet den Wert logarithmisch auf die Bar ab: jede Zehnerpotenz bekommt gleich viel Länge. Bei einem Bereich über mehrere Dekaden, etwa der Ladeleistung einer Wallbox von 1 kW bis 150 kW, stehen 1 kW, 10 kW und 100 kW gleich weit auseinander.

```yaml
type: custom:slabton-card
entity: sensor.wallbox_leistung
mode: value
name: Ladeleistung
bar:
  scale: log
  min: 1000
  max: 150000
  unit: W
  decimals: 0
```

- Werte: `linear` (Standard) oder `log`. `bar.scale` ist nicht der Block `scale:` auf oberster Ebene: `bar.scale` legt fest, wie ein Wert auf die Bar abgebildet wird, `scale:` zeichnet die Striche und Beschriftung. Beides lässt sich zusammen nutzen.
- `log` braucht ein `min` über 0 in der Karten-Konfiguration; der Bereich, den eine Entity mitbringt, zählt nicht. Sonst warnt die Karte in der Konsole und bleibt linear.
- Unter `min` läuft die Bar in den ersten 5 % linear: 0 ist die leere Bar am Anfang, `min` steht bei 5 %, ab `min` ist die Skala logarithmisch bis `max`. Werte über `max` stehen am Ende. Ein Ziehen in die ersten 5 % ergibt `min`; 0 lässt sich per Ziehen nicht setzen.
- Füllung, Griff, Pfeiltasten, Zielmarke (`target`), `bar.gradient` und `bar.segments` folgen der logarithmischen Skala. Die Schwellenfarben (`thresholds`) richten sich nach dem Wert, nicht nach der Position.
- `scale:` auf einer Log-Bar: ein Strich bei `min`, bei jeder Zehnerpotenz dazwischen und bei `max`. `scale.labels` funktioniert wie gewohnt; `scale.ticks` wird mit Warnung ignoriert.
- Pfeiltasten ohne `step`: 1 % der Barlänge je Druck, auf dem Bildschirm also überall gleich weit. Mit `step` gilt der Schritt wie gewohnt.
- Nicht kombinierbar mit `stickshift`, `bar.origin` außer dem Anfang und den Modi `traverse`, `rotary` und `rotifera` (Warnung, linear). Außerhalb des Modus `value` braucht die Log-Skala eine `bar.entity`.
- `double:`: die Skala wird je Seite gesetzt, `double.start.scale` und `double.end.scale` (`linear` oder `log`). Eine Seite ohne eigenen Wert nimmt `bar.scale`; so hält `bar.scale: log` beide Seiten logarithmisch. Jede Seite rechnet auf ihrem eigenen `min` bis `max`: 0 ist eine leere Seite, `min` steht bei 5 % ihrer Hälfte. `double.zero` darf verschoben werden. Eine logarithmische Seite braucht ein `min` über 0 in ihrer Konfiguration; sonst warnt die Karte (der Schlüssel der Seite wird genannt), und nur diese Seite ist linear. Ein ungültiger `scale`-Wert warnt und ist linear.

```yaml
type: custom:slabton-card
mode: value
double:
  zero: 30
  start:
    entity: sensor.ladeleistung_entladen
    min: 100
    max: 10000
    scale: log
    color: blue
  end:
    entity: sensor.ladeleistung_laden
    min: 0
    max: 150000
    scale: linear
    color: green
```
- Nicht im visuellen Editor (nur YAML). Der Editor zeigt einen Hinweis, wenn `bar.scale: log` kein `min` über 0 hat.

## Ein Attribut setzen

Mit `mode: value` und einem `bar.attribute` der eigenen Entity der Karte kann die Bar das Attribut auch **setzen**. Zwei Attribute sind bekannt:

| Entity | `bar.attribute` | Service | Hinweise |
| --- | --- | --- | --- |
| `light.*` | `brightness` | `light.turn_on` mit `brightness_pct`; `light.turn_off` bei 0 % | 0 bis 255 als ganze Prozent; ein eingeschaltetes Licht zeigt nie 0 % |
| `media_player.*` | `volume_level` | `media_player.volume_set` mit `volume_level` | 0 bis 1 als ganze Prozent |

```yaml
type: custom:slabton-card
entity: light.wohnzimmer
mode: value
bar:
  attribute: brightness
```

- Einheit `%`, Bereich 0 bis 100, Schritt 1 und keine Nachkommastellen sind die Vorgaben; `min`, `max`, `step`, `unit` und `decimals` überschreiben sie weiterhin. `min` und `max` müssen innerhalb von 0 bis 100 liegen, dem Bereich der Services: ein Wert außerhalb wird mit einer Warnung in der Konsole auf 0 oder 100 begrenzt (vorher sendete `max: 500` ein `brightness_pct: 500`, das Home Assistant ablehnte). Bleibt danach `max` nicht größer als `min`, zeigt die Karte den Konfigurationsfehler.
- Griff ziehen oder Pfeiltasten (1 % je Druck). Die Bar behält den neuen Wert, bis die Entity ihn meldet, höchstens 10 s (auch wenn sie zuerst den alten Wert meldet, wie Zigbee-Lichter). Ein Wert neben dem gesetzten, auf der Seite des Ziels (vom alten Wert aus gesehen), gilt als erreicht, sobald sich die Entity bewegt hat: 1 Punkt bei einem Licht, 5 bei einem Player (viele Player gehen in Schritten von 0,05 und melden 55 für gesetzte 53). Ein Wert, der vor dem Ziel stehen bleibt (59 für 60, vom Wert 50 aus), hält deinen Wert bis zum Timeout von 10 s offen; der Griff bleibt auf dem Ziel.
- **Aus** zeigt eine leere Bar. Ziehen schaltet ein Licht mit der gewählten Helligkeit ein; auf 0 % gezogen ruft die Karte `light.turn_off` statt `light.turn_on` mit `brightness_pct: 0` auf, das Integrationen unterschiedlich behandeln. Ein ausgeschalteter Player lässt sich nicht ziehen (viele Integrationen lehnen `volume_set` im Zustand aus ab): ein Tipp schaltet ihn zuerst ein.
- Ein Tipp ruft `light.toggle` oder `media_player.toggle`. Ein Player, der sich nur einschalten lässt (ohne Aus), ruft im Zustand aus `media_player.turn_on` auf. Ein Player ohne Ein und Aus nutzt `media_player.media_play_pause` und öffnet More-Info, wenn er auch das nicht kann. Halten öffnet More-Info. `tap_action`, `double_tap_action` und `hold_action` überschreiben das wie überall.
- Die Entity muss es können: ein Licht braucht einen Dimm-Farbmodus (mehr als `onoff`), ein Player die Lautstärke-Funktion. Sonst ist die Bar nur lesend: eine aktive Entity ohne das Attribut zeigt „–“, ein gemeldeter Wert bleibt sichtbar (der Tipp funktioniert weiter).
- `preset:` gilt bei einem setzbaren Attribut nicht: er wird mit Konsolenwarnung ignoriert, der Bereich bleibt 0 bis 100 (`min` und `max` wirken wie oben).
- Nur mit ausdrücklichem `mode: value`. Eine Licht- oder Player-Karte im Modus `state` (Standard) ändert sich nicht, auch nicht mit `bar.attribute`. Andere Attribute und ein getrenntes `bar.entity` bleiben nur lesend. Lichtgruppen und Player mit nur relativen Lautstärke-Schritten sind nicht abgedeckt.

## Switch-Zustände und Griff-Zonen

`switches.<slot>` (`start`, `mid`, `end`) kann den Zustand einer eigenen Entity zeigen. Jeder Eintrag in `states` hat einen `value` (Zustand der Entity), ein `icon`, eine `color` für das Icon (CSS-Farbe oder `var(--…)`) und optional ein `label`, das als zugänglicher Name `name` ersetzt. Ohne Treffer (auch `unavailable` / `unknown`) behält der Switch sein `icon` und hat keine Farbe.

```yaml
type: custom:slabton-card
entity: cover.wohnzimmer
name: Jalousie Wohnzimmer
switches:
  end:
    entity: sensor.cover_living_room_mode
    icon: mdi:calendar-clock
    name: Auto / Stopp
    tap_action:
      action: perform-action
      perform_action: script.cover_living_room_toggle_auto
    states:
      - { value: auto, icon: mdi:calendar-clock, color: green }
      - { value: heat_protection, icon: mdi:weather-sunny, color: orange }
      - { value: nap, icon: mdi:sleep, color: blue }
      - { value: "off", icon: mdi:power, color: grey, label: Auto aus }
```

`handle_zones` teilt die Griff-Position in Drittel: `start` unter einem Drittel, `mid` bis zwei Drittel, `end` darüber. Das gilt in jedem Modus. Die Position ist die logische, bei `direction: rtl` liegt `start` also optisch rechts. Jede Zone kann eigene `tap_action`, `double_tap_action` und `hold_action` haben (ohne Eintrag gilt die Karten-Aktion oder der Modus-Standard) sowie `entity`, `icon` und `states` für das Griff-Icon. Eine Zonen-Aktion läuft auf der `entity` der Zone, wenn es eine gibt. `icon` und `states` der Zone brauchen `handle_content: icon`; die Icon-Farbe entfällt beim Warn-Icon.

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

## Nicht verfügbare Entitäten

Ist die Entität `unavailable` oder `unknown`, zeigt der Griff ein Warn-Icon. Der Grund steht im Tooltip und für
Screenreader. Die Karte ist gesperrt: Ein Tippen öffnet more-info, Gesten und Pfeiltasten tun nichts.

- `allow_unavailable_actions: true` (Modi `state`, `traverse`, `rotary` und `orbis`, Standard `false`) hält Tippen, Halten, Doppeltippen, Ziehen und
  Pfeiltasten aktiv. Der Modus `lock` bleibt bewusst gesperrt; andere Modi ignorieren die Option mit einer Warnung.
- Die Sperre gilt für `cycle`, `cycle_back` und `toggle` auf der Hauptentität. Eine selbst konfigurierte
  `perform-action` ist nicht gesperrt, auch wenn sie die Hauptentität anspricht.
- Bei aktiver Option sendet ein Tippen auf eine Toggle-Entität (`switch`, `light`, ...) in unbekanntem Zustand zuerst
  `off` (der erste Zustand des Zyklus). Ein `select` ohne Optionsliste sendet nichts.
- Der Griff bleibt im gesperrten Zustand fokussierbar (`aria-disabled="true"`), damit Enter / Leertaste more-info
  öffnen kann.
- Template-Entitäten: `availability` unabhängig von optionalen Hilfsentitäten halten. Fehlt eine Hilfsentität, ist die
  Karte gesperrt.

## Größe in der Sections-Ansicht

Die Karte belegt 6 Spalten waagerecht (3 senkrecht; eine senkrechte Karte mit breiterem Griff belegt mehr, zum Beispiel 4 bei `handle_size: 120`) und legt keine feste Zeilenzahl fest: Die Höhe folgt dem Inhalt
(`rows: "auto"`). Ältere Dashboards können die Höhe noch fest vorgeben und sollten das entfernen:

- `card_mod` mit fester Höhe, zum Beispiel `ha-card { height: 122px; }`: entfernen. Eine feste Höhe schneidet Inhalt
  ab, der wächst (Beschriftungen, Striche, ein größerer Griff).
- `grid_options: rows: <Zahl>` in der Kartenconfig: aus demselben Grund entfernen.
- `grid_options: columns: ...` (und die übrigen Schlüssel) überschreiben die Standardwerte der Karte weiterhin, je
  Schlüssel. Damit wird die Karte breiter, zum Beispiel `columns: 12` für die volle Breite.

## Stickshift-Aktionen

Mit [`stickshift:`](modes.md#stickshift) kann jeder Eintrag von `states` eine eigene `tap_action`, `double_tap_action`
und `hold_action` haben. Sie nutzen dieselbe Aktions-Syntax wie die Karte, und eine Aktion kann eine eigene `entity` nennen,
unabhängig von der Haupt-Entity (wie bei den Griff-Zonen oben):

```yaml
type: custom:slabton-card
entity: input_select.lade_modus
stickshift: true
states:
  - { value: "Stopp", icon: mdi:stop }
  - value: "Auto"
    icon: mdi:flash-auto
    tap_action: { action: toggle, entity: switch.ladegeraet }
  - value: "Boost"
    icon: mdi:flash
    hold_action: { action: more-info, entity: sensor.ladegeraet_leistung }
```

Die `tap_action` eines Punkts läuft nach dem Zustandswechsel, der auf ihm landet (Tipp auf den Punkt, Ziehen, Pfeiltaste).
Ein Tipp auf den aktiven Punkt führt nur dessen Aktion aus; Doppeltipp und Halten wirken nur auf dem aktiven Punkt und
ändern den Zustand nie. Ohne `stickshift:` werden diese Schlüssel eines Zustands ignoriert.

Ein Punkt kann außerdem den Zustand einer eigenen Entity anzeigen, wie eine Griff-Zone: dem Zustand eine `entity` und eine
`states`-Liste (`value`, `icon`, `color`, `text`) geben. Icon, Farbe und Text des passenden Eintrags ersetzen die des
Punkts, und der Griff zeigt sie, solange der Punkt aktiv ist. Die `entity` eines Zustands speist nur diese Anzeige: eine
Aktion wirkt auf die Haupt-Entity, sofern sie nicht eine eigene `entity` nennt. Die `hold_action` unten schaltet um, der Punkt
zeigt, welcher Wert gilt:

```yaml
states:
  - value: "Auto"
    icon: mdi:solar-power
    entity: select.lade_min
    states:
      - { value: "pv", icon: mdi:solar-power, color: green }
      - { value: "min", icon: mdi:solar-power-variant-outline, color: orange }
    hold_action: { action: perform-action, perform_action: script.toggle_lade_min }
```
