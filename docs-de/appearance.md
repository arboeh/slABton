# Darstellung

## Bar-Wert

![Bar-Wert aus einer anderen Entity](/assets/shots/bar-entity-light.png#only-light)
![Bar-Wert aus einer anderen Entity](/assets/shots/bar-entity-dark.png#only-dark)

Standardmäßig zeigt die Bar dieselbe Entity wie der Button. Der Block `bar:` trennt beides: die Bar zeigt
eine numerische Entity, der Griff bleibt bei `entity`.

```yaml
type: custom:slabton-card
entity: timer.sauna
bar:
  entity: sensor.sauna_temperatur
  min: 20
  max: 100
  unit: "°C"
  decimals: 0
value_text: { template: "{value}" }
```

`bar` kennt `entity`, `attribute`, `min`, `max`, `unit`, `decimals`, `preset`, `step`, `origin`, `segments`, `charging_entity`, `gradient`. Die flachen Optionen (`min`, `max`, `unit`,
`decimals`, `preset` auf oberster Ebene) bleiben Alias für `bar.*`; sind beide gesetzt, gewinnt `bar:` und
es gibt eine Warnung. Ohne `bar.entity` folgt die Bar wie bisher `entity`. `{value}` ist dann der Bar-Wert.

### Bar-Wert aus einem Attribut

`bar.attribute` lässt die Bar ein Attribut eines Entities statt seines Zustands anzeigen, zum Beispiel die Position
eines Covers oder die gemessene Temperatur eines Thermostats:

```yaml
type: custom:slabton-card
entity: climate.wohnzimmer
bar:
  attribute: current_temperature
  unit: "°C"
value_text: { template: "{value}" }
```

- Das Attribut gehört zu `bar.entity`; ohne `bar.entity` gehört es zu `entity`. Der Attributname besteht aus
  Buchstaben, Ziffern und `_` (höchstens 64 Zeichen), alles andere wird mit Warnung ignoriert.
- Mit Attribut ist die Bar nur lesend, außer bei Licht-`brightness` und Player-`volume_level` mit `mode: value`
  (siehe [Ein Attribut setzen](configuration.md#ein-attribut-setzen)). `drag` hat keine Wirkung, der Griff behält seine normalen Aktionen. Im
  Standardmodus `state` sitzt der Griff auf dem gemessenen Wert und lässt sich nicht ziehen. Tippen und Tasten
  funktionieren weiter.
- Skala, Zielmarke und Füllkante laufen über die ganze Bar: der Strich eines Wertes steht bei diesem Wert auf der Bar,
  und die Füllung endet dort. Die Griffmitte bleibt an jedem Ende um eine halbe Griffbreite eingerückt (siehe [Skala](#skala)).
- Einheit: zuerst `bar.unit`, sonst die `unit_of_measurement` des Entities. Climate und Cover haben keine,
  setze `bar.unit` (zum Beispiel `"°C"` oder `"%"`).
- Bereich: zuerst `bar.min` / `bar.max`, sonst die Attribute `min_temp` / `max_temp`, sonst `min` / `max` des
  Entities, sonst 0 bis 100. Climate bringt `min_temp` / `max_temp` mit, Cover nutzt 0 bis 100. Ein Sensor mit
  Zusatzattribut hat keinen eigenen Bereich, setze dort `bar.min` und `bar.max`.
- Die Skala-`labels` zeigen diesen Bereich. Die Labels folgen dem Entity-Bereich zur Laufzeit.
- Fehlendes Attribut, kein Zahlenwert oder ein nicht verfügbares Entity zeigen das Warn-Icon mit dem Grund
  ("Attribut fehlt oder ist keine Zahl") und eine leere Bar. Die Aktionen der Karte bleiben frei. Nur ein
  nicht verfügbares Haupt-`entity` sperrt sie.
- Ein Text zählt wie beim Entity-Zustand als Zahl, also sind `"1e5"` und `"0x10"` Zahlen.
- Für Climate und Cover den Standard-`mode` lassen. Mit `mode: value` folgen Griff und Sperre dem Zustand des
  Entities, und ein Climate hat keinen numerischen Zustand.

### Füllung ab einem Ursprung

Standardmäßig wächst die Füllung vom Anfang der Bar. `bar.origin` verschiebt den Startpunkt, die Füllung läuft dann vom Ursprung zum Wert: eine Balance von -100 bis 100 mit Füllung von der Mitte aus, Netzbezug gegen Einspeisung oder eine Temperatur um 0 °C. Die Schnellstart-Kachel "Balance" nutzt es.

```yaml
type: custom:slabton-card
entity: input_number.lautsprecher_balance
mode: value
bar:
  origin: center
```

| Wert | Ursprung |
| --- | --- |
| `min` (Standard) | Der Anfang der Bar, wie ohne die Option |
| `center` | Die Mitte des Bereichs |
| eine Zahl | Dieser Wert in der Einheit der Bar, etwa `0` oder `21` |

- Der Bereich ist der der Bar: `bar.min` und `bar.max`, sonst `min` und `max` der Entity (mit `bar.attribute` auch `min_temp` und `max_temp`), sonst das Preset oder 0 bis 100. Eine Zahl außerhalb des Bereichs liegt am näheren Ende der Bar. Ein Ursprung gleich `min` sieht aus wie kein Ursprung.
- `center` ist die Mitte des Bereichs, nicht der Wert 0. Ein Bereich von -50 bis 100 hat seine Mitte bei 25: nimm dort `origin: 0`, damit 0 neutral bleibt.
- Die Füllung läuft vom Ursprung zum Wert, rechts oder links vom Ursprung (gespiegelt mit `direction: rtl`, vertikal nach oben oder unten). Der Griff bleibt auf dem Wert. Am Ursprung ist die Füllung leer. Ziehen, Pfeiltasten, Tippen und die Skala funktionieren wie ohne die Option.
- Ohne lesbaren Wert (`unavailable`, keine Zahl) ist die Bar leer, nicht bis zum Ursprung gefüllt.
- Mit `bar.segments` leuchten die Segmente zwischen Ursprung und Wert. Bei ungerader Anzahl und `center` ist das mittlere Segment nicht symmetrisch: es leuchtet für Werte unter der Mitte, nicht darüber.
- Text in der Bar (`value_text.template`) nimmt die Farbe der Füllung nur an, wenn die Mitte der Bar zwischen Ursprung und Wert liegt. Mit `bar_state_color` hat die ganze Bar eine Farbe, der Ursprung ist dort nicht zu sehen.
- Nur der Modus `value` und eine eigene `bar.entity` haben einen Ursprung. In den anderen Modi und mit `stickshift` wird die Option mit einer Konsolenwarnung ignoriert, ebenso ein unbrauchbarer Wert (es gilt der Standard `min`). `min` und `center` werden in jeder Schreibweise angenommen.
- Nur YAML: der visuelle Editor hat dafür kein Feld.

## Segmentierte Bar

`bar.segments` teilt die Bar quer in gleich große Segmente, wie die Lamellen einer Jalousie oder die Blöcke einer Pegelanzeige. Die Schnellstart-Kachel "Jalousie" nutzt es.

```yaml
type: custom:slabton-card
entity: cover.wohnzimmer
orientation: vertical
thickness: 64
bar:
  segments:
    count: 10
    gap: 3
    on_color: "#2196f3"
    off_color: "#757575"
```

Die Kachel "Jalousie" schreibt die beiden Farben als CSS-Variablen mit dem Blau und Grau von oben als Rückfall: `on_color: "var(--slabton-shutter-open-color, #2196f3)"` und `off_color: "var(--slabton-shutter-closed-color, #757575)"`. Setze `--slabton-shutter-open-color` und `--slabton-shutter-closed-color` im Theme, an einem Elternelement der Karte (Ansicht oder Dashboard) oder mit card-mod auf `:host`, und die Karte ändert sich, ohne dass ihr YAML angefasst wird. Eine Variable, die in der Karte auf `ha-card` gesetzt wird, erreicht die Segmente nicht.

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `count` | 10 | Anzahl der Segmente, eine ganze Zahl von 2 bis 50 |
| `gap` | 3 | Abstand zwischen den Segmenten in px, 0 bis 20 |
| `on_color` | Füllfarbe | CSS-Farbe der aktiven Segmente (mit `bar_state_color` die Zustandsfarbe) |
| `off_color` | Bahnfarbe | CSS-Farbe der inaktiven Segmente |

- Kurzform: `segments: 10` setzt die Anzahl, `segments: true` nimmt alle Standardwerte. `segments: false` oder fehlende Option heißt aus, die Bar sieht aus wie bisher.
- Ganze Segmente: die Zahl der aktiven Segmente ist die Position mal `count`, gerundet auf das nächste ganze Segment (55 % von 10 ergibt 6, 4 % ergibt 0). Die Segmente wachsen vom Anfang der Bar: links, mit `direction: rtl` rechts; senkrecht von unten, mit `rtl` von oben. Ein Cover mit 60 % Öffnung zeigt daher unten 6 blaue und darüber 4 graue Segmente.
- Waagerechte Jalousie: Ein Cover mit `segments` und `orientation: horizontal` läuft umgekehrt, solange `direction` nicht gesetzt ist. Die grauen (geschlossenen) Segmente beginnen dann links und wachsen nach rechts, wie das Grau der senkrechten Jalousie von oben nach unten wächst; 100 % offen liegt links. Mit `direction: ltr` bleibt die normale Richtung. Das gilt nur, wenn die Bar die Cover-Position selbst zeigt: mit `bar.entity` (auch wenn es das Cover selbst nennt), `bar.attribute` oder `mode: state` behält die Bar ihre normale Richtung.
- Die Segmente ersetzen nur das Aussehen von Bahn und Füllung. Wert, Griff, Ziehen und Tippen, Skala, Texte, Aktionen und `bar.attribute` arbeiten wie bisher. Die Segmente springen zum nächsten ganzen Segment, eine Gleit-Animation gibt es nicht.
- Animationen mit Segmenten: `shimmer` wirkt nicht (er läuft auf der Füllung, die die Segmente ersetzen). `slide` bewegt nur den Griff, die Segmente springen. `fade`, `pulse` und der Ablauf-Puls eines Timers (`timer.pulse`) wirken wie ohne Segmente. Mit Segmenten besser `fade` oder `pulse` (oder `none`) nehmen.
- Variablen an der Karte (`styles:` kann sie überschreiben): `--slabton-seg-n` (Anzahl), `--slabton-seg-gap`, `--slabton-seg-on-color`, `--slabton-seg-off-color`.
- Nicht mit `stickshift` kombinierbar, das keine Bar hat: die Option wird mit Warnung ignoriert. Ungültige Werte werden mit einer Konsolenwarnung ignoriert und der Standard gilt; unbekannte Schlüssel werden gemeldet.
- Nur YAML: der visuelle Editor hat keine Segment-Felder.

## Ladefluss

Ein helles Band läuft über die Füllung, solange ein Akku lädt oder entlädt. Die Karte liest nur eine zweite Entity mit dem Ladezustand; sie setzt nichts. Die Schnellstart-Kachel „Batterie“ fragt danach.

```yaml
type: custom:slabton-card
entity: sensor.akku_soc
mode: value
preset: soc
bar:
  charging_entity: binary_sensor.akku_laedt
```

| Zustand von `charging_entity` | Fluss |
| --- | --- |
| `on`, `charging` | Laden: das Band läuft in die Richtung, in der die Füllung wächst |
| `discharging` | Entladen: das Band läuft zurück |
| alles andere (`off`, `idle`, `unavailable`, `unknown`, ...) | Ruhe: kein Band |

- Option `bar.charging_entity`: Entity-ID `domain.object_id`. Eine ungültige ID wird mit Konsolenwarnung ignoriert.
- Nur mit `mode: value` oder eigener `bar.entity`. In anderen Modi und mit `stickshift` wird sie mit Konsolenwarnung ignoriert.
- Das Band läuft nur über den gefüllten Teil: Eine leere Bar oder ein unlesbarer Wert zeigt kein Band. Mit `bar.origin` läuft es zwischen Ursprung und Wert, mit `bar.segments` über die leuchtenden Segmente. Die Kante kann um höchstens einen halben Abstand abweichen.
- Die Richtung folgt der Füllung: links nach rechts, mit `direction: rtl` gespiegelt; senkrecht von unten nach oben.
- Ein Durchlauf dauert 1,8 s. Das Band ist weiß mit 40 % über der Füllung; `--slabton-flow-color` in `styles:` ändert es.
- Unabhängig von `animation`: `animation: none` stoppt den Fluss nicht, die Option allein schaltet ihn ein. Bei `prefers-reduced-motion` ist das Band aus.
- Das Band läuft nur, solange die Entity lädt oder entlädt; ein ruhender Akku hat keine Animation.
- Die Schnellstart-Kachel bietet dafür nur `sensor` und `binary_sensor` an; in YAML und im Editor-Feld geht jede Entity, solange ihr Zustand einer der genannten ist (zum Beispiel ein `input_select` mit der Option `charging`).
- Nur YAML. Demo: „Batterie, Ladefluss“.

## Platzhalter

`value_text.template` und `timer.info` nehmen Text mit Platzhaltern in einfachen geschweiften Klammern. Das ist **keine**
Template-Sprache: kein Jinja, keine Ausdrücke, kein HTML. Der Text erscheint immer als reiner Text. Ein Name,
den der Modus nicht anbietet, bleibt stehen und erzeugt eine Warnung; ein angebotener Name ohne Wert zeigt `–`.

| Platzhalter | Modi | Bedeutung |
| --- | --- | --- |
| `{name}` | alle | `name`, sonst der Anzeigename der Entity |
| `{state}` | alle | Zustand der Entity; bei Timern ein übersetzter Status (Bereit, Läuft, Pausiert, Abgelaufen) |
| `{value}` | alle | Angezeigter Wert (Zählerstand, Bar-Wert, Restzeit, Uhrzeit) |
| `{remaining}` | timer | `4:59`, `1:05:00`, ab einem Tag `3 d` |
| `{remaining_text}` | timer | Größte Einheit, übersetzt: `3 Tage`, `2 Stunden`, `5 Minuten` |
| `{days}`, `{hours}`, `{minutes}`, `{seconds}` | timer | Bestandteile der Restzeit (keine Summen) |
| `{elapsed}` | timer | HA-Timer: verstrichene Zeit |
| `{target}` | timer | Endzeit, lokalisiertes Datum (und Uhrzeit) |
| `{time}` | clock | Uhrzeit |

Texte sind auf 200 Zeichen begrenzt.

## Einheit neben dem Wert

Ein Wert mit Einheit (`%`, `°C`) zeigt die Einheit kleiner und etwas schwächer als die Zahl. Das gilt überall, wo so ein Wert steht: beim Griff-Text, bei `value_text.template` mit `{value}` und bei Zählern. Uhr, Timer und Schloss haben keine Einheit. Eine Einheit, die im Vorlagentext von `value_text.template` als reiner Text steht, bleibt wie geschrieben.

```yaml
type: custom:slabton-card
entity: sensor.wohnzimmer_temperatur
mode: value
bar:
  unit: "°C"
value_text: { template: "{value}" }
```

Standardmäßig ist die Einheit 2/3 der Textgröße mit einer Deckkraft von 0,7. Beides setzt du in `styles:`:

```yaml
styles:
  unit-size: 0.5
  unit-opacity: 1
```

- `unit-size` (`--slabton-unit-size`, Standard `0.667`) ist ein Faktor der Textgröße; die Einheit schrumpft daher mit einem Griff-Text, der sich einpasst.
- `unit-opacity` (`--slabton-unit-opacity`, Standard `0.7`).
- Die Einheit bleibt auf der Grundlinie des Wertes. Bedienhilfen lesen die Einheit wie bisher.

## Kartenrahmen

`card_frame: false` zeichnet die Karte ohne Rand, Schatten und Hintergrund, der Inhalt liegt dann direkt auf dem Dashboard.

```yaml
type: custom:slabton-card
entity: input_select.heizung_modus
card_frame: false
```

- Standard `true`: die Karte sieht aus wie bisher, mit Rand, Schatten und Hintergrund des Themes.
- Nur der Rahmen entfällt; das Padding bleibt. Ohne Rahmen ist die Karte 2 px niedriger, die Grid-Berechnung berücksichtigt das.
- Ein Theme, das Rand oder Schatten stärker setzt als die Karte, kann Spuren hinterlassen. Das Ergebnis im eigenen Theme prüfen.
- Nur YAML: der visuelle Editor hat dafür keinen Schalter.

## Textdarstellung

![Eigene Schriftgrößen und Farben](/assets/shots/text-appearance-light.png#only-light)
![Eigene Schriftgrößen und Farben](/assets/shots/text-appearance-dark.png#only-dark)

Der Block `text:` setzt Schriftgröße, Farbe und Stärke seiner Bereiche (`header`, `value`, `info`, `scale`, `start`, `end`). Ohne ihn ändert sich nichts.

```yaml
type: custom:slabton-card
entity: timer.sauna
name: Sauna
value_text: { template: "noch {remaining_text}" }
timer:
  info: "Ende {target}"
text:
  header: { font_size: 16, color: "#ff9800", icon_color: "#2196f3" }
  value:  { font_size: 12, color: var(--secondary-text-color) }
  info:   { font_size: 11, color: grey }
```

| Bereich | Option | Standard | Wirkt auf |
| --- | --- | --- | --- |
| `header` | `font_size` | 14 px | Header-Text (Titel) |
| `header` | `color` | Textfarbe | Nur der Header-Text; das Icon bleibt unverändert |
| `header` | `font_weight` | 500 | Nur der Header-Text (Titel) |
| `header` | `icon_color` | Textfarbe | Nur das Header-Icon |
| `value` | `font_size` | 13 px in der Bar, 14 px Griff-Text | Wert-Text: `value_text.template` (in der Bar), Griff-Text (`handle_content: text`, `position`), Griff-Text neben der Bar (`--slabton-handle-label-size`) |
| `value` | `color` | Textfarbe | Dieselben Texte; der Griff-Text färbt außerdem den gesamten Griffinhalt, auch das Griff-Icon |
| `info` | `font_size` | 13 px | `timer.info` (Zusatztext des Timers) |
| `info` | `color` | Textfarbe | `timer.info` |
| `scale` | `font_size` | 10 px | Beschriftung an den Skala-Strichen (`scale.labels`) |
| `scale` | `color` | Textfarbe | Beschriftung an den Skala-Strichen (`scale.labels`) |
| `value` | `font_weight` | 600 | Nur der Wert-Text neben der Bar (außen); CSS `--slabton-handle-label-weight` |
| `value` | `opacity` | 1 | Nur der Wert-Text neben der Bar (außen); CSS `--slabton-handle-label-opacity` |
| `start`, `end` | `font_size` | wie `value` | Wert-Text einer Seite von [`double:`](#doppelte-bar); CSS `--slabton-double-start-size`, `--slabton-double-end-size` |
| `start`, `end` | `color` | `text_color` der `thresholds`, sonst Textfarbe | Wert-Text dieser Seite; CSS `--slabton-double-start-color`, `--slabton-double-end-color`. Schlägt `value.color` |
| `start`, `end` | `font_weight` | 600 | Wert-Text dieser Seite; CSS `--slabton-double-start-weight`, `--slabton-double-end-weight` |
| `start`, `end` | `opacity` | 1 | Wert-Text dieser Seite; CSS `--slabton-double-start-opacity`, `--slabton-double-end-opacity` |
| `label_start`, `label_end` | `font_size`, `color`, `font_weight`, `opacity` | wie der Wert-Text neben der Bar | Beschriftung dieser Seite (siehe [Beschriftung neben der Bar](#beschriftung-neben-der-bar)); CSS `--slabton-double-label-start-*`, `--slabton-double-label-end-*` |

- `font_size`: Zahl von 8 bis 48 (px) oder Dezimaltext wie `"12"`. Andere Werte werden mit Konsolenwarnung ignoriert.
- `color`: jede CSS-Farbe, die `styles:` akzeptiert. Unsichere Werte werden mit Konsolenwarnung ignoriert.
- `font_weight` gibt es in `header`, `value`, `start` und `end`: eine Zahl von 1 bis 1000 (`700`), ein Schlüsselwort (`normal`, `bold`, `lighter`, `bolder`) oder eine CSS-Variable wie `var(--font-weight-l)`. Andere Werte werden mit Konsolenwarnung ignoriert.
- `opacity` gibt es in `value`, `start` und `end`: eine Zahl von 0 bis 1 oder eine CSS-Variable wie `var(--opacity-xs)`. Andere Werte werden mit Konsolenwarnung ignoriert.
- `value.font_weight` und `value.opacity` wirken nur auf den Wert-Text neben der Bar, nicht auf den Text in der Bar oder im Griff.
- `start`, `end`, `label_start` und `label_end` zählen nur bei einer Karte mit `double:`, sonst werden sie ignoriert. Dieselben Werte setzt `styles:` (`--slabton-double-end-size: 22px`), `text:` gewinnt.
- `icon_color` gibt es nur im Bereich `header`. Andere unbekannte Schlüssel werden mit Warnung ignoriert.
- Die 1.4.x-Bereiche `bar`, `button` und `handle_label` funktionieren weiter: sie speisen `value`. Sind mehrere gesetzt, gilt die Reihenfolge `value`, `handle_label`, `button`, `bar`; je Option bleibt nur ein Wert, ein niedrigerer Bereich kann also seinen Wert verlieren (ein Konsolenhinweis nennt ihn).
- Rangfolge: `text:` schlägt `styles:`, `styles:` schlägt den Standardwert. Ungültige Werte stoppen die Karte nicht; die übrigen Werte gelten weiter.
- `value.font_size` setzt auch den Griff-Text, aber nicht das Griff-Icon: es folgt `handle_size`. `value.color` färbt auch das Icon.
- Große Schrift wird abgeschnitten: Bar-Text, Timer-Info und Griff-Text haben `overflow: hidden`. Das Ergebnis im Dashboard prüfen.

## Wert-Text

Der Wert-Text ist ein Modell für eine einzelne Bar und für jede Seite von `double:`. Er legt fest, wo der Text steht, wie er platziert wird und was er zeigt. Der Block heißt `value_text:`:

```yaml
type: custom:slabton-card
entity: sensor.room_temperature
mode: value
value_text:
  template: "{value}"
  position: outside
  side: end
  gap: 6
```

| Option | Werte | Standard | Beschreibung |
| --- | --- | --- | --- |
| `template` | Text mit Platzhaltern | Wert | Text des Wertes; 1.4.x-`bar_text` ist ein Alias |
| `position` | `inside`, `outside`, `outside-fixed` | `inside` | Im Griff, neben der Bar mit dem Griff mitwandernd, oder neben der Bar an fester Stelle |
| `align` | `start`, `center`, `end` | `center` (Bar-Text), `end` (fester Text neben der Bar) | Platz entlang der Bar, Bildschirmseiten |
| `valign` | `start`, `center`, `end` | `center` | Platz quer zur Bar, Bildschirmseiten (horizontale Bar) |
| `side` | `auto`, `start`, `end` | `auto` | Seite der Bar für einen Text außen (einzelne Bar) |
| `gap` | 0 bis 40 px | 3 | Luft zwischen Bar und einem Text außen |
| `tap_action`, `double_tap_action`, `hold_action` | Aktion | keine | Aktionen des Textes außen |

- Einzelne Bar: der Block ist `value_text:`. Die 1.4.x-Schlüssel werden weiter gelesen, mit Konsolenhinweis: `bar_text` → `template`; `bar_text_align` und `bar_text_halign` → `align`; `bar_text_valign` → `valign`; `handle_text_position` → `position`; `handle_text_align` → `align`; `handle_text_side` → `side`; `handle_text_gap` → `gap`; `handle_text_tap_action`, `handle_text_double_tap_action` und `handle_text_hold_action` → `tap_action`, `double_tap_action` und `hold_action`. Ist ein Schlüssel in beiden Formen gesetzt, gewinnt der `value_text`-Schlüssel.
- `double:`: der Block `double.value_text:` setzt `position`, `side`, `gap`, `baseline`, `align` und `valign` für beide Seiten. Jede Seite hat `double.start.value_text:` und `double.end.value_text:` mit `align`, `gap` und `template`. Siehe [Text der Seiten](#text-der-seiten).
- Der Block `text:` gestaltet den Wert-Text: `text.value` (einzelne Bar), `text.start` und `text.end` (`double:`).
- `value_text.align` steht bei der Position `outside-fixed` für den Platz des Textes neben der Bar, in der Bar für den Platz des Bar-Textes.
- Nur YAML: der visuelle Editor hat keine Felder für den Wert-Text.

## Textplatzierung

Der Wert-Text kann an einem eigenen Platz stehen (`value_text:`, siehe [Wert-Text](#wert-text)).

```yaml
type: custom:slabton-card
entity: input_number.speaker_balance
mode: value
handle_content: text
value_text:
  template: "{value}"
  position: outside-fixed
  align: start
```

**Bar-Text** (`value_text.align`, `value_text.valign`; Werte `start`, `center`, `end`; Standard `center` für beide):

- `value_text.align` ist die Bildschirmseite: `start` links, `end` rechts. `value_text.valign` ist ebenfalls die Bildschirmseite: `start` oben, `end` unten. Beides wirkt in horizontalen und vertikalen Bars und wird durch `direction: rtl` nie gespiegelt.
- `bar_text_align` und `bar_text_halign` (1.4.x) sind Aliase von `value_text.align`, `bar_text_valign` von `value_text.valign`. Sind beide Formen gesetzt, gewinnt der `value_text`-Schlüssel. Nicht im visuellen Editor.
- Der Text steht am Ende seines Platzes, der Griff kann ihn daher verdecken, wenn der Wert nahe an diesem Ende liegt. Die Textfarbe folgt dem Platz: Text am unteren Ende wechselt früher zur Füllung, am oberen später. Eine explizite `text.bar.color` gewinnt weiter.
- Die Timer-Info (`.info`) teilt sich den Rand der Bar mit dem Bar-Text: sie hat Vorrang, der Bar-Text weicht nicht aus (wie bisher).
- **Mittiger Text weicht dem Griff aus:** Mit `center` (Standard) steht der Text nicht unter dem Griff. Er rückt auf den längeren freien Teil der Bar, die Seite, die vom Griff abgewandt ist, Die Seite wechselt in der Mitte: Liegt der Griff in einer Hälfte, steht der Text in der anderen; genau in der Mitte rechts bzw. unten. Ist der Text länger als der freie Teil, wird er mit Auslassungszeichen gekürzt. Senkrechte Bars genauso, oben und unten. Eine Karte ohne sichtbaren Griff (`handle_shape: none` mit `handle_content: none`) verschiebt den Text nicht.

**Griff-Text** (`value_text.position`, `value_text.align` bei `outside-fixed`, `value_text.side`):

| Wert von `value_text.position` | Wo der Griff-Text steht |
| --- | --- |
| `inside` (Standard) | Im Griff, wie bisher |
| `outside` | Neben der Bar, oben (horizontal) bzw. rechts (vertikal), folgt dem Griff. Vertikal: Platz für etwa 6 Zeichen, ein längerer Text wird mit Auslassungszeichen gekürzt |
| `outside-fixed` | Neben der Bar, auf derselben Seite, an fester Stelle entlang der Bar; er wandert nicht mit dem Griff. Platz über `value_text.align` (`start`, `center`, `end`, Standard `end`; Bildschirmseiten wie `bar_text_align`) |

- `outside` und `outside-fixed` brauchen `handle_content: text` oder `position` und keine analoge Uhr (das Zifferblatt ersetzt den Text). Sonst wird die Option mit Konsolenwarnung ignoriert, und der Text bleibt im Griff.
- Die Seite wechselt auf die andere, wenn Skalen-Striche, Skalen-Beschriftungen oder die Ziel-Markierung die erste Seite belegen. Sind beide Seiten belegt, überlappen die Beschriftungen; das ist noch nicht gelöst.
- `value_text.side` (`auto`, `start`, `end`; Standard `auto`) wählt die Seite selbst: `start` ist oben (horizontal) bzw. links (vertikal), `end` unten bzw. rechts. Die Wahl gilt vor dem automatischen Wechsel, auch wenn Skalen-Striche, Beschriftungen oder die Ziel-Markierung auf dieser Seite stehen. `auto` behält das Verhalten oben. Nur mit `outside` und `outside-fixed`; mit `inside` wird sie mit Konsolenwarnung ignoriert. Nicht für `double` (dort gilt `double.value_text.side`).
- `value_text.gap` (px, 0 bis 40, Standard 3; 1.4.x `handle_text_gap`): Luft zwischen Bar und einem Griff-Text außen (`outside` und `outside-fixed`). Auch `styles: --slabton-handle-text-gap: 8px` (`styles:` gewinnt). Die Kartenhöhe folgt dem Wert. Nicht für `double:`, dort gilt `double.value_text.gap` (ein `value_text.gap` auf einer einzelnen Bar wird dort mit Konsolenwarnung ignoriert).
- Das Griff-Icon ist leer, wenn der Text außen steht; der Griff ist dann nur die Bedienfläche.
- Waagerechte Bar: Bei 0 % und 100 % bleibt der Text innerhalb der Bar-Enden (nach innen geschoben, nicht abgeschnitten), auch bei großer Schrift.
- Schrift und Farbe: `text.value` (siehe Tabelle oben), sonst Bar-Textgröße und Kartentextfarbe.
- Ungültige Werte der Optionen sind ein Konfigurationsfehler, wie bei anderen Auswahloptionen.
- Nur YAML: der visuelle Editor hat keine Felder für den Wert-Text.

### Aktionen auf dem Griff-Text

Der Wert-Text außerhalb der Bar kann eigene Aktionen ausführen (`value_text.position: outside` oder `outside-fixed`). Die Schlüssel nehmen dieselbe Aktions-Syntax wie `tap_action`:

```yaml
type: custom:slabton-card
entity: sensor.akku_soc
preset: soc
handle_content: text
value_text:
  position: outside
  tap_action:
    action: more-info
  hold_action:
    action: navigate
    navigation_path: /lovelace/klima
```

- Schlüssel: `value_text.tap_action`, `value_text.double_tap_action`, `value_text.hold_action` (1.4.x: `handle_text_tap_action` und Co., weiter gelesen). Nicht gesetzt heißt keine Aktion; anders als bei `tap_action` gibt es keinen Standard je Modus. Die Aktion `none` gilt als nicht gesetzt.
- Nur mit `value_text.position: outside` oder `outside-fixed`. Bei `inside` (auch wenn die Position auf `inside` zurückfällt) werden die Schlüssel mit Konsolenwarnung ignoriert, und es entsteht keine Tippfläche.
- Tippfläche: ein unsichtbares Element an Platz, Seite und Ausrichtung des Textes, mindestens 44 x 44 px, ohne Layoutverschiebung. Es existiert nur, wenn mindestens eine der Aktionen gesetzt ist. Leerer Text blendet sie aus, es gibt also kein Ziel ohne sichtbaren Text.
- Vorrang: Griff und Bar gewinnen dort, wo sie überlappen. Mit `handle_shape: none` führt ein Tipp auf den Text nur die Text-Aktion aus, nicht die Bar-Aktion.
- Mit gesetzter Doppeltipp-Aktion wartet ein Tipp 300 ms, wie beim Griff.
- Tastatur und Bedienhilfen: Die Fläche ist eine Schaltfläche mit dem Text als Name, erreichbar mit Tab. Enter und Leertaste führen die Tipp-Aktion aus; der sichtbare Text ist für Bedienhilfen verborgen. Der Fokusrahmen entspricht dem des Griffs.
- Scrollen über der Fläche bleibt frei.
- Nur YAML: Der visuelle Editor hat kein Feld für diese Schlüssel und behält sie.
- `more-info` und `toggle` ohne eigene `entity` wirken auf die `entity` der Karte. Eine Karte ohne `entity` (Uhr) braucht `entity` in der Aktion.

## Skala

![Skala mit Beschriftung](/assets/shots/value-scale-light.png#only-light)
![Skala mit Beschriftung](/assets/shots/value-scale-dark.png#only-dark)

Striche und Beschriftung, unter dem Griff gezeichnet. Striche und Beschriftung können jeweils innen oder außerhalb der Bar stehen, unabhängig voneinander. Ohne `scale:` wird nichts gezeichnet.

```yaml
type: custom:slabton-card
entity: sensor.akku_soc
preset: soc
scale:
  ticks: 5
  position: top
  size: 10
  color: "#888"
```

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `ticks` | 10 (Uhr: 24) | Segmente, 1 bis 100. Die Skala zeichnet ein Strich mehr als Segmente, je einen am Anfang und am Ende |
| `position` | `bottom` (vertikal: `right`) | Rand quer zur Bar: `top` / `bottom` (horizontal) oder `left` / `right` (vertikal). `start`, `center`, `end` gehen auch: `start` ist oben bzw. links, `end` unten bzw. rechts |
| `size` | 8 px | Strichlänge in px, 2 bis zur Bar-Dicke `thickness` |
| `color` | Textfarbe mit 45 % | Jede CSS-Farbe, die `styles:` akzeptiert |
| `ticks_placement` | `inside` | `inside`: Striche in der Bar. `outside`: Striche zwischen Bar und Beschriftung, auf der Seite, auf die `position` zeigt; Länge `size`. `none`: keine Striche, nur die Beschriftung, auf der Spur, die die Striche gehabt hätten. `none` braucht `labels`, sonst wird es mit Warnung ignoriert |
| `labels` | `off` | Beschriftung an den Strichen, ein Modus: `off` (auch `false` oder leer), `ends` (auch `true`): Minimum und Maximum, `zero`: nur der Wert 0, `ends_zero`: Minimum, Maximum und 0, `all`: jeder Strich, ausgedünnt auf den Platz der Bar. Uhr: Stunden 0, 6, 12, 18, 24. Wert und Zähler: nur bei festem Bereich (`min` und `max`, bzw. `counter`) oder bei eigenem `bar.entity` der Domain `input_number` / `number` (dessen Attribute `min` / `max`). Zustand: Namen der konfigurierten `states` (mindestens zwei). Innen in der Bar: mindestens 28 px Bar-Dicke, sonst keine Beschriftung, mit Warnung. Siehe [Beschriftungsmodi](#beschriftungsmodi) |
| `labels_placement` | `inside` | `inside`: Beschriftung in der Bar neben den Strichen. `outside`: Beschriftung neben der Bar, auf der Seite, auf die `position` zeigt (oben bzw. links bei `start` und `center`, unten bzw. rechts bei `end`); ohne Mindestdicke. Braucht `labels`, sonst wird es mit Warnung ignoriert |

- `scale: true` übernimmt alle Standardwerte. `scale: false` oder fehlender Block: aus.
- Alle Modi: die Striche laufen über die ganze Bar, von ihrem Anfang bis zu ihrem Ende. Der Strich für Wert i/ticks steht bei diesem Wert auf der Bar, und die Füllung endet dort ebenso. Die Griffmitte läuft an jedem Ende um eine halbe Griffbreite eingerückt, daher steht der Griff nahe den Enden bis zu einer halben Griffbreite neben seinem Strich; bei Zustand und Schloss ruht der Griff auf der Position seines Zustands auf der Griffspur. `direction: rtl` spiegelt sie.
- Uhr: ein Strich je Stunde (24). Mit `clock.hour_format: "12"` gibt es 12 Striche, je zwei Stunden. `auto` ergibt 24 Striche, auch bei 12-Stunden-Sprache. Ein ausdrückliches `ticks` gewinnt.
- Ungültige Werte werden mit Konsolenwarnung ignoriert, es gilt der Standard. Unbekannte Schlüssel werden gewarnt und ignoriert.
- Der Schlüssel `enabled` existiert nur als Schalter im Editor. In YAML wird er gewarnt und ignoriert.
- Noch nicht enthalten: Stunden- und Minutenzeiger auf der Skala. Folgen in späteren Versionen. Die Zeiger der Analoguhr liegen im Griff (`clock.display: analog`).
- Mit eigenem `bar.entity` folgen die Labels diesem Entity, nicht dem Haupt-Entity: Ein `input_number` / `number` ohne `min` und `max` in der Konfiguration zeigt seinen Attributbereich und aktualisiert sich bei Änderungen der Attribute; solange das Entity nicht verfügbar ist, behalten die Labels ihren letzten Text. Jedes andere Bar-Entity nutzt die konfigurierten `min` und `max` (oder 0 und 100).
- Reihenfolge von der Bar nach außen: Bar, Striche, Beschriftung. Sind Striche außen und die Beschriftung innen, steht die Beschriftung in der Bar auf der Seite der Striche, ohne Striche in der Bar.
- `position: center` setzt außen liegende Striche und Beschriftung auf die Startseite (oben bzw. links), da die Mitte der Bar keine Außenseite hat.
- Der Abstand zwischen Bar und außen liegender Beschriftung folgt dem Griff-Überstand, plus 3 px. Waagerechte Karten reservieren dafür Höhe (Schriftgröße der Beschriftung plus 3 px, bei außen liegenden Strichen zusätzlich `size`). Senkrechte Karten reservieren keine Breite: die Dashboard-Spalte bestimmt sie. Mit Strichen und Beschriftung außen braucht eine senkrechte Bar mit der Standard-Dicke `thickness` etwa 105 bis 110 px plus die Breite der längsten Beschriftung (Schätzung). Die Standardbreite von 3 Spalten in einer Sections-Ansicht (Desktop) zeigte in einer Prüfung keine Abschneidung; schmalere Sections (2 Spalten, Handy-Breite) und lange `states`-Namen wurden nicht gemessen. Wird die Karte dort abgeschnitten, ihr im Layout mehr Spalten geben (`grid_options.columns`) oder eine dünnere Bar nehmen.
- Ein Griff, der über die Bar hinausragt (`handle_size` größer als `thickness`), hält 4 px Luft zum Kartenrand, zusätzlich zum Karten-Padding und auf den Achsen, in denen er übersteht; die Kartenhöhe zählt das mit (solche Karten sind 8 px höher). Eine senkrechte Karte, deren Griff samt Padding breiter ist als 3 Spalten, verlangt von der Sections-Ansicht mehr Spalten (`columns` und `min_columns`; `handle_size: 120` bekommt 4). Die Spaltenbreite ist von einer Desktop-Section geschätzt (34 px plus 8 px Abstand); schmale Sections wie auf dem Handy wurden nicht gemessen, und `border_width` zählt nicht mit. Ragt der Griff trotzdem aus der Karte, `grid_options.columns` selbst setzen: Ihre `grid_options` gewinnen.
- Alle Modi: Beschriftungen sind auf ihren Strich zentriert, die erste und die letzte auch. Die äußeren Beschriftungen können über die Enden der Bar in den Kartenabstand ragen. Die Karte schneidet sie 18 px hinter den Bar-Enden (plus Griff-Überstand) ab; eine Beschriftung, die weiter reicht, wird abgeschnitten. Die Beschriftungsgröße zählt in die Kartenhöhe aus `text.scale.font_size`, sonst aus einer `styles:`-Überschreibung (`--slabton-scale-label-size`), sonst 10 px; die Strichlänge aus einer `styles:`-Überschreibung (`--slabton-scale-size`), sonst `size`, sonst 8 px. Nur Werte in `px` ("14px") und `0` zählen, da CSS eine bloße Zahl ungleich 0 nicht als Größe akzeptiert: "14", `em`, `rem`, `%`, `var()` und `calc()` zählen nicht, für die Höhe gilt dann der Standard. `text.scale.font_size` gewinnt bei der Beschriftungsgröße gegen `styles:`. Die Beschriftung selbst erscheint weiter in der eingestellten Größe.
- Platz für Endbeschriftungen: Mit `scale.labels` hält die Bar an jeder Seite die halbe geschätzte Breite der breiteren Endbeschriftung frei (waagerecht) bzw. die halbe Schriftgröße (senkrecht). Eine Bar ohne `length` wird um diesen Platz kürzer; eine feste `length` bleibt, und die Karte wird größer.
- Bekannte Grenzen von `scale.labels`: Zustandsnamen brauchen `states` in der Konfiguration (Optionen des Entities werden nicht genutzt). Innen in der Bar können lange Namen oder ein großes `scale.size` auf dünnen Bars überlappen; außen liegende Beschriftung vermeidet das.
- Visueller Editor: keine Skalen-Felder außer dem Schalter. Eine Hinweiszeile unter dem Formular nennt ein `scale.size` über der Bar-Dicke oder unter 2. Ein `scale.size` über der Bar wird auf die neue Dicke gesetzt, wenn `thickness` verkleinert wird.
- Visueller Editor: Abschnitt „Skala“ mit Schalter „Skala anzeigen“. Ausschalten entfernt alle Skala-Optionen; Einschalten startet mit den Standardwerten.

### Beschriftungsmodi

- `ends` (oder `true`): Beschriftung am ersten und am letzten Strich. `zero`: nur ein Label `0` beim Wert 0. `ends_zero`: beides. `all`: ein Label an jedem Strich.
- Das Null-Label steht am Ort des Werts 0 und zeigt nur `0`; es trägt die Klasse `zero`. Es braucht einen Bereich von unter bis über 0 (`min < 0 < max`): sonst warnen `zero` und `ends_zero` und lassen es weg (`ends_zero` zeigt dann nur die Enden). Bei einem `bar.entity` kommt der Bereich aus dessen Attributen: das Null-Label erscheint, sobald der Bereich 0 umfasst.
- Strich bei 0: Liegt 0 nicht auf einem Strich (zum Beispiel -20 bis 40 mit 8 Segmenten), zeichnet die Karte einen zusätzlichen Strich bei 0 neben den anderen, innen oder außen. Er folgt einem Bereich aus `bar.entity`. Nicht bei `ticks_placement: none`. Liegt 0 auf einem Strich, braucht es keine Zusatzmarke.
- Ein Endlabel direkt neben dem Null-Label (näher als ein halbes Segment) entfällt, damit sie sich nicht überlappen. Bei einem Bereich aus `bar.entity` entscheidet die Karte das, sobald der Bereich bekannt ist, und blendet das Endlabel dann aus; ändert sich der Bereich, erscheint es wieder.
- `all` dünnt sich selbst aus: Die Karte misst die Labels und zeigt jedes n-te, das kleinste n, das 4 px Abstand lässt. Die Enden und das Null-Label bleiben immer. Auf einer schmalen Karte erscheinen weniger Labels; sie kommen zurück, wenn die Karte breiter wird. Ausgeblendete Labels behalten ihren Platz.
- Eine negative Null wird als `0` geschrieben, nie als `-0` (zum Beispiel `-0.3` mit `decimals: 0`).

## Zielmarke

Ein zweiter, nur lesender Wert als Marke an der Bar, zum Beispiel ein Sollwert neben der gemessenen Temperatur. Die Marke ist ein kurzes Fadenkreuz mit kleinem Ring am Rand der Bar, auf der Bar bei ihrem Wert (dieselbe Spur wie die Skala), und folgt ihrer Entity.

```yaml
type: custom:slabton-card
entity: sensor.wohnzimmer_temperatur
mode: value
bar:
  min: 15
  max: 30
  unit: "°C"
target:
  entity: input_number.wohnzimmer_sollwert
  placement: outside
  position: end
```

| Option | Standard | Beschreibung |
| --- | --- | --- |
| `entity` | Pflicht | Entity, deren Wert markiert wird. Ohne gültige Entity-ID gibt es keine Marke, mit Warnung |
| `attribute` | Zustand | Attribut von `entity` statt des Zustands, zum Beispiel `temperature` |
| `placement` | `inside` | `inside`: die Marke steht in der Bar am Rand. `outside`: neben der Bar, zwischen Bar und den Strichen und der Beschriftung außen. `center`: quer in der Mitte der Bar, siehe unten |
| `position` | gegenüber von `scale.position`; ohne `scale:` `start` | `start` oder `end`: die Seite der Bar. Die Seitennamen der Bar gehen auch (`top` / `bottom` waagerecht, `left` / `right` senkrecht). Ohne Wirkung bei `placement: center` (Warnung, wenn gesetzt) |
| `color` | Skalenfarbe, sonst Textfarbe mit 45 % | Jede CSS-Farbe, die `styles:` akzeptiert; unsichere Werte werden mit Konsolenwarnung ignoriert |
| `size` | 1,5-fache Strichlänge (12 px bei 8 px) | Ringdurchmesser in px, 6 bis 60 |

- Der Wert wird auf dem Bereich der Bar gelesen: `bar.min` und `bar.max`, sonst der Bereich der Bar-Entity. Ein Wert außerhalb des Bereichs steht am nächsten Rand.
- Fehlende Entity, `unavailable`, `unknown` oder ein Wert, der keine Zahl ist, blendet die Marke aus. Der Rest der Karte bleibt unverändert.
- Mit und ohne `scale:` möglich. Die Standardfarbe ist die Skalenfarbe; mit Skala unterscheidet sich die Marke daher durch Größe und Fadenkreuz. Für eine andere Farbe `color` setzen.
- Die Marke hat keine eigene Skala: ihre Beschriftung ist die der Bar, ein Wert außerhalb des Bereichs wird an den Rand gesetzt.
- Nur `mode: value`. In anderen Modi wird der Block mit Warnung ignoriert; mit `stickshift` gibt es keine Bar und keine Marke.
- `center`: die Marke steht quer in der Mitte der Bar auf ihrem Wert, als Fadenkreuz mit Ring: der Strich quer zur Bar reicht bis an beide Ränder (waagerecht: oben und unten; senkrecht: links und rechts), der zweite Strich läuft längs der Bar. Größe und Farbe wie sonst.
- Nur YAML: der visuelle Editor hat keine Felder für die Zielmarke.
- Browser-Hinweis: Außen liegende Striche auf derselben Seite wie eine äußere Marke stehen hinter der Marke. Das nutzt den CSS-Selektor `:has()`; Firefox vor Version 121 ignoriert ihn, dann ist der Abstand zwischen Strichen und Bar doppelt.
- Datenschutz: Der Wert ist Teil des Namens des Griffs für Bedienhilfen und damit für jeden lesbar, der die Karte sieht. Auf geteilten Dashboards keine Entity mit sensiblem Wert als `target.entity` nehmen.

## Griff ohne Form

`handle_shape: none` lässt nur Text oder Icon des Griffs an seiner Position stehen. Es gibt keine Fläche, keinen Ring, keinen Schatten und keine Ziehbedienung.

```yaml
type: custom:slabton-card
entity: sensor.akku_soc
preset: soc
handle_shape: none
handle_content: text
```

- Der Griff dient nur der Anzeige: Er lässt sich nicht ziehen, hat keine Pfeiltasten-Aktion und keinen Tab-Stopp.
- Mit `styles: handle-text-size` steht der Text bündig am Anfang (bzw. am Ende) der Bar und wächst bei größerer Breite nach innen, er ragt also nie über die Bar-Enden. Er hält 12 px Abstand zum Bar-Ende, gemessen vom Bar-Ende und nicht vom Griff-Kasten.
- Dafür nimmt die Bar die Zeigeraktionen an: Tippen, Doppeltippen und Halten führen die Aktionen der Karte aus (Standard: more-info), und die Bar zeigt einen Zeiger als Cursor. Die ganze Bar ist die Tippfläche, nicht nur der Griff; eine Aktion wie `call-service` lässt sich daher leicht versehentlich auslösen. Nur Maus und Touch: die Bar ist kein Tab-Stopp, Tastaturnutzer erreichen diese Aktionen nicht. Schalter (`switches:`) in der Bar behalten ihre eigenen Tipps und Tasten.
- Bedienhilfen erhalten den Kartennamen und den Wert als Bezeichnung eines Bildes, zum Beispiel „Akku: 80 %“. Mit `target:` steht der Zielwert in der Bezeichnung mit.
- Text und Icon nehmen `button_color`, sonst `text_color`, sonst die Textfarbe des Themes.
- Nicht kombinierbar mit `stickshift` (dessen Punkte sind die Griffpositionen) oder mit `handle_position: switch`. Beides gibt eine Warnung aus und setzt die Form auf `round` zurück.
- Nur YAML: der visuelle Editor hat kein Feld für die Griffform.

## Zustandsfarbe

![Ganze Bar in der Zustandsfarbe](/assets/shots/state-color-light.png#only-light)
![Ganze Bar in der Zustandsfarbe](/assets/shots/state-color-dark.png#only-dark)

`states[].color` färbt die Füllung. Im Modus `state` ist die Füllung beim ersten Zustand leer, die Farbe zeigt sich dort nur am Griff. Mit `bar_state_color: true` nimmt die ganze Bar die Farbe des aktuellen Zustands an.

```yaml
type: custom:slabton-card
entity: input_select.lademodus
bar_state_color: true
states:
  - { value: "Aus", color: blue }
  - { value: "PV", color: green }
  - { value: "Min", color: yellow }
  - { value: "Schnell", color: red }
```

- Nur der boolesche Wert `true` schaltet ein. Standard `false`: die Karte sieht aus wie vorher.
- Ein Zustand ohne `color`, ein anderer Modus oder ein nicht verfügbares Entity lässt die Bar bei `bar_color` (oder der Theme-Standardfarbe).
- Bar und Füllung haben dann dieselbe Farbe, der Füllstand ist nicht mehr erkennbar; nur der Griff zeigt die Position.
- Nur YAML: der visuelle Editor hat dafür keinen Schalter.

## Schwellenfarben

Die Bar nimmt eine Farbe nach ihrem Wertbereich an. `thresholds` ist eine Liste harter Stufen: Jeder Eintrag `{ from, color, text_color }` gilt ab seinem `from` (einschließlich) bis zum nächsten `from`.

![Schwellenfarben auf Balken und Wertetext außen](/assets/shots/thresholds-text-light.png#only-light)
![Schwellenfarben auf Balken und Wertetext außen](/assets/shots/thresholds-text-dark.png#only-dark)

```yaml
type: custom:slabton-card
entity: sensor.netz_leistung
mode: value
bar:
  min: 0
  max: 12000
  unit: "W"
value_text: { template: "{value}" }
thresholds:
  - { from: 0, color: green }
  - { from: 2000, color: yellow }
  - { from: 4000, color: orange }
  - { from: 8000, color: red }
```

- Quelle: der Wert der Bar in ihren Einheiten: `mode: value` an der Entity der Karte oder eine eigene `bar.entity` / `bar.attribute`. Andere Modi und `stickshift` ignorieren die Option mit Konsolenwarnung.
- `from` ist eine Zahl (negative Werte gehen, wie bei `bar.origin`). Ein Eintrag ohne `from` gilt ab unten: setze ihn an den Anfang der Liste. Die Einträge werden nach `from` sortiert; bei gleichem `from` gewinnt der spätere Eintrag der Liste.
- Ein Wert unter dem niedrigsten `from` oder ohne lesbaren Wert ergibt keine Schwellenfarbe: die Bar behält ihre normale Farbe oder die Zustandsfarbe.
- Ein lesbarer Wert gewinnt gegen die Zustandsfarbe aus `states`. Der Griff nimmt die Farbe nur im Modus `value`; in den anderen Modi behält er die Zustandsfarbe.
- `color`: jede CSS-Farbe, die `styles:` akzeptiert. Ein Eintrag mit unsicherer `color` fällt ganz weg, mit Konsolenwarnung.
- `text_color` (optional): die Textfarbe für denselben Bereich. Sie färbt den Text außerhalb der Bar (`value_text.position: outside`) und `value_text.template` nach dem Wert der Bar. Ein Eintrag braucht `color`, `text_color` oder beides. Ein Feld, das ein Eintrag weglässt, wird vom Eintrag darunter übernommen (je Feld). Unsichere Werte werden mit Konsolenwarnung ignoriert.
- Ohne `text_color` ändert sich nichts. Die expliziten Variablen `--slabton-handle-label-color` und `--slabton-bar-text-color` gewinnen gegen `text_color`.
- `text_color` ersetzt die automatische Kontrastfarbe von `value_text.template`: Wähle eine Farbe, die auf der Bar-Farbe lesbar ist, bei jeder Stufe.
- Nicht betroffen: der Griff-Text in der Bar, auch bei einem Griff ohne Form (`handle_shape: none`).
- Grenze: 20 Einträge, der Rest wird mit Warnung ignoriert. Die Farbe springt an der Stufe; für einen weichen Übergang nimm den [Verlauf](#verlauf).
- Füllung, Griff und Segmente (`on_color`) nehmen die Farbe.

### Spur aus der Füllfarbe

`bar_track_from_fill: true` gibt der Spur einen Anteil der aktiven Farbe (Schwelle, Zustand oder Füllfarbe), der in den Kartenhintergrund gemischt wird, damit sie deckend ist. Füllung und Spur passen dann im Farbton zusammen.

- Standard `false`: die Spur behält ihren normalen Ton.
- Funktioniert ohne `thresholds`.
- `bar_color`, `styles: bar-color` und `bar_state_color` färben die Spur selbst: Ist eine davon gesetzt, wird die Option mit Konsolenwarnung ignoriert.
- Der Anteil ist 20 % (Konstante `TRACK_FROM_FILL_PERCENT` im Code, keine Option). Ohne Unterstützung von `color-mix` bleibt die Spur wie sie ist.
- Die Option setzt `--slabton-bar-color` an der Karte selbst. Ein `--slabton-bar-color` vom Host oder von card-mod wird dabei überschrieben: für eine feste Spur `bar_color` oder `styles: bar-color` nutzen (beide schalten die Option ab).
- Nur YAML: der visuelle Editor hat dafür keinen Schalter.

### Runde Füllung

`bar_fill_rounded: true` rundet das Wert-Ende der Füllung wie die Ecken der Bar. Ohne die Option endet die Füllung gerade am Wert, wie bisher.

- Standard `false`. Wirkt horizontal und vertikal, mit `direction: rtl`, mit `border_width` und `border_radius` (der Radius der Füllung ist der Bar-Radius abzüglich des Rands).
- Mit `double` werden die äußeren Enden beider Balken rund; die Enden am Nullpunkt bleiben gerade.
- Nicht mit `bar.origin` (das Ende am Ursprung bleibt gerade), `bar.segments` und `stickshift`; dort hat die Option keine Wirkung.
- Nur YAML: der visuelle Editor hat dafür keinen Schalter.

## Verlauf

`bar.gradient` lässt die Füllung durch eigene Farben laufen: grün bei niedrigen Werten, gelb in der Mitte, rot oben. Die Farbe hängt am **Wert**, nicht an der Füllung: Der Verlauf liegt über der ganzen Skala von `min` bis `max`. Eine Bar, die zu 30 % gefüllt ist, zeigt nur die ersten 30 % davon, ein bestimmter Wert hat also immer dieselbe Farbe.

![Temperaturbalken mit Verlauf von Blau über Grün nach Rot](/assets/shots/gradient-temperature-light.png#only-light)
![Temperaturbalken mit Verlauf von Blau über Grün nach Rot](/assets/shots/gradient-temperature-dark.png#only-dark)

![Batteriebalken mit Segmenten im Verlauf](/assets/shots/gradient-battery-light.png#only-light)
![Batteriebalken mit Segmenten im Verlauf](/assets/shots/gradient-battery-dark.png#only-dark)

```yaml
type: custom:slabton-card
entity: sensor.netz_leistung
mode: value
bar:
  min: 0
  max: 12000
  unit: "W"
  gradient:
    - { value: 0, color: green }
    - { value: 6000, color: yellow }
    - { value: 12000, color: red }
value_text: { template: "{value}" }
```

- `gradient` ist eine Liste von Punkten `{ value, color }`: mindestens zwei, höchstens 20. `value` ist eine Zahl in der Einheit der Bar (negative Werte gehen), `color` jede CSS-Farbe, die `styles:` akzeptiert. Die Punkte werden nach `value` sortiert. Zwischen zwei Punkten läuft die Farbe weich ineinander; unter dem ersten und über dem letzten Punkt behält die Füllung deren Farbe. Ein Punkt außerhalb von `min` bis `max` liegt am näheren Ende der Skala.
- Unbrauchbare Punkte (keine Zahl, keine sichere Farbe) fallen mit Konsolenwarnung weg; bleiben weniger als zwei brauchbare Punkte, ist die Option aus. Mehr als 20 Punkte werden mit Warnung ignoriert.
- Nicht dasselbe wie [Schwellenfarben](#schwellenfarben): `thresholds` sind harte Stufen und färben auch Griff und Text. Der Verlauf färbt nur die Füllung. Beides geht zusammen: Dann färben `thresholds` Griff und Text (`text_color`), der Verlauf malt die Füllung, und eine Konsolenwarnung sagt das.
- Bereich: `min` und `max` der Bar (`bar.min`, `bar.max` oder die flache Form). Mit einer eigenen `bar.entity`, die einen eigenen Bereich mitbringt, und einer Skalenbeschriftung, die ihm folgt, zählt dieser Bereich. Setze `min` und `max` in der Karte, wenn der Bereich der Entity vom Standard 0 bis 100 abweicht.
- Richtung: Die Farben steigen mit den Werten, von links nach rechts (`direction: rtl` gespiegelt), vertikal von unten. Mit `bar.origin` beginnt der Verlauf trotzdem bei `min`; die Füllung zeigt nur den Teil zwischen Ursprung und Wert.
- [Segmente](#segmentierte-bar): Jedes Segment nimmt die Farbe des Verlaufs an seiner Mitte, die Segmente sind also einfarbig und die Farben springen von Segment zu Segment. `bar.segments.on_color` gilt dann nicht (Konsolenwarnung).
- [Doppelte Bar](#doppelte-bar): Jede Seite hat einen eigenen `gradient` (`double.start.gradient`, `double.end.gradient`) über dem Bereich dieser Seite (`min`, `max`). Er beginnt am Nullpunkt mit `min` und endet am äußeren Ende der Hälfte der Seite. `bar.gradient` an einer `double:`-Karte wird mit Warnung ignoriert; `double.<seite>.color` gilt mit einem Verlauf nicht.
- Schnellstart-Kacheln `Farbverlauf` und `Schwellenfarben` schreiben `min: 0` und `max: 100` nur für `sensor.*`. Für einen anderen Bereich (etwa °C) `min` und `max` setzen, siehe [Schnellstart](configuration.md#schnellstart-im-visuellen-editor).
- `bar_state_color` und `bar_track_from_fill` färben die Bar aus einer Farbe und fallen mit Konsolenwarnung weg; `bar_color` (die Spur) geht.
- Text in der Bar behält seine automatische Kontrastfarbe der einfachen Füllfarbe; setze `text_color` oder `--slabton-bar-text-color` für einen Text, der über dem ganzen Verlauf lesbar ist.
- Nicht mit `stickshift` (keine Füllung) und nicht in Modi ohne Wert-Bar (Modus `value` oder `bar.entity`): Die Option wird mit Konsolenwarnung ignoriert.
- `bar_fill_rounded`, der Ladefluss und die Animationen `slide` und `shimmer` gehen mit einem Verlauf.
- Nur YAML: der visuelle Editor hat dafür kein Feld.

## Doppelte Bar

`double:` zeigt zwei Entities als zwei Balken auf einer Bar. Sie treffen sich an einem verschiebbaren Nullpunkt. Nur Anzeige: kein Griff, kein Ziehen. Nur im Modus `value`.

```yaml
type: custom:slabton-card
entity: sensor.session_cost
mode: value
value_text:
  template: "- 0 -"
double:
  zero: 40
  start:
    entity: sensor.session_cost
    name: Kosten
    min: 0
    max: 10
    unit: "€"
    decimals: 2
    color: green
  end:
    entity: sensor.session_energy
    name: Energie
    min: 0
    max: 50
    unit: "kWh"
    color: purple
```

- `zero`: der Nullpunkt in Prozent der Bar, 1 bis 99, Standard 50. Die Seite `start` wächst von dort zum Anfang der Bar (links, vertikal unten), die Seite `end` zum Ende. Mit `zero: 30` hat die Start-Seite 30 % der Bar, die End-Seite 70 %. `direction: rtl` spiegelt die Bar.
- Jede Seite kennt `entity` (Pflicht), `attribute`, `name`, `min` (Standard 0), `max` (Standard 100), `scale`, `unit`, `decimals`, `color`, `thresholds`, `gradient`, `value_text` (`align`, `gap`, `template`), `tap_action`, `hold_action` und `double_tap_action`. Beide Seiten sind Pflicht, sonst wird `double` mit Warnung ignoriert. Die Karte braucht mit `double:` keine eigene `entity`; ohne sie ist sie eine Wertkarte, der Tipp öffnet kein More-Info und die Kopfzeile hat kein Icon (`name` geht weiter). Ein ignorierter `double`-Block ohne `entity` ist wieder ein Fehler.
- `scale` je Seite: `linear` (Standard) oder `log`, siehe [Logarithmische Skala](configuration.md#logarithmische-skala-barscale). Eine Seite ohne eigenen Wert nimmt `bar.scale` der Karte. `log` braucht ein `min` über 0 auf dieser Seite; sonst warnt diese Seite und ist linear, die andere Seite bleibt unberührt. Ein verschobener Nullpunkt ändert daran nichts.
- `thresholds` je Seite funktionieren wie [Schwellenfarben](#schwellenfarben) (`from`, `color`, `text_color`). Die `thresholds` der Karte werden mit `double` ignoriert. Eine Seite kann auch durch einen Farb-[Verlauf](#verlauf) laufen (`double.start.gradient`).
- Ein nicht lesbarer Wert ergibt eine leere Bar und den Text "–".
- Ecken: die äußeren, freien Enden der Balken sind standardmäßig gerade; mit `bar_fill_rounded: true` übernehmen sie die Ecken der Bar. Die Enden am Nullpunkt sind immer gerade. Ein dünner Strich markiert den Nullpunkt.
- Klick: Ein Tipp auf eine Seite führt ihre `tap_action` aus. Standard: more-info der Entity dieser Seite.

### Text der Seiten

- `value_text.position`: `outside` (Standard) setzt den Text neben die Bar, `inside` in die Bar ans äußere Ende der Seite. Gibt es auf der Karte eine [Beschriftung](#beschriftung-neben-der-bar), ist der Standard `inside`, sofern nicht gesetzt.
- `value_text.side`: `start` (Standard) oder `end`. Horizontal: über (`start`) oder unter (`end`) der Bar. Vertikal: links (`start`) oder rechts (`end`).
- `value_text.gap` (px, 0 bis 40, Standard 3): Abstand zwischen Bar und einem Text neben der Bar. Auch `styles: --slabton-double-text-gap: 8px` (`styles:` schlägt `value_text.gap`). Die Kartenhöhe folgt dem Wert.
- `double.start.value_text.gap` und `double.end.value_text.gap` (px, 0 bis 40) setzen den Abstand je Seite. Eine Seite ohne eigenen Wert nimmt das `value_text.gap` des Blocks. `styles: --slabton-double-start-text-gap: 20px` (oder `end`) gewinnt über beides. Kartenhöhe und Platz für die Texte folgen dem größeren der beiden Abstände, damit der Layout nicht springt, wenn nur eine Seite abweicht.
- `value_text.baseline` (`baseline` Standard, `center`): waagerechte Bar, Text außen. `baseline` setzt die Grundlinien beider Texte auf eine Linie, `center` zentriert sie auf einer Linie. Das zählt, wenn die beiden Seiten verschieden groß sind. Die Grundlinie ist für die üblichen Schriften geschätzt und kann bei anderen um einen Pixel abweichen. Nicht bei `inside` und nicht bei senkrechter Bar.
- `double.start.value_text.template` (und `end`): Vorlage mit `{name}` und `{value}` (Wert mit Einheit). Standard: der Wert mit Einheit.
- `value_text.align` und `value_text.valign` (`auto`, `start`, `center`, `end`; Standard `auto`) platzieren den Text wie `align` und `valign` der einzelnen Bar, nach Bildschirmseiten: `align` links / rechts, `valign` oben / unten. Entlang der Bar bestimmen sie den Platz in der Hälfte der Seite, quer zur Bar (nur `inside`) den Abstand zum Rand. `auto`: `inside` steht am äußeren Ende seiner Hälfte, `outside` in der Mitte seiner Hälfte, quer immer mittig. Eine Seite kann ein eigenes `align` haben (`double.start.value_text.align`, `double.end.value_text.align`), es ersetzt für diese Seite das des Blocks.
- Größe, Farbe, Stärke und Deckkraft je Seite: `text.start` und `text.end` (siehe [Textdarstellung](#textdarstellung)). Ohne sie nehmen beide Texte die Griff-Textgröße neben der Bar, innen die Bar-Textgröße. Die frühere Option `text_scale` gibt es nicht mehr; sie wird mit Konsolenwarnung ignoriert. Eine `text:`-Map in einer Seite ist keine Textvorlage mehr: dafür `value_text.template` nutzen; ein `text:`-Schlüssel dort wird mit Warnung ignoriert.
- `value_text.template` der Karte steht am Nullpunkt, nicht in der Mitte der Bar.
- Kurze Seiten: Bei `zero` nahe 1 oder 99 wird der Text `inside` auf der kurzen Seite abgeschnitten. Dort `value_text.position: outside` nutzen.
- Tipp, Doppeltipp und Halten auf dem Wert-Text neben der Bar (`value_text.position: outside`) führen die Aktionen dieser Seite aus (`tap_action`, `double_tap_action`, `hold_action`), wie auf der Seite in der Bar. Die Touch-Fläche ist der Text samt Rand, 44 px hoch und bis zu 44 px breit (auf einer sehr kurzen Hälfte schmaler: die Reichweite zu jeder Seite beträgt höchstens ein Viertel der Hälfte), und bleibt in der Hälfte der Seite; leerer Text hat keine. Bar und Griff gewinnen, wo sie sich überlappen. Der Tastaturfokus bleibt auf der Bar, der Text ist kein zusätzlicher Tab-Stopp.
- `bar_track_from_fill: true` funktioniert: Jede Hälfte des Tracks nimmt die Farbe ihrer Seite.

### Beschriftung neben der Bar

Eine Seite kann einen zweiten Text neben der Bar zeigen, zum Beispiel ihren Namen, während der Wert-Text in der Bar steht (`value_text.position: inside`). Die Beschriftung setzt man je Seite mit `label_text:`. Eine `label_text:`-Map am Block `double:` schaltet sie für beide Seiten ein; eine Seite übernimmt dann die Optionen des Blocks.

```yaml
type: custom:slabton-card
entity: sensor.session_cost
mode: value
double:
  zero: 40
  start:
    entity: sensor.session_cost
    name: Kosten
    max: 10
    unit: "€"
    decimals: 2
    label_text: { template: "{name}" }
  end:
    entity: sensor.session_energy
    name: Energie
    max: 50
    unit: "kWh"
    label_text: { template: "{name}" }
```

| Option | Wo | Standard | Beschreibung |
| --- | --- | --- | --- |
| `template` | nur Seite | `{name}` | Text der Beschriftung. Platzhalter `{name}` und `{value}` (Wert mit Einheit), wie bei `value_text.template` |
| `side` | Block oder Seite | siehe unten | Seite der Bar: `start` oben (waagerecht) oder links (senkrecht), `end` unten oder rechts |
| `align` | Block oder Seite | `auto` | Platz entlang der Bar, innerhalb der Hälfte ihrer Seite |
| `gap` | Block oder Seite | 3 | Abstand zwischen Bar und Beschriftung, px 0 bis 40 |

- Standard für `side`: Steht der Wert-Text neben der Bar, nimmt die Beschriftung die andere Seite; steht der Wert-Text in der Bar, nimmt sie die Seite von `value_text.side`. Eigene `side`, `align` und `gap` einer Seite gewinnen über die des Blocks; sonst gilt der Wert des Blocks, dann der Standard.
- Beschriftung und Wert-Text neben der Bar auf derselben Seite derselben Hälfte überlappen: Dafür gibt es eine Warnung. `label_text.side` oder `value_text.position` setzen.
- Schrift der Beschriftung: `text.label_start` und `text.label_end` (`font_size`, `color`, `font_weight`, `opacity`). Ohne sie nimmt die Beschriftung Größe und Farbe des Wert-Textes neben der Bar.
- `value_text.baseline` richtet nur die Wert-Texte neben der Bar aus, nicht die Beschriftungen.
- Eine Beschriftung hat kein `valign`. Tipp, Doppeltipp und Halten führen die Aktionen ihrer Seite aus, wie der Wert-Text neben der Bar; die Touch-Fläche ist dieselbe. Sie ist kein Tab-Stopp.
- Alte Configs ohne `label_text` sehen aus und verhalten sich wie vorher.
- Nur YAML: der visuelle Editor hat dafür kein Feld.

Mit `double` nicht unterstützt (mit Warnung ignoriert): Skala, `target`, `stickshift`, `states`, `switches`, `handle_zones`, `bar.entity`, `bar.attribute`, `bar.origin`, `bar.segments`, `bar.charging_entity`. Der Griff ist ohne Form erzwungen. Eine Karte mit `double:` hat keinen Griff, `handle_size` braucht dort keinen Platz.

## Header

`header_position` (`top`, `bottom`, `none`) und `header_icon_position` (`left`, `right`, `none`) und `header_align` (`start`, `center`, `end`) platzieren den Header. `text.header` setzt Größe, Farbe und Icon-Farbe (siehe [Textdarstellung](#textdarstellung)).

![Header-Icon rechts](/assets/shots/header-icon-right-light.png#only-light)
![Header-Icon rechts](/assets/shots/header-icon-right-dark.png#only-dark)

![Header unter der Bar](/assets/shots/header-bottom-light.png#only-light)
![Header unter der Bar](/assets/shots/header-bottom-dark.png#only-dark)

![Header mit eigener Schriftgröße und Farben](/assets/shots/header-text-light.png#only-light)
![Header mit eigener Schriftgröße und Farben](/assets/shots/header-text-dark.png#only-dark)

## Styling

![Eigene Farben für Bar, Füllung und Griff](/assets/shots/colors-light.png#only-light)
![Eigene Farben für Bar, Füllung und Griff](/assets/shots/colors-dark.png#only-dark)

![Warme Farben mit eckigem Griff](/assets/shots/colors-warm-light.png#only-light)
![Warme Farben mit eckigem Griff](/assets/shots/colors-warm-dark.png#only-dark)

Layout und Farben laufen über CSS-Variablen an der Karte. Setzen per `styles:` (Schlüssel ohne
Präfix `--slabton-` bekommen es automatisch) oder per card-mod.

```yaml
styles:
  bar-color: "#263238"
  fill-color: "#ff9800"
  switch-size: 32px
```

Werte werden geprüft; unsichere Werte werden mit Konsolenwarnung ignoriert.

Der Block [`text:`](appearance.md#textdarstellung) setzt diese Variablen. `styles:` kann sie ebenfalls setzen, ein Wert aus `text:` gewinnt aber gegen `styles:`:
`--slabton-header-size`, `--slabton-header-color`, `--slabton-header-weight`, `--slabton-header-icon-color`,
`--slabton-bar-text-size`, `--slabton-bar-text-color`, `--slabton-info-size`, `--slabton-info-color`,
`--slabton-button-size`, `--slabton-button-color`. Standardgrößen: Header 14 px, Bar 13 px, Info 13 px, Griff 14 px.

Nur Header, nur als `styles:`-Variablen (keine `text:`-Option): `--slabton-header-opacity` (Standard 1) `--slabton-header-icon-size` (Standard 20px) und `--slabton-header-gap` (Standard 8px): Abstand zwischen Header und Karteninhalt. Sie ändert nur diesen Abstand, nicht die Abstände im Inhalt. `card_mod` greift nicht in die Karte, daher unter `styles:` setzen.

Rotary und Rotifera: zwei weitere `styles:`-Variablen setzen die Enden-Abstände an der aktiven Bar. `--slabton-arm-icon-inset` ist der Abstand der Icon-Mitte vom runden Ende eines Arms (kurzer Arm, Kreuzarme, aktiver Arm ohne Text). `--slabton-arm-text-inset` ist der Abstand des Textendes vom runden Ende am aktiven Arm. Beide stehen standardmäßig auf der halben Dicke. Ein Icon ist 24 px breit, ein Abstand unter 12 px setzt den Icon-Rand ans Ende. Traverse nutzt sie nicht.

Einheit neben dem Wert: `--slabton-unit-size` (Standard `0.667`, Faktor der Textgröße) und `--slabton-unit-opacity` (Standard `0.7`), siehe [Einheit neben dem Wert](#einheit-neben-dem-wert).

Griff-Textgröße: `--slabton-handle-text-size`, mit `styles:` und Einheit gesetzt:

```yaml
styles:
  handle-text-size: 24px
```

- Sie ersetzt `--slabton-button-size` im Griff-Text und hebt die 45-%-Kappe der Griffbreite auf. Das Einpassen nach Länge gilt weiter.
- Eine Zahl ohne Einheit gilt als px.
- Nicht für das Griff-Icon, nicht für Text außerhalb der Bar (`value_text.position: outside`, `--slabton-handle-label-size`) und nicht für Stickshift-Punkte.
- Nur `styles:` ergibt die Verankerung aus [Griff ohne Form](#griff-ohne-form); eine card-mod-Variable hebt nur die Kappe auf.

Skala: `--slabton-scale-size` und `--slabton-scale-color` setzen `scale.size` und `scale.color`; `styles:` kann sie überschreiben.
Skala-Beschriftung: `--slabton-scale-label-size` und `--slabton-scale-label-color` (gesetzt durch `text.scale`).
Analoguhr: `--slabton-dial-color` (Striche und Ziffern), `--slabton-hands-color` (Stunden- und Minutenzeiger, Nabe)
und `--slabton-second-hand-color` (Standard: Fehlerfarbe).

### Ebenenring

Ring und Wert-Arme der [Rotiferashift](modes.md#modus-rotifera). Gesetzt werden sie mit `styles:`.

| Variable | Standard | Setzt |
| --- | --- | --- |
| `--slabton-ring-color-1` bis `-4` | Textfarbe | Band der Ebenen 1 bis 3, 4 und 5, 6 bis 8, 9 und 10 |
| `--slabton-ring-opacity` | `0.16` | Deckkraft des Bands |
| `--slabton-ring-separator-color` | Kartenfarbe | 1-px-Linie zwischen den Plätzen |
| `--slabton-ring-text-color` | Textfarbe | Namen und Icons am Ring |
| `--slabton-ring-font-size` | eingepasst, höchstens 10px | Obergrenze der Namensgröße |
| `--slabton-level-active-color` | Griff-Farbe, sonst Primärfarbe | Füllung des aktiven Querarms |
| `--slabton-level-active-text-color` | On-Farbe des Griffs | Icon oder Name auf diesem Arm |
| `--slabton-petal-color` | Textfarbe mit 14 % | Wert-Arme |
| `--slabton-petal-text-color` | Textfarbe | Icon oder Text auf den Wert-Armen |
| `--slabton-petal-width` | `22px` | Breite eines Wert-Arms |
| `--slabton-petal-length` | `36px` | Länge eines Wert-Arms |

Die Karte hält Platz für die Standardgröße der Wert-Arme frei; größere können über den Kartenrand ragen.

### Planumshift-Ring

Tasten des Rings der [Planumshift](modes.md#modus-planum). Gesetzt werden sie mit `styles:`; der Ring hat keine Ebenenfarben.

| Variable | Standard | Setzt |
| --- | --- | --- |
| `--slabton-ring-on-color` | Griff-Farbe, sonst Primärfarbe | Taste eines Elements, das an ist |
| `--slabton-ring-off-color` | aktuelle Textfarbe | Taste eines Elements, das aus ist |
| `--slabton-ring-mixed-color` | On-Farbe | Taste eines gemischten Elements (einige seiner Entitäten an) |
| `--slabton-ring-opacity` | `0.16` | Deckkraft der aus-Tasten (auch das Band der Rotiferashift) |
| `--slabton-ring-mixed-opacity` | `0.5` | Deckkraft einer gemischten Taste |
| `--slabton-ring-separator-color` | Kartenfarbe | 1-px-Linie zwischen den Tasten |
| `--slabton-ring-text-color` | aktuelle Textfarbe | Icon oder Text eines Elements |
| `--slabton-ring-on-text-color` | Icon-Farbe des Griffs, sonst Weiß | Icon oder Text eines Elements, das an ist |

```yaml
styles:
  ring-on-color: "#4caf50"
  ring-off-color: "#616161"
```

```yaml
styles:
  ring-color-1: "#ff9800"
  ring-color-2: "#03a9f4"
  ring-opacity: "0.3"
```

### Material-3-Optik

Bar und Griff folgen in jedem Modus Material 3; gesetzte Farben gewinnen gegen diese Standards:

- **Track:** tonale Fläche (Textfarbe mit 12 % über der Kartenfarbe). `bar_color` ersetzt sie.
- **Füllung:** Zustandsfarbe (ohne Zustandsfarbe die Primärfarbe) in voller Stärke. `fill_color` ersetzt die Farbe; die
  Variable `--slabton-fill-opacity` (Standard `1`) setzt die Stärke, `0.85` ist die frühere Optik und hält `value_text.template` auf dunkler Füllung lesbar.
- **Griff:** in der Zustandsfarbe gefüllt (ohne Zustandsfarbe die Primärfarbe); Icon und Text werden je nach Helligkeit der Füllung weiß
  oder ein dunkler Ton der Füllfarbe (Umschaltpunkt etwa bei Ton 60 von Material 3). `button_color` überschreibt diese Wahl; `text_color` erreicht den gefüllten Griff nicht, außer `handle_color` ist gesetzt (dann färbt es Text und Zifferblatt des Griffs, nicht das Icon).
  Neben einer Füllung in gleicher Farbe halten ein 2 px Ring in der Kartenfarbe (nicht beim Stickshift) und der Schatten der Stufe 1 den Griff getrennt.
  Solange die Entität nicht verfügbar ist, bleibt der Griff in der Kartenfarbe, damit das Warn-Icon Kontrast behält.
  `handle_color` füllt den Griff mit dieser Farbe, das Icon behält die Zustandsfarbe, z. B. `handle_color: white` mit einer `button_color` für die frühere Optik.
- **State Layer:** Griff, Schalter und Stickshift-Punkte zeigen Hover als 8 %, Fokus und Drücken als 10 % Überlagerung in der Inhaltsfarbe.
  Hover zeigt sich nur auf Geräten mit Hover, ein Tipp am Handy hinterlässt keine Tönung.
  Der Tastaturfokus behält seinen Rahmen. Mit `prefers-reduced-motion` werden die Überlagerungen nicht animiert.
- **Griff-Text:** Ein langer Wert oder eine lange Zeit schrumpft mit der Länge, bis er in den Griff passt (bis 8 px herunter,
  geschätzt mit 0,7 em je Zeichen), danach wird er mit Auslassungspunkten gekürzt. `text.button.font_size` bleibt die Obergrenze.
- **Balkentext und Timer-Info:** Wo `value_text.template` oder die Timer-`info` auf der Füllung liegen, nehmen sie deren Kontrastfarbe (weiß oder ein dunkler Ton,
  gewählt wie beim Griff); auf dem Track bleiben sie in der Textfarbe des Themes. Mit `bar_state_color` gilt der ganze Balken als Füllung.
  `text_color`, `bar-text-color` und `info_color` überschreiben das. Eine vertikale `info` steht außerhalb des Balkens und bleibt unverändert.
- **Schalter:** Sie übernehmen die Form von `handle_shape` (`round`, `oval`, `square`). Ein ovaler Schalter ist nie länger als der Griff.

Browser ohne Relative Colors (vor Chrome 119, Safari 16.4, Firefox 128) nehmen für das Griff-Icon immer die Textfarbe des Themes auf Primär,
die auf heller Füllung schlecht lesbar sein kann; dort `button_color` setzen. `value_text.template` und `info` behalten die Textfarbe des Themes.
Ohne `color-mix` (vor Chrome 111, Safari 16.2, Firefox 113) behält der Track den sekundären Hintergrund des Themes.

## Stickshift

Aussehen der Punkte, und der Kulisse des [Stickshift](modes.md#stickshift). Die Optionen setzen diese Variablen, `styles:` kann sie überschreiben:

| Variable | Gesetzt durch | Standard |
| --- | --- | --- |
| `--slabton-sx-d` | `point_size` | 80 % von `handle_size` |
| `--slabton-sx-opacity` | `point_opacity` | `0.55` |
| `--slabton-sx-gate-size` | `gate.size` | `4px` |
| `--slabton-sx-gate-color` | `gate.color` | Textfarbe mit 50 % |

```yaml
type: custom:slabton-card
entity: input_select.heizung_modus
stickshift:
  shape: square
  active_color: white
  gate: { size: 3, color: grey }
states:
  - { value: "Aus", icon: mdi:power, color: blue }
  - { value: "Auto", icon: mdi:calendar-clock, color: green }
  - { value: "An", icon: mdi:fire, color: red }
```

Die Kulisse läuft nur zwischen den Punkten (von Rand zu Rand, nicht dahinter) und hat einen festen Stil: keine Zustandsfarbe und keine Fortschrittsfüllung (`bar_state_color` färbt die Bar,
nicht die Kulisse). Der Griff am aktiven Punkt ist mit `active_color` gefüllt, sonst mit der `color` des Zustands, sonst
mit der Primärfarbe; Icon und Text werden nach der Helligkeit der Füllung weiß oder ein dunkler Ton der Füllfarbe (Umschaltung etwa bei
Tone 60 von Material 3; `button_color` überschreibt das, `text_color` erreicht den gefüllten Griff nicht, außer `handle_color` ist gesetzt; Browser ohne relative Farben
(vor Chrome 119, Safari 16.4, Firefox 128) nehmen immer die Theme-Textfarbe auf Primär, was auf heller Füllung schlecht
lesbar sein kann, dort `button_color` setzen). Ein `--slabton-handle-color` aus `styles:` füllt den Griff wie
`handle_color`, die Icon-Farbe bleibt aber nur bei `handle_color` erhalten. Ist die
Entity nicht verfügbar, bleibt der Griff in der Kartenfarbe, damit das Warn-Icon lesbar bleibt. Inaktive Punkte sind eine getönte Fläche mit weichem Rand, Hover ist eine 8-%-, Fokus und Drücken eine
10-%-Überlagerung (Material-3-State-Layer). Bei `prefers-reduced-motion` animieren die Punkte nicht.
