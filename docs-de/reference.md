# Referenz

## Sprachen

Texte (Editor-Beschriftungen, Timer-Status, Einheiten) erscheinen auf Deutsch oder Englisch, nach der
Home-Assistant-Sprache des Benutzers. Andere Sprachen fallen auf Englisch zurück. Konfigurationsfehler
und Konsolenwarnungen bleiben Englisch.

## Reservierte Namen

`shape` und `control` sind für spätere Versionen reserviert. Sie werden akzeptiert,
ignoriert und mit Warnung protokolliert. Mehrere Bars oder Buttons in einer Karte (`bars:`) sind nicht Teil des Schemas.


## Einheiten-Markierung und Kartenrahmen

- `formatValue` (`src/core/util.js`) umschließt die Einheit eines Wertes mit den Privatbereichs-Zeichen U+E000 und U+E001. Der Renderer setzt den Teil dazwischen als `span.unit`. `stripUnitMarks` entfernt die Markierungen für den Bedienhilfen-Text, den Titel, die Zeichenzählung und die Timer-Info. `renderTemplate` (`src/core/placeholders.js`) entfernt sie aus der Vorlage und aus jedem Wert außer `{value}`; `normalizeText` (`src/core/config.js`) entfernt sie aus konfiguriertem Text.
- `card_frame` akzeptiert nur Booleans. Andere Werte werden mit Konsolenwarnung ignoriert; es gilt der Standard `true`.
- Höhe: `cardChromePx(config)` in `src/ui/styles.js` ergibt 26 px mit Rahmen und 24 px mit `card_frame: false`; der seitliche Anteil geht von 13 auf 12 px. Nur `card_frame === false` zählt als ohne Rahmen, Teil-Configs in Tests behalten ihren Rahmen.
- `ha-card.no-frame` setzt die Variablen `--ha-card-*` sowie `border-width`, `box-shadow` und `background` (siehe [Kartenrahmen](appearance.md#kartenrahmen)).
- Visueller Editor: dafür gibt es keinen Schalter (`src/ui/editor.js` zeigt nur Kernfelder); `card_frame` ist nur in YAML. Ein ausdrückliches `card_frame: true` in YAML bleibt.

## Bar-Attribut

Details zu `bar.attribute` (siehe [Bar-Wert](appearance.md#bar-wert-aus-einem-attribut)):

- Name: Buchstaben, Ziffern, `_`, 1 bis 64 Zeichen. Ungültige Namen werden mit Konsolenwarnung ignoriert. Ohne
  Entity (Uhr) wird das Attribut mit Warnung ignoriert.
- Wert: eine Zahl oder ein Text, der wie der Zustand als Zahl lesbar ist (`"1e5"` zählt). Alles andere ist ungültig.
- `scale.ticks` zählt Abschnitte: `ticks: 7` zeichnet 8 Striche.
- Die Bar ist nur lesend, außer bei den setzbaren Attributen weiter unten. Die Gestensperre folgt nur dem Haupt-Entity; ein kaputtes Attribut zeigt den Hinweis und
  lässt Tippen, Doppeltippen und Halten weiter zu.
- `mode: value` mit Attribut folgt für Griff und Sperre dem Zustand des Haupt-Entities. Für Climate den
  Standard-Modus lassen; bei Cover siehe [Covers](#covers).
- Im Modus `state` sitzt der Griff auf dem gemessenen Wert (nicht ziehbar), wenn die Bar das Haupt-Entity misst; mit
  eigener `bar.entity` bleibt er auf dem Zustand. In `timer`, `counter` und `lock` folgt der Griff weiter dem Modus,
  nur Füllung und Skala zeigen das Attribut.

## Setzbare Attribute

Details zu [Ein Attribut setzen](configuration.md#ein-attribut-setzen). Mit `mode: value` und `bar.attribute` der eigenen Entity der Karte (ohne `bar.entity`) setzt die Bar diese Attribute:

| Domain | Attribut | Anzeige | Service | Setzbar, wenn |
| --- | --- | --- | --- | --- |
| `light` | `brightness` | `brightness / 2.55`, ganze Prozent, mindestens 1 % bei Ein | `light.turn_on` mit `brightness_pct`; `light.turn_off` bei 0 % (ohne Daten) | `supported_color_modes` hat einen anderen Modus als `onoff`; auch bei Aus (schaltet das Licht ein) |
| `media_player` | `volume_level` | `volume_level * 100`, ganze Prozent | `media_player.volume_set` mit `volume_level` | `supported_features` hat Bit 4 (Lautstärke setzen); nicht bei Aus |

- Vorgaben: `min: 0`, `max: 100`, `step: 1`, `unit: "%"`, `decimals: 0`. Ausdrückliche Optionen gewinnen, aber ein ausdrückliches `min` oder `max` außerhalb von 0 bis 100 wird mit einer Warnung in der Konsole auf 0 oder 100 begrenzt (flach und als `bar.` gleich). Ist `max` danach nicht größer als `min`, ist das ein Konfigurationsfehler. Es gelten die Regeln `drag` und `handle_position: flex` des Modus value. `preset` gilt bei einem setzbaren Attribut nicht (Konsolenwarnung, ignoriert).
- Eine Entity mit Zustand `off` ohne das Attribut (ein Licht meldet `brightness: null`, ein Player kein `volume_level`) zählt als 0 %. `unavailable` und `unknown` sind wie in jeder Wert-Bar ungültig. Eine aktive Entity ohne das Attribut zeigt „–“, lässt sich nicht ziehen und behält ihren Tipp.
- Standard-Aktionen: Tipp schaltet um (`light.toggle`, `media_player.toggle`; ein Player, der sich nur einschalten lässt und aus ist: `media_player.turn_on`; ein Player ohne Ein und Aus: `media_player.media_play_pause`, sonst More-Info), Halten öffnet More-Info, Doppeltipp tut nichts. Konfigurierte Aktionen gewinnen.
- Der optimistische Wert wartet bis zu 10 s auf die Entity, wie ein Cover, und bleibt, solange die Entity zuerst andere Werte meldet. Ein gemeldeter Wert innerhalb einer Toleranz um den gehaltenen (Licht 1 Punkt, Player 5) gilt als erreicht, sobald er sich vom Wert vor der Eingabe unterscheidet und nur am oder hinter dem gehaltenen Wert liegt (vom alten Wert aus gesehen); ein Wert davor bleibt bis zum Timeout offen. Ohne Änderung räumt das Update eines anderen Attributs ihn nicht. Prozent und `brightness` laufen ohne Drift hin und zurück (Home Assistant speichert `round(255 * pct / 100)`).
- Nicht abgedeckt: ein getrenntes `bar.entity`, das geschrieben wird, weitere Attribute (Farbtemperatur, Farbe), Gruppen-Lautstärke, relative Lautstärke-Schritte (`volume_up` / `volume_down` ohne Lautstärke setzen).
- Die Schnellstart-Kacheln Lautstärke und Licht filtern nur nach Domain. Die Karte prüft die Funktion zur Laufzeit und bleibt ohne sie nur lesend.

## Logarithmische Skala

Details zu [Logarithmische Skala](configuration.md#logarithmische-skala-barscale):

- Konfiguration: `normalizeBarScale` (`src/core/config.js`) prüft `bar.scale` gegen `BAR_SCALES` (`src/core/util.js`). `barScaleBlocker` liefert den Grund für den Rückfall auf `linear`: stickshift, kein Modus value oder `bar.entity`, `bar.origin` außer dem Anfang, `min` nicht über 0; bei `double:` liefert er keinen Grund, die Seiten entscheiden. Ergebnis: `config.bar_scale` (der rohe Kartenwert, auch bei `double:`).
- Je Seite: `sideScale` (`src/core/double.js`) liest `double.<seite>.scale` (`scale` steht in `DOUBLE_SIDE_OPTIONS`; der Schlüssel wird nur gesetzt, wenn angegeben; ein ungültiger Wert warnt und ist `linear`). `withSideScales` / `resolveSideScale` geben jeder Seite ihre `scale`: der eigene Wert, sonst `bar.scale`; `log` nur mit `min` über 0 und `max` über `min` auf dieser Seite, sonst Warnung und `linear` für diese Seite. `doubleGeometry` und `measureSide` lesen `side.scale`; `double.zero` spielt keine Rolle.
- Abbildung: `valueToFraction` / `fractionToValue` (`src/core/util.js`) sind die einzige Stelle für Wert zu Position. Verwender: `measureValue`, `targetFraction`, `valueAt`, `stepRelease` (`src/core/modes/value.js`), `measureSide`, `gradientCss`, `segmentGradientCss`, `colorAt` (`src/core/double.js`). `isLogScale` braucht `min` über 0 und `max` über `min`; sonst linear.
- `LOG_ZERO_SHARE` (0,05, `src/core/util.js`): Position von `min` auf der Bar. 0 bis `min` läuft linear über den ersten Anteil (0 ergibt 0), `min` bis `max` logarithmisch.
- Pfeiltasten: `logKeyValue` (1 % der Barlänge, `KEY_STEP_SHARE`) ohne `step`; sonst `linearKeyValue`.
- Striche: `logTickValues` und `logScaleTicks` (`src/core/config.js`) liefern die Werte bei `min`, jeder Zehnerpotenz und `max`; `normalizeScale` setzt `scale.positions` (0 bis 1 entlang der Bar) und ignoriert `scale.ticks`. `tickEdge` (`src/ui/render.js`) nutzt die Positionen. `allLabels` liest die Strichwerte (`logValues`). Mehr als `MAX_SCALE_TICKS` Striche oder ein Bereich ohne festes `min` / `max` verwerfen die Skala mit Warnung.
- Warnungen: `bar.scale must be one of ...`, `bar.scale "log" ...` (der Grund aus `barScaleBlocker`), `double.<seite>.scale "log" needs double.<seite>.min above 0 ... and was ignored` (je Seite einmal, auch wenn die Seite `bar.scale` erbt), `scale.ticks has no effect ...`, `bar.scale is not available in mode ...` (`warnShiftBarScale`, `SHIFT_MODES` in `src/core/config.js`, geprüft in `normalizeConfig`).
- Editor: `logScaleNeedsMin` (`src/ui/editor.js`) zeigt `editor.hint_log_min` (Locales de / en). Kein Formularfeld.
- Demo: Preset `log` in `docs/demo-app/examples.js` (1000 bis 150000 W).
- Tests: `tests/core/config.test.js`, `tests/core/double.test.js`, `tests/core/modes/value.test.js`, `tests/ui/editor.test.js`, `tests/ui/render.test.js`.
- Namen: die Option `bar.scale` und der Block `scale:` (Striche) sind verschiedene Dinge; die Doku erklärt den Unterschied, der Code behält beide Namen.

## Covers

Details zur Cover-Unterstützung (siehe [Modus value](modes.md#covers)):

- Ein Cover ohne `mode:` läuft im Modus `value`. Vor diesem Release lief es im Modus `state`. Eine Cover-Konfiguration mit `states`, `bar.entity` oder `bar.attribute` und ohne `mode:` behält den Modus `state`, ebenso ein ausdrückliches `mode: state`.
- Der Griff lässt sich setzen, wenn `supported_features` Bit 4 (Position setzen) hat und `current_position` eine Zahl ist. Sonst zeigt das Cover seinen Zustand, kein Ziehen.
- Lamellen (Tilt), Schalter an den Enden und Cover-Gruppen werden nicht unterstützt.
- `animation: pulse` lässt den Griff beim Ziehen bei jedem Schritt aufploppen, in jedem Modus, nicht nur bei Covers (es läuft bei jeder Änderung des gezeigten Werts). Mit `slide` entfällt das.
- Bekannte Grenze: Die gezogene Position bleibt, bis das Cover eine Bewegung meldet. Bekommt das Cover vor dem Losfahren ein neues State-Objekt (zum Beispiel ein Attribut-Update), kann der Griff kurz auf die gemeldete Position zurückspringen.

## Stickshift

Details zu `stickshift:` (siehe [Modus state](modes.md#stickshift)):

- Konfigurationsschlüssel: `enabled`, `shape`, `point_size`, `point_opacity`, `active_color`, `gate`. Unbekannte Schlüssel werden mit Warnung ignoriert; ein ungültiges `shape` ist ein Fehler, wie bei `handle_shape`.
- Die Punkte entstehen zur Laufzeit aus den Zuständen, die die Karte verwendet (`states:`, sonst `options` / `hvac_modes`); Entity-Zustände erscheinen also ohne Konfiguration. Weniger als zwei Zustände zeigen keine Punkte.
- `tap_action`, `double_tap_action` und `hold_action` eines Zustands werden nur aus `states:` gelesen. Aus der Entity abgeleitete Zustände haben keine.
- Ein Zustandswechsel über einen Punkt, ein Ziehen oder eine Taste setzt erst den Zustand und führt danach die `tap_action` des neuen Zustands aus. Der Service-Aufruf des Zustandswechsels ändert sich dadurch nicht.
- Nicht unterstützt: Stickshift in den anderen Modi, mit `bar.attribute` auf der Haupt-Entity, mit einem Griff, der dem Zustand nicht folgt (`handle_position` außer `flex` wird auf `flex` zurückgesetzt).
- Bekannte Grenze: Die Punktgröße ist der einzige Schutz gegen Überlappen; ohne `length` hat die Bar ihre natürliche Breite und die Karte kann nicht warnen.

### Medientasten

Details zu den Medientasten (siehe [Modus state](modes.md#medientasten)):

- Werden zur Laufzeit aus `supported_features` eines `media_player` mit `stickshift` und ohne `states` abgeleitet. Bits: 16 vorheriger Titel, 32 nächster Titel, 1 Pause, 4096 Stopp, 16384 Abspielen. Tasten ohne ihr Bit werden nicht gezeichnet und nie aufgerufen.
- Die Taste-Werte `previous`, `stop`, `pause`, `play`, `next` sind intern. Ein konfigurierter Zustand mit so einem Wert ist ein gewöhnlicher Zustand.
- Aktive Taste aus dem Zustand des Players: `playing`, `buffering` = Abspielen; `paused` = Pause; `idle`, `standby`, `off`, `on` = Stopp; jeder andere Zustand = keine aktive Taste. Ein ausstehender Wert gewinnt wie sonst.
- Aktionspunkte (vorheriger, nächster Titel): kein ausstehender Wert, nie aktiv, `aria-label` ist ihr Name, beim Ziehen kein Rastpunkt. Loslassen des Griffs über ihnen führt den Service aus wie ein Tipp.
- Service: `media_player.<service>` mit `target.entity_id` der Karten-Entity, ohne `data`.
- Standard-Tipp der Tasten: `none`. Doppeltipp und Halten wirken nur auf dem aktiven Punkt, wie bei anderen Zuständen.
- Der Marker `momentary` entsteht nur zur Laufzeit; in YAML lässt er sich nicht setzen (wird ignoriert).

## Ladefluss

Details zum [Ladefluss](appearance.md#ladefluss):

- Schlüssel `bar.charging_entity`: Zeichenkette `domain.object_id`. Ungültige Werte, `stickshift` und Modi ohne Wert-Bar warnen und ergeben keinen Fluss.
- Zustände, ohne Groß-/Kleinschreibung und getrimmt: `on` und `charging` = Laden (Wurzelklasse `chg`), `discharging` = Entladen (`dchg`). Jeder andere Zustand, `unavailable` und eine fehlende Entity = keine Klasse.
- Die Klasse wird nur bei lesbarem Wert und sichtbarer Füllung gesetzt (leere Bar = keine Klasse). Eine Karte ohne die Option bekommt nie die Klassen.
- Das Band ist das `::before` der Füllung, bei `bar.segments` das der Segmentschicht; das CSS entsteht aus Konstanten in `src/ui/animations.js`. Kein Konfigurationswert erreicht das Stylesheet.
- Die Karte beobachtet die Lade-Entität: eine Zustandsänderung zeichnet die Bar neu.
- Die festen Zustandslisten sind die einzige Prüfung: ein Herstellerzustand außerhalb der Listen ist ruhig; eine konfigurierbare Liste gibt es nicht.

## Zielmarke und Griff ohne Form

Details zu [Zielmarke](appearance.md#zielmarke) und [Griff ohne Form](appearance.md#griff-ohne-form):

- Schlüssel von `target`: `entity`, `attribute`, `placement`, `position`, `color`, `size`. Unbekannte Schlüssel werden mit Warnung ignoriert.
- `target.placement`: `inside` (Standard), `outside` oder `center`. Jeder andere Wert ist ein Konfigurationsfehler. Bei `center` wird `target.position` ignoriert (Konsolenwarnung, wenn gesetzt).
- `target.position`: `start` / `end` und die Seitennamen der Ausrichtung, wie bei `scale.position`. Ein unbekannter Wert warnt und nimmt die Seite gegenüber der Skala.
- `target.size`: Zahl, begrenzt auf 6 bis 60 px. Standard: 1,5-fache Strichlänge.
- Der Zielwert wird wie der Bar-Wert gelesen: eine Zahl oder Text, der wie eine Zahl lesbar ist. Alles andere blendet die Marke aus.
- Die Karte beobachtet die Entity des Ziels: eine Änderung ihres Zustands oder Attributs zeichnet die Marke neu.
- `handle_shape` akzeptiert `none`; `stickshift.shape` nicht und meldet einen Fehler, wie bei einer ungültigen Form.
- `none` mit `stickshift` oder `handle_position: switch`: Warnung, Form zurück auf `round`. Bei `none` ist `drag` aus.

## Schwellenfarben und Track

- `thresholds` ist nicht mehr reserviert. `normalizeThresholds` (`src/core/config.js`) prüft Liste, Modus und `stickshift`, behält höchstens `MAX_THRESHOLDS` (20, `src/core/constants.js`) und sortiert nach `from` (stabil: bei gleichem `from` gewinnt der spätere Eintrag). Ein fehlendes `from` zählt als unten; dieser Eintrag gehört an den Anfang der Liste.
- `thresholdEntry(thresholds, value)` (`src/core/modes/value.js`): das zusammengeführte `{ color, textColor }` der Einträge bis zum Wert, ein vom Eintrag weggelassenes Feld kommt vom darunterliegenden; `null` ohne Treffer. `thresholdColor` ist dessen `color`. `buildView` setzt `color` und `textColor` daraus (nichts, wenn nicht verfügbar). `normalizeThresholdEntry` (`src/core/config.js`) liest `text_color` über `safeCss`; eine unsichere `color` verwirft den Eintrag.
- `_barTextColor` (`src/ui/slabton-card.js`): die `textColor` des Bar-Werts wie `_barColor`. `render.js` `updateView` setzt `--slabton-threshold-text` an der Wurzel oder entfernt sie. Die Kette in `styles.js`: explizite Variable (`--slabton-handle-label-color`, `--slabton-bar-text-color`), dann `--slabton-threshold-text`, dann `--slabton-text-color`. Nicht beim Griff-Text in der Bar.
- `thresholdColor(thresholds, value)` (`src/core/modes/value.js`): die Farbe des letzten Eintrags, dessen `from` auf oder unter dem Wert liegt, sonst `null`. `buildView` setzt `color` daraus; eine nicht verfügbare Ansicht hat keine.
- `_barColor` (`src/ui/slabton-card.js`): die Schwelle des Balkenwertes (`bar.valid`), wenn er lesbar ist, sonst die Ansichtsfarbe. Bar und Füllung lesen `--slabton-active-color` (`render.js` `updateView`). Der Griff nimmt die Schwellenfarbe nur im Modus `value`; sonst bleibt die Zustandsfarbe.
- `bar_track_from_fill`: `normalizeTrackFromFill` (`src/core/config.js`) schaltet die Option mit Warnung ab, wenn `bar_color`, `styles` `bar-color` oder `bar_state_color` gesetzt ist. Wurzelklasse `track-fill` (`render.js`); `styles.js` setzt `--slabton-bar-color` als `color-mix` mit `TRACK_FROM_FILL_PERCENT` (20) unter `@supports`. Die Karte setzt diese Variable selbst an der Wurzel, ein `--slabton-bar-color` von Host oder card-mod wird also überschrieben, solange die Option aktiv ist (vor 1.5.0 nicht dokumentiert; für eine feste Spur `bar_color` oder `styles: bar-color` nutzen, beide schalten die Option ab).
- `--slabton-header-gap`: kein Konfigurationsfeld, nur `styles:`-Variable (Standard 8px, `.root` `gap`). `.header` trägt `margin-bottom: calc(var(--slabton-header-gap, 8px) - 8px)`, damit ändert sich nur der Abstand Header→Inhalt; die übrigen Kinder von `.root` behalten 8px (ein Wert unter 8px zieht den Inhalt über den negativen Rand näher heran).
- `--slabton-handle-text-size`: `normalizeStyles` hängt an eine Zahl ohne Einheit `px` an. Wurzelklasse `ht-size` (setzt `render.js` nur, wenn `styles:` die Variable enthält): `handleTextSizeCss` (`src/ui/styles.js`) hebt die 45-%-Kappe auf und verankert bei `handle_shape: none` `.content` über `--slabton-e` am Griff-Kasten, mit `TEXT_END_GAP_PX` (12) abzüglich des Griff-Kasten-Abstands `--slabton-pad` zum Bar-Ende. Eine card-mod-Variable hebt die Kappe, bekommt aber keine Klasse, also keine Verankerung.
- Tests: `tests/core/config.test.js`, `tests/core/modes/value.test.js`, `tests/ui/card.test.js`, `tests/ui/styles.test.js`, `tests/ui/render.test.js`, `tests/ui/editor.test.js`.

## Verlauf

Details zum [Verlauf](appearance.md#verlauf):

- Konfiguration: `normalizeGradient` (`src/core/config.js`) liest eine Liste `{ value, color }` (value über `thresholdFrom`, color über `safeCss`), behält höchstens `MAX_GRADIENT_STOPS` (20, `src/core/constants.js`), sortiert nach `value` und braucht `MIN_GRADIENT_STOPS` (2) brauchbare Punkte. `normalizeBarGradient` sperrt ihn mit `stickshift` und ohne Modus `value` oder `bar.entity` (dieselbe Regel wie `thresholds`). Ergebnis ist `config.bar_gradient` (`null` ohne); eine Seite von `double:` hält ihn als `side.gradient` (`DOUBLE_SIDE_OPTIONS`, `deps.normalizeGradient`). `bar.gradient` steht in `DOUBLE_CONFLICT_BAR_KEYS`.
- Konflikte: `withGradientLook` schaltet `bar_state_color` und `bar_track_from_fill` mit Warnung ab und warnt einmal, dass `thresholds` dann nur Griff und Text färben; `withGradientSegments` setzt `bar_segments.on_color` mit Warnung auf `null`; `warnGradientConflicts` (`src/core/double.js`) warnt bei `thresholds` und `color` einer Seite. `thresholds` und `color` bleiben in der Konfiguration.
- Geometrie (`src/core/double.js`, rein): `gradientCss(stops, range, { direction, base, span })` setzt jeden Punkt auf `base + Anteil * span` der Linie (Anteil des Werts auf `min`..`max`, auf 0..1 begrenzt); `scaleDirection(horizontal, reversed)` gibt die Richtung steigender Werte; `doubleGradientLine(place, horizontal)` gibt die Linie einer Seite vom Nullpunkt zum äußeren Ende (`base` ist `from`, oder `1 - to` zur niedrigen Kante hin, `span` die Hälfte); `segmentGradientCss` gibt je Segment eine Hartstopp-Farbe, die Farbe des Verlaufs an der Segmentmitte (`color-mix(in srgb, ...)` zwischen den beiden Punkten darum), die Stopps als `calc(n * var(--slabton-seg-pitch) - var(--slabton-seg-gapx) / 2)`.
- DOM (`src/ui/render.js`): Wurzelklasse `grad`; `updateGradient` setzt bei jedem Update `--slabton-grad` an der Wurzel und `--slabton-seg-grad` an `.segs` (Bereich: `view.gradientRange` — `min` / `max` der Bar-Entity —, sonst `view.scaleRange`, sonst `config.min` / `config.max`). Eine Seite von `double:` bekommt die Klasse `d-grad` an ihrem `.d-fill` und `--slabton-d-grad` aus `updateDoubleGradient` (Bereich `side.min` / `side.max`).
- CSS (`src/ui/styles.js`): `.root.grad .fill` nimmt `--slabton-grad` (Rückfall: die alte Farbe); der Clip-Path der Füllung leistet die Bindung an den Wert. `.segs` legt `--slabton-seg-gapx` und `--slabton-seg-pitch` fest; `.root.grad .segs` legt die Aus-Farbe (bis zur Kante transparent) über `--slabton-seg-grad`, auch mit Ursprung. `.d-fill.d-grad` ist die ganze Bar, per `clip-path` auf die Spanne der Seite geschnitten (statt `left` / `right`); das runde äußere Ende von `bar_fill_rounded` ist ein `round` in diesem Clip.
- Grenzen: Konfiguriertes `min` / `max` gewinnt; ohne Angabe nutzt der Verlauf den Bereich der Entity (z. B. `input_number`), bei Seiten von `double:` das eigene `min` / `max` der Seite. Die Textfarbe in der Bar (`--slabton-fill-surface`) folgt der einfachen Füllfarbe, nicht dem Verlauf.
- Tests: `tests/core/config.test.js`, `tests/core/double.test.js`, `tests/ui/render.test.js`, `tests/ui/styles.test.js`.

## Doppelte Bar

Details zur [Doppelten Bar](appearance.md#doppelte-bar):

- `double`-Schlüssel: `zero`, `value_text`, `label_text`, `start`, `end`. Unbekannte Schlüssel werden mit Warnung ignoriert.
- `label_text` (Block): `side`, `align`, `gap`; eine Seite kennt `label_text` mit `template`, `side`, `align`, `gap` (`DOUBLE_LABEL_TEXT_OPTIONS`, `DOUBLE_SIDE_LABEL_TEXT_OPTIONS` in `src/core/constants.js`, Standardvorlage `DEFAULT_DOUBLE_LABEL_TEMPLATE` = `{name}`). `normalizeDouble` (`src/core/double.js`) behält die Block-Optionen als `label_align` / `label_gap` nur, wenn eine Seite eine Beschriftung hat; `value_text.position` ist dann standardmäßig `inside`. Die Seite der Beschriftung ist bei Wert-Text außen die andere Bar-Seite, sonst `value_text.side`; `withLabelSide` warnt, wenn Beschriftung und Wert-Text neben der Bar auf einer Seite überlappen. `doubleLabelSides` liefert die belegten Seiten, `_withDouble` (`src/ui/slabton-card.js`) reicht `labelText` an die Ansicht.
- Markup der Beschriftung: `render.js` `doubleMarksHtml` setzt je Beschriftung `span.d-text.d-lbl.lb-start|lb-end` mit `d-s|d-e`; `doubleLabelPlaces` setzt deren Platzierung. Beschriftungen haben kein `valign` (in der Review entfernt). Stage-Klassen `dl-start` / `dl-end` reservieren Platz (`doubleLabelCss`, `src/ui/styles.js`). CSS: `--slabton-double-label-gap` (Block) und `--slabton-double-label-<start|end>-gap`; `text.label_start` / `label_end` setzen `--slabton-double-label-<seite>-size|color|weight|opacity` (flache Bereiche, `DOUBLE_TEXT_AREAS`). `dbl-baseline` gilt nicht für Beschriftungen.
- Klick auf eine Beschriftung: `_bindDouble` bindet deren `.d-lbl > span` an die Aktionen der Seite, wie bei `.d-out`.
- Schlüssel: `value_text` kennt `position`, `side`, `gap`, `baseline`, `align`, `valign`. Eine Seite kennt `entity`, `attribute`, `name`, `min`, `max`, `scale`, `unit`, `decimals`, `color`, `thresholds`, `value_text` (`align`, `gap`, `template`), `tap_action`, `hold_action`, `double_tap_action`.
- `double.zero`: Zahl 1 bis 99, Standard 50. `value_text.position`: `inside` oder `outside`, `value_text.side`: `start` oder `end`, `value_text.align` und `value_text.valign`: `auto`, `start`, `center` oder `end` (Standard `auto`). Alles andere warnt und nimmt den Standard. `text_scale` ist entfernt und wird mit Warnung ignoriert; `doubleTextPlaces` (`src/ui/render.js`) macht aus den beiden Platzierungen `data-ax` (entlang der Bar) und `data-cx` (quer) an jedem Text.
- `double.value_text.gap`: Zahl 0 bis 40 (px), Standard 3 (`OUTSIDE_TEXT_GAP_PX`), begrenzt; wird als `--slabton-double-text-gap` geschrieben (ein Eintrag in `styles:` gewinnt). `double.<seite>.value_text.gap`: gleicher Bereich; `normalizeSide` (`src/core/double.js`) setzt den Schlüssel nur, wenn er angegeben ist, `buildVars` (`src/ui/styles.js`) schreibt `--slabton-double-<start|end>-text-gap` nur für eine solche Seite. CSS `doubleSideGap(key)` fällt auf die Block-Variable zurück; `doubleCss` nutzt sie für den Rand von `.d-out.d-s` / `.d-e`, `handleTextOutsideCss` nimmt für das Stage-Padding (`.root.dbl`) den größeren Seitenabstand, `outsideHandleTextPx` für die Kartenhöhe dasselbe Maximum. `double.value_text.baseline`: `baseline` (Standard) oder `center`, Root-Klasse `dbl-baseline` / `dbl-center`; das CSS verschiebt den kleineren Text um `(Platz - eigene Größe) * 0,84` (`TEXT_BASELINE_EM`, geschätzt), damit sich die Grundlinien treffen. `double.<seite>.value_text.align`: `auto`, `start`, `center`, `end` oder nicht gesetzt (dann gilt der Wert des Blocks); ein falscher Wert ist wie bei `double.value_text.align` ein Fehler.
- Ohne eigene `entity` nimmt eine `double:`-Karte den Modus `value` (`normalizeConfig`); ein ignorierter `double`-Block ohne Entity wirft `entity is required`. `handleExtra` und die Kartenhöhe ignorieren `handle_size` bei einer Double-Karte.
- Die `text:`-Bereiche `start` und `end` (`font_size`, `color`, `font_weight`, `opacity`) werden nur bei einer Double-Karte zu CSS-Variablen (`textVars`); `value` hat ebenfalls `font_weight` und `opacity`. `opacity`: `textOpacity` (`src/core/config.js`), Zahl 0 bis 1 oder `var(--name)`.
- `scale.labels`: `off`, `ends`, `zero`, `ends_zero`, `all` (`true` ist `ends`, `false` oder leer ist `off`); Label-Modell `{ index, text, zero?, optional?, bound?, tick? }` (`src/core/config.js`). `all` markiert jeden Strich außer den Enden und der Null als `optional`; `thinLabels` (`src/ui/render.js`) blendet nach gemessenem Layout aus, was nicht passt (Klasse `thin`, ein `ResizeObserver` in `src/ui/slabton-card.js` lässt es bei einer Größenänderung neu laufen, ohne Layout kein Lauf). Der Zusatzstrich bei 0 ist `.tick-zero` (`placeZeroTick`).
- Eine Seite braucht eine `entity`; `max` muss über `min` liegen (sonst gilt der Bereich 0 bis 100, mit Warnung); `attribute` muss ein einfacher Attributname sein (sonst Konfigurationsfehler).
- Nur in `mode: value`; andere Modi ignorieren `double` mit Warnung. Mit `double` werden die Optionen der einfachen Bar (Skala, `target`, `stickshift`, `states`, `switches`, `handle_zones`, `bar.entity`, `bar.attribute`, `bar.origin`, `bar.segments`, `bar.charging_entity`, `thresholds` der Karte) mit Warnung ignoriert.
- Die Karte beobachtet beide Seiten-Entities: Eine Änderung einer der beiden zeichnet die Bar neu.
- Touch-Fläche des Seiten-Textes: `.d-out > span` in `doubleCss` (`src/ui/styles.js`), gebunden in `_bindDouble` (`src/ui/slabton-card.js`) mit den Aktionen der Seite. `.d-text` behält `pointer-events: none`, der leere Streifen neben dem Text nimmt also keinen Tipp.
- Code: `src/core/double.js` (`normalizeDouble`, `measureSide`, `doubleGeometry`), Markup in `src/ui/render.js` (`.d-fill`, `.d-zero`, `.d-text`, `.d-hit`), Regeln in `doubleCss` (`src/ui/styles.js`).

## Wert-Text

- Modell: `value_text:` an einer einfachen Bar; `double.value_text:` und `double.<seite>.value_text:` bei `double:`. Schlüssel: siehe [Wert-Text](appearance.md#wert-text).
- `normalizeValueText` (`src/core/config.js`) bildet den Block auf die internen Felder ab, die Render, Styles und Interaktion lesen: `bar_text`, `bar_text_align|valign`, `handle_text_*`, `double.text_*`, Seite `text|text_align|text_gap`. Die internen Namen behalten die Schreibweise von 1.4.x.
- `LEGACY_VALUE_TEXT_KEYS` (`src/core/constants.js`) listet die flachen Schlüssel und ihre `value_text`-Option. Ein neuer Schlüssel gewinnt über den flachen; jeder gesetzte flache Schlüssel gibt einen Konsolenhinweis.
- `bar_text` wird ohne Hinweis als `value_text.template` gelesen. `src/core/templates.js` (Thermostat) nutzt es.
- `value_text.align` setzt den Bar-Text (Standard Mitte) und den festen Text neben der Bar (Standard Ende); ungesetzt behalten beide ihren Standard.
- Wertemengen: `side` `auto` nur bei einer einfachen Bar; `align` und `valign` `auto` nur bei `double`. Bei `double` zählen nur `template`, `align` und `valign`: `position`, `side`, `gap` und die Aktionen warnen und werden ignoriert.
- Bereiche `text:` `bar`, `button`, `handle_label` speisen `value`: `withLegacyTextAreas` (`src/core/config.js`) behält je Option einen Wert, Reihenfolge `value` > `handle_label` > `button` > `bar`. Verlustbehaftet, wenn mehrere gesetzt sind.
- Editor: keine Formularfelder für `value_text` oder `text` (`buildSchema` in `src/ui/editor.js`, nur Kernfelder). Schlüssel bleiben beim Speichern im Formular wie geschrieben.
- Tests: `tests/core/value-text.test.js`, `tests/core/config.test.js`, `tests/ui/editor.test.js`.

## Griff-Text-Abstand

- `value_text.gap` (1.4.x `handle_text_gap`, einfache Bar, `config.js`): Zahl 0 bis `MAX_TEXT_GAP_PX` (40, `constants.js`), Standard `OUTSIDE_TEXT_GAP_PX` (3), begrenzt. Eine Nicht-Zahl warnt und nimmt den Standard. Wird nur bei einem Wert ungleich 3 als `--slabton-handle-text-gap` geschrieben; ein Eintrag in `styles:` gewinnt.
- `outsideHandleTextPx` (`src/ui/styles.js`) liest denselben Wert für die Kartenhöhe.
- Mit `double:` wird der Schlüssel mit Konsolenwarnung ignoriert (`config.js`, die Prüfung nach dem `double`-Block).

## Visueller Editor

Details zum [Visuellen Editor](configuration.md#visueller-editor). Code: `src/ui/editor.js`.

- `buildSchema` liefert die Formularfelder, nur Kern: `entity`, `mode` (Sektion Erweitert), `name`, `icon`, `min` / `max` / `unit` (Modus `value`), `thickness`, `fill_color`, `scale` (Schalter, Label `editor.scale_enabled`). Traverse, rotary und rotifera haben eigene Formulare.
- `traverseSchema` (Modus `traverse`): `entity` (optional), `mode`, `handle_size`, `thickness`, `handle_shape`.
- `rotarySchema` (Modus `rotary`): `entity` (Pflicht, `select` / `input_select`), `mode`, `orientation`, `handle_size`, `thickness` (`dialFields`, mit `rotiferaSchema` geteilt). Alles andere nur in YAML.
- `valueFields` lässt `min`, `max` und `unit` weg, wenn der Block `bar:` denselben Schlüssel setzt (`bar:` gewinnt, `config.js`).
- `cleanConfig` entfernt nur oberste Schlüssel, die das Formular geleert hat (undefiniert, `null`, leerer Text). Verschachtelte Blöcke bleiben wie geschrieben.
- `formData` und `resolveScale`: der Schalter macht aus einer Map oder `true` ein `true`; an lässt eine vorhandene Map stehen, aus entfernt `scale`. Die Optionen der Map bleiben erhalten.
- `validationHints`: Hinweise zu `fill_color` (`safeCss`) und `scale.size` (über der Dicke oder unter `MIN_SCALE_SIZE`), nur als Text (`textContent`).
- Hinweis unter dem Formular: `docsUrl(lang)` (`/de/configuration/` bei Deutsch, sonst die EN-Seite), `target="_blank"`, `rel="noopener noreferrer"`; Texte `editor.more_options` und `editor.more_options_link`, nur bei Sprachwechsel neu geschrieben (`_noteLang`).
- Tests: `tests/ui/editor.test.js` (Kernfelder, keine Verluste bei YAML-Optionen), `tests/core/locales.test.js` (Schlüssel).

## Traverseshift

Details zum [Modus traverse](modes.md#modus-traverse):

- Konfiguration: `normalizeTraverse` (`src/core/traverse.js`) liest die Kartenoptionen und den Block `traverseshift:` (`arms`, `knob` sowie die Richtungen `up`, `right`, `down`, `left` mit `tap_action`, `hold_action`, `icon`, `text`, `name`). Unbekannte Schlüssel warnen und fallen weg. Vorgaben `handle_size` 60, `thickness` 30, `arm_length` 20 (`TRAVERSE_DEFAULTS`); `arm_length` ist auf 8 bis 120 begrenzt (`MIN_ARM_LENGTH`, `MAX_ARM_LENGTH`).
- `handle_shape` akzeptiert `round`, `square` und `oval`.
- `handle_effect` (`HANDLE_EFFECTS`, `src/core/constants.js`): `flat` (Standard) oder `raised`; ein unbekannter Wert ist ein Konfigurationsfehler. Geteilt mit Rotaryshift (siehe [Rotaryshift](#rotaryshift)).
- Schlüssel anderer Modi stehen in `UNUSED_KEYS` (`src/core/traverse.js`) und warnen einmal. Der Modus `traverse` wird früh in `config.js` gelesen (`TRAVERSE_DEPS`, kein Import-Zyklus).
- Geometrie: `crossSize` und `crossWidth` (`src/core/traverse.js`): Griff plus ein Arm auf jeder Seite; ein ovaler Griff ist `OVAL_RATIO` breiter (`knobWidth`).
- Halten: `holdModeOf` (`src/ui/traverse.js`) liefert `once` (mit `hold_action`), `repeat` (nur `tap_action`) oder `none`. `REPEAT_MS` 300 (`src/ui/interaction.js`), Aufleuchten `FIRE_MS` 350 (`src/ui/traverse.js`).
- Gesten: `createCrossInteraction` (`src/ui/interaction.js`), Richtung über die dominante Achse (`directionOf`), Schwelle `DRAG_THRESHOLD_PX`. Fenster- und Dokument-Listener bestehen nur während einer Geste (`watchPage`). `cancel()` bei Blur, `pagehide`, ausgeblendetem Tab (`visibilitychange`) und beim Entfernen aus der Seite (`_traverse?.cancel()` in `slabton-card.js`); dann läuft keine Aktion.
- DOM und CSS: `mountTraverse` (`src/ui/traverse.js`). Maße als Variablen `--tr-*` (`traverseVars`); Farben als `--slabton-*`; das `styles:` des Anwenders gewinnt zuletzt. Der Griff bewegt sich nur per `transform`; reduzierte Bewegung entfernt die Übergangsanimation.
- Sperre: `blocked` nur mit `config.entity` und ohne `allow_unavailable_actions` (`isUnavailable`, `util.js`); ein gesperrtes Kreuz führt keine Aktion aus und hält nichts.
- Sections-Raster: `traverseGridOptions` nimmt die Breite des Kreuzes, `traverseCardSize` die Höhe.
- Bekannte Grenzen: die Tastatur hat keine `hold_action`; das Touch-Verhalten (Ziehen gegen Seiten-Scroll, `touch-action: none` an Armen und Griff) ist nur auf einem echten Gerät geprüft.
- Tests: `tests/core/traverse.test.js`, `tests/ui/cross-interaction.test.js`, `tests/ui/traverseshift.test.js`; angepasst: `templates`, `template-picker`, `editor`.

## Rotaryshift

Details zum [Modus rotary](modes.md#modus-rotary):

- Konfiguration: `normalizeRotary` (`src/core/rotary.js`) liest die Kartenoptionen und den Block `rotaryshift:` (`direction`, `wrap`, `show`, `sign`, `labels`, `icons`, `dial_font_size`, `arm_font_size`, `sign_color`, `direct_select`) sowie `bar_length` und `handle_effect`. Unbekannte Schlüssel warnen und fallen weg. Vorgaben aus `ROTARY_SIZES` (`handle_size` 140, `thickness` 44, `arm_length` 110) und `BACK_ARM_PX` (30 für `back_arm_length`); `thickness` ist nie größer als `handle_size`.
- Entity: `ROTARY_DOMAINS` (`select`, `input_select`); eine andere Domain ist ein Konfigurationsfehler. `mode: rotary` muss ausdrücklich gesetzt sein; die Domain ergibt es nicht.
- Optionen: `optionsOf` (nicht leere Texte, höchstens `MAX_OPTIONS` = 8); `ignoredOptions` warnt einmal in `mountRotary` (`src/ui/rotary.js`).
- Schritte: `stepOption` (Umlauf, oder kein Schritt bei nur einer Option). Die gesendete Option steht für den Zustand, bis die Entity sie meldet, höchstens `PENDING_MS` (3000, `src/ui/rotary.js`).
- Zifferblatt: `dialAngle` verteilt die Optionen gleichmäßig auf 360°. Das Zifferblatt dreht (`--rt-rot`) auf dem kürzesten Weg zum langen Arm (`anchorOf`); beim Umlauf dreht es in dieselbe Richtung weiter. `.k-dial` trägt `aria-hidden="true"`; der Text von `.k-sr` im Griff mit `role="status"` nennt die aktive Option.
- Richtung: `armsOf` (`src/ui/rotary.js`) legt den langen Arm bei `direction: right` nach rechts (waagerecht) bzw. nach oben (senkrecht), bei `left` jeweils umgekehrt; das Zifferblatt dreht bei `right` in beiden Ausrichtungen im Uhrzeigersinn. `AXIS` behält seine Reihenfolge (Anfang = links / oben, Ende = rechts / unten), daher hängen DOM-Reihenfolge, `--rt-start` / `--rt-end` und die Geometrie von `preview` nicht von der Richtung ab.
- Icons aufrecht: ein Optionsicon (`ha-icon.o-i`) bekommt `--mark-rot` (Winkel seiner Marke, plus 180°, wenn es nach innen liest) und dreht sich in CSS um `--rt-rot` und `--mark-rot` zurück, auf derselben 320-ms-Kurve wie das Zifferblatt (`rotaryCss`). Der Pfeil der Markierung und die Texte drehen weiter mit dem Zifferblatt.
- Gesten: `createCrossInteraction` (`src/ui/interaction.js`) mit `onHandleTap` (`DOUBLE_TAP_MS` 280 in `src/ui/rotary.js`) und `onHandleHold` (`LONG_PRESS_MS` 500, dann `REPEAT_MS` 300). Der Gestencode ist mit Traverseshift geteilt; `onHandleTap` läuft nur, wenn der Griff nie eine Richtung erreichte.
- `bar_length`: `BAR_LENGTHS` (`auto`, `full`; `src/core/constants.js`). `normalizeBarLength` (`src/core/rotary.js`): `full` auf einem senkrechten Balken warnt und ergibt `auto`. `full` setzt nur CSS: Klasse `tr-full` plus `tr-full-right` oder `tr-full-left` (Seite des langen Arms) am `.tr`; die Breite ist `100%` mit `--tr-cross-w` als Minimum, der lange Arm wird zwischen Griff und Kartenrand gestreckt. Die Reichweite des Griffs (`reachOf`, `--rt-path-*`) bleibt bei `arm_length`; `rotaryWidth` und `rotaryGridOptions` behalten die Breite von `auto` als Minimum.
- Rand und Effekt (mit Traverseshift geteilt, `src/ui/traverse.js`): `.tr-edge` ist eine eigene Ebene über den Armen und unter dem Griff (die Arme liegen in einer Gruppe mit `--slabton-track-opacity`, die einen Rand dort dämpfen würde), Rand `var(--slabton-bar-border, none)`; der Griff nimmt `var(--slabton-handle-border, none)` (`box-sizing: border-box`). Beide kommen aus `styles:` (`bar-border`, `handle-border`), kein Konfigurationsschlüssel. `handle_effect: raised` setzt die Klasse `raised` am `.knob` (`raisedCss`): radialer Lichtfleck, innerer Schatten und Schlagschatten aus der Griff-Farbe per `color-mix`, flacher bei `.dragging` und `:active`; `--slabton-handle-shadow` gewinnt weiterhin. Reduzierte Bewegung entfernt die Übergänge.
- Sperre: `blocked`, wenn `isUnavailable` (`util.js`) ohne `allow_unavailable_actions` gilt oder keine Optionen da sind. Ein gesperrtes Wählrad führt keine Aktion aus.
- Direktwahl: `dialHit` (`src/core/rotary.js`, rein) bildet einen Punkt relativ zur Griffmitte, die Optionszahl, `spin` und die Drehung des Zifferblatts auf einen Optionsindex ab, oder `null` innerhalb von `directCenterRadius(size)` = max(22, 0.18 x size). Aktiv mit `direct_select` und `handle_size >= DIRECT_MIN_HANDLE_PX` (80). `onHandleTap` bekommt die Client-Koordinaten des Pointer-Downs. `handleTap` (`src/ui/rotary.js`) sendet eine Marke sofort und verwirft einen wartenden Tipp; der Sektor der aktiven Option schaltet wie die Mitte weiter. `SPIN_MS` (320, zugleich die CSS-Transition des Zifferblatts) nach einer Drehung tut ein Tipp außerhalb der Mitte nichts. Die Klasse `pick` am `.knob` gibt den Hand-Zeiger.
- Maße und CSS: `rotaryVars`, `rotaryGridOptions`, `rotaryCardSize`, `rotaryMarkup`, `dialMark`, `fillFrom`, `armsOf` und `anchorOf` liegen in `src/ui/rotary-view.js` (`src/ui/rotary.js` reicht die drei Maßfunktionen weiter). `rotaryVars` setzt die Variablen `--tr-*` des Kreuzes plus `--rt-start`, `--rt-end`, `--rt-path-*`. `rotaryCss` bleibt in `src/ui/rotary.js`. `gridOptionsForWidth(barWidth)` (`src/core/rotary.js`) ist das eine Sections-Raster eines Wählrads, genutzt von rotary und rotifera.
- Füllung: `fillFrom(config, sideways)` läuft vom Rand des runden Griffs (in Ruhe trifft der Arm den Kreis) bei seitlichem Versatz stufenlos zur Ecke der Kreuzung (`thickness / 2 - 1`), voll dort bei `thickness / 2`. Ruhezustand und `rotary` unverändert.
- Editor: `rotarySchema` in `src/ui/editor.js`; Kachel `rotaryshift` in `src/core/templates.js` (Domains `select`, `input_select`).
- Tests: `tests/core/rotary.test.js`, `tests/ui/rotaryshift.test.js`; geändert: `tests/core/templates.test.js`, `tests/ui/template-picker.test.js`, `tests/ui/editor.test.js`.
- `levels`, `start_level`, `level_arm_length`, `level_wrap`, `level_direction`, `level_arm_side`, `level_ring`, `level_values`, `level_dots` und `level_dots_side` bei `mode: rotary` werden mit Warnung ignoriert (`ROTIFERA_ONLY_KEYS`, `src/core/rotary.js`).
- Bekannte Grenzen: lange Texte auf dem Zifferblatt werden bis 9 px verkleinert und dann am Rand abgeschnitten. Das Touch-Verhalten (Ziehen gegen Seiten-Scroll) ist nur auf einem echten Gerät geprüft, wie bei Traverseshift.

## Rotiferashift

Details zum [Modus rotifera](modes.md#modus-rotifera):

- Konfiguration: `normalizeRotifera` (`src/core/rotifera.js`) liest `levels` (2 bis `MAX_LEVELS` = 10; mehr werden mit Warnung verworfen), `start_level` (`normalizeStartLevel`: ganze Zahl im Bereich, sonst 0 mit Warnung), `remember_level` (`normalizeRememberLevel`, siehe [Gemerkte Ebene](#gemerkte-ebene)), `level_wrap`, `level_direction` (`ltr`, `rtl`), `level_arm_side` (`start`, `end`), `level_ring` (`follow`, `fixed`), `level_values` (`show`, `hide`), `level_arm_length` und `back_arm_length` (beide Standard `LEVEL_ARM_PX` = 40, Grenzen `MIN_ARM_LENGTH` / `MAX_ARM_LENGTH`, mit Traverseshift geteilt; `level_arm_length` ist mindestens `MIN_LEVEL_ARM_PX` = 16, ein kleinerer Wert warnt und wird angehoben) und den Block `rotiferashift:` (`BLOCK_KEYS`, gelesen von `normalizeBlock` wie bei rotary). Enum-Werte prüfen `pickEnum` / `pickOrWarn`. Die Karte hat `entity: null`; jede Ebene hat ihre eigene, geprüft mit `checkEntity` und `ROTARY_DOMAINS`.
- Ebenen-Schlüssel: `name`, `icon`, `entity`, `show`, `labels`, `icons`, `hold_action`, `states` (`LEVEL_KEYS`); andere warnen. Regeln: [Regeln (states)](#regeln-states).
- Enden (2.1.0): ein Querarm, der über die erste oder letzte Ebene führt, wird nicht gezeichnet, samt seiner Rille und der Eckrundung auf dieser Seite; der Arm der aktiven Ebene bleibt, gedimmt. Vor 2.1.0 blieb der Arm dieser Seite gedimmt. `color`, `level_dots` und `level_dots_side` sind entfernt und warnen (die Farben sind `--slabton-ring-color-1..4`, gesetzt in `styles:`). `hold_action` mit `toggle` / `more-info` ohne Entity bekommt die Entity der Ebene (`levelAction`). `UNUSED_KEYS` auf Kartenebene listet die Rotary-Schlüssel sowie `entity`, `hold_action`, `rotaryshift`, `labels`, `icons`, `show`, `sign`.
- Ebenen-Zustand: eine Closure-Variable von `mountRotary` (`src/ui/rotary.js`), nicht gespeichert. `CROSS_AXIS` ordnet der Ausrichtung die Armrichtungen zu (`previous`, `next`): waagerecht unten / oben, senkrecht links / rechts. `level_wrap` entscheidet an den Enden (ohne Umlauf: der Arm ist gedimmt und löst nichts aus).
- Ring: `ringLayout` (`src/core/rotifera.js`) liefert Radius und die zehn Plätze; Ebene *i* sitzt zu Beginn auf Platz *i*. Der Ring dreht als ein Stück in einer Gruppe `.rf-spin` (Web Animations, 320 ms; aus bei reduzierter Bewegung); die Querarme liegen darüber in der Maske `.rf-under`. `ringTurn` zählt die Drehungen, `spinRing` und `pickLevel` (`src/ui/rotary.js`) drehen den Ring und wählen den Platz einer Ebene. `renderRing` und `renderCross` zeichnen ihn. `level_ring: fixed` hält den Ring an der Ruhelage des Griffs, statt mit ihm zu wandern (`--rt-kx`, `--rt-ky`).
- Ring-Markup und Text (`src/ui/rotifera.js`): `ringHtml` und `crossPiecesHtml` bauen das Markup nur aus Zahlen, IDs und Enum-Klassen; Namen und Icons kommen per `textContent` und `setAttribute`. Ring-Text ist ein SVG-`textPath` auf dem Bogen (untere Hälfte gegenläufig, damit er aufrecht liest); `fitRingText` kürzt ihn auf den Platz, mit Toleranz 0,01 px.
- Farbe: vier Gruppen, `--slabton-ring-color-1` (Ebenen 1 bis 3), `-2` (4, 5), `-3` (6 bis 8), `-4` (9, 10); sie drehen mit den Ebenen. Trenner `--slabton-ring-separator-color` (1 px), Band und Trenner drehen mit dem Ring.
- Wert-Arme (`level_values: show`): je inaktive Ebene mit Wert ein Arm außen an ihrem Platz, mit `--slabton-petal-*`.
- Ebenenwechsel verwirft den offenen Schritt und den Tipp-Timer, baut das Zifferblatt neu (`faceKey`), lässt den Armtext mit `arrive` einblenden; der Screenreader-Text (`.k-sr`) nennt Ebene und Option. Der Wechsel ist auch bei gesperrter Entity erlaubt.
- Entfernt in 2.0.0: die Halbkreis-Markierungen (`levelDotLayout`, `bandPath`, `levelMarkPx`, `LEVEL_DOTS`, `LEVELS_PER_QUARTER` und die Konstanten `LEVEL_DOT_*` / `LEVEL_BAND_*`) sowie `level_dots` / `level_dots_side`. Der Ring ersetzt sie.
- Markup und CSS: `src/ui/rotifera.js` (`crossPiecesHtml`, `ringHtml`, `rotiferaCss`, `rotiferaGridOptions` = `gridOptionsForWidth(rotiferaWidth(config))`). Ausfahren der Querarme: `.pc-x` / `.k-path-x` mit 160 ms, nicht bei reduzierter Bewegung; `rf-ready` nach dem ersten Paint. Querarme bekommen beim Hover keine Tönung.
- Langarm-Text und Querarm-Icons (rotary und rotifera, gleicher Code): die Icon-Box je Arm ist quadratisch, so dick wie der Arm, am äußeren Ende (`--rt-end-box` = 2 x `--rt-icon-in`; Icon-Mitte `--rt-icon-in` vom Ende, Standard eine halbe Dicke, überschreibbar mit der `styles:`-Variable `--slabton-arm-icon-inset`; das Textende nutzt `--slabton-arm-text-inset`). `fitArmText` (`src/ui/rotary.js`) endet den Langarm-Text `--rt-text-end` (Standard eine halbe Dicke) vor dem Ende; passt er nicht, setzt es `.wide` (Padding bis zum Griffrand), dann `.tight` (6 px vom Ende). Gemessen wird beim Einhängen, pro Animationsframe, bei Update und bei einer Größenänderung der Karte: ein `ResizeObserver` an der Wurzel, von `cancel()` und `destroy()` getrennt, von `resume()` (aus `connectedCallback`) wieder beobachtet. Der Beobachter reagiert nur auf eine geänderte Größe, daher schleift der Klassenwechsel nicht.
- Breite und Höhe: `rotiferaWidth` / `rotiferaHeight` (`src/core/rotifera.js`) fügen den Platz von Ring und Wert-Armen um das Kreuz hinzu (Polster `rotiferaPad`, auch von `.tr-pad` in `src/ui/rotary-view.js` genutzt); `src/ui/rotary.js` (`rotaryCardSize`) nutzt `rotiferaHeight`.
- Verteilung: `MODE.ROTIFERA` (`src/core/constants.js`), die Moduswahl in `config.js`, `isCrossMode` / `isDialMode` in `slabton-card.js`; die Entity-Liste für `hass`-Updates enthält alle Ebenen-Entities.
- Editor: `rotiferaSchema` in `src/ui/editor.js` (ohne `entity`): Modus (Erweitert), `orientation`, `handle_size`, `thickness` und das Auswahlfeld `level_values` (Beschriftung `editor.level_values`; `editor.level_dots` ist entfernt). Die `level_*`-Optionen außer `level_values` nur in YAML. Kachel `rotiferashift` in `src/core/templates.js`.
- Tests: `tests/core/rotifera.test.js`, `tests/ui/rotifera.test.js`; geändert: `tests/core/rotary.test.js`, `tests/core/templates.test.js`, `tests/ui/template-picker.test.js`.
- Bekannte Grenzen: `allow_unavailable_actions` ist für diesen Modus in dieser Version nicht geprüft; das Touch-Verhalten von Ring und Querarmen nur auf einem echten Gerät. Die aktive Ebene und die Ebene auf dem gegenüberliegenden Querarm haben keinen Wert-Arm. Namen am Ring werden bei kleinem Griff gekürzt (`handle_size` 56 bis 100), lange Werte auf den Wert-Armen ebenfalls. Der aktive Querarm ist am Ende der Ebenen gedimmt. Eine Regel-Icon (`states:`) erreicht nur den Ringplatz, nicht die Querarme. Die Breite des Bands ist die Block-Option `ring_width` (`ringWidth` in `src/core/rotifera.js`, 26 bis 48 px, Config `ring_band`), keine CSS-Variable: Layout und Kartengröße werden daraus berechnet.

## Planumshift

Details zum [Modus planum](modes.md#modus-planum):

- Konfiguration: `normalizePlanum` (`src/core/planum.js`, aufgerufen von `normalizeConfig` in `config.js`) liest `levels` (`MIN_LEVELS` 2 bis `MAX_PLANUM_LEVELS` = `MAX_OPTIONS` 8; mehr werden mit Warnung verworfen), `start_level` (`normalizeStartLevel`), `remember_level` (siehe [Gemerkte Ebene](#gemerkte-ebene)), `level_ring` (`follow`, `fixed`), `back_arm_length` und den Block `planumshift:` (`BLOCK_KEYS`, `normalizeBlock`; `ring_width` über `ringWidth`, 26 bis 48 px, Config `ring_band`). Die Karte hat `entity: null`. `center_icon` entfiel in 2.1.0: `REMOVED_KEYS` warnt „center_icon was removed in 2.1.0 ... and was ignored“, gleich welcher Wert, und die Config hat keinen solchen Schlüssel.
- Ebenen und Elemente: eine Ebene hat `name`, `icon`, `color`, `hold_action`, `items`, `states` (`LEVEL_KEYS`; `ITEM_PLACES` = 10 Plätze, `null` = leer). Ein Element hat `entity` oder `entities` (`ITEM_KEYS`, `MAX_ITEM_ENTITIES` = 20), `name`, `icon`, `icon_off`, `tap_action`, `color`, `states`.
- Regeln und Badge: `itemRule`, `levelBadge`, `levelColor` und `levelIcon` in `src/core/planum.js`, `levelRule` in `src/core/rotifera.js`; siehe [Regeln (states)](#regeln-states). Farbreihenfolge: Regel am Element, `color` am Element, Regel an der Ebene, `color` der Ebene. Unbekannte Schlüssel warnen. `kind` ist `switch`, wenn alle Entitäten in `SWITCH_DOMAINS` liegen (`switch`, `input_boolean`, `light`), sonst `display`.
- Reine Logik (`src/core/planum.js`): `statusOf` (an, aus, gemischt, nicht verfügbar), `itemView`, `itemActions` (ein Schalter tippt `homeassistant.turn_on` / `turn_off` auf seinen brauchbaren Entitäten, sonst More-info; Halten ist More-info), `expectedStatus` für den erwarteten Zustand. `PENDING_MS` = 3000.
- Wählrad: `ui/rotary.js` nimmt die Planum-Quellen (`planumSources`; die Optionen sind die Texte `"0"` bis `"n-1"` der Ebenen, `planumOptions`); `selectLevel` sendet nichts und ruft `items.setLevel`. `current()` liefert in diesem Modus die aktive Ebene.
- Fächer (2.1.0): `fanPath(angle, count)` (`src/core/planum.js`, rein) liefert den Pfad eines Stücks in einem Kasten von 100 Einheiten (der Griff) um die Mitte: Radien `FAN_INNER` 0,055 und `FAN_OUTER` 0,115 des Griffs, Breite 360° / `count` abzüglich `FAN_GAP_DEG` (5°), `angle` im Uhrzeigersinn ab oben. `rotaryMarkup` schreibt `svg.k-fan` (`viewBox="-50 -50 100 100"`, nur planum, nach `.k-dial`); `paintBadges` (`src/ui/rotary.js`) baut je Ebene einen `path` mit `angle = -spin * dialAngle(index, count)` (dort, wo `dialMark` die Marke setzt) und setzt `hidden` und `--bd` je Ebene aus `levelBadge`. `.k-fan` dreht mit `--rt-rot` auf derselben Kurve wie `.k-dial` (`rotaryCss`); das Aussehen ist `.k-fan path` in `planumCss` (Füllung `--bd`, sonst `--slabton-badge-color`, sonst `--error-color`; Linie `#fff` 0,5 px, `non-scaling-stroke`). In keinem Shift-Modus steht ein Karten-Icon in der Griffmitte (`.k-sign` entfällt; der Punkt `.k-axis` zeigt sich immer).
- Ring: `planumRing` (`halfRingGeometry` in `src/core/ring.js`, mit Rotiferashift geteilt), `placeAngles` mit `RING_TURN` (waagerecht 0, senkrecht 270). Markup `planumRingHtml` und CSS `planumCss` (`src/ui/planum.js`); die Elemente zeichnet dort `mountPlanumItems`, Aktionen laufen über `host.run`. Namen und Icons gehen per `textContent` und `setAttribute` ins DOM.
- Größe: `planumPad` (`ringPad`), `planumWidth`, `planumHeight` (`src/core/planum.js`) speisen `rotary-view.js` (`rotaryCardSize`, `rotaryGridOptions`, `padStyle`, `rotaryMarkup`).
- Verteilung: `MODE.PLANUM` (`src/core/constants.js`), `SHIFT_MODES` in `config.js`. Editor: `planumSchema` in `src/ui/editor.js` (Modus, `dialFields`). Kachel `planumshift` in `src/core/templates.js`, Texte `editor.template.planumshift` und `_desc` in den Locales.
- Tests: `tests/core/ring.test.js`, `tests/core/planum.test.js`, `tests/ui/planumshift.test.js`; geändert: `tests/core/templates.test.js`, `tests/ui/template-picker.test.js`.
- Bekannte Grenzen: kein `allow_unavailable_actions` (keine Karten-Entity). `unknown` zählt als aus, nicht grau, absichtlich (Taster-artige Entitäten stehen auf `unknown`). `level_arm_length` wirkt nicht. Das Touch-Verhalten des Rings ist nur auf einem echten Gerät geprüft. Regel-Animationen laufen nur auf dem Segment, das Icon bleibt still. Eine passende Regel verdeckt die sofortige Tipp-Rückmeldung, bis Home Assistant den neuen Zustand meldet.

## Orbisshift

Details zum [Modus orbis](modes.md#modus-orbis):

- Konfiguration: `normalizeOrbis` (`src/core/orbis.js`, aufgerufen von `normalizeConfig` in `config.js`) braucht eine `entity` aus `select` / `input_select` und liest den Block `orbis:` (`BLOCK_KEYS`: `direction` aus `ORBIS_DIRECTIONS`, `show`, `labels`, `icons`, `states`, `ring_width` über `ringWidth`, Config `ring_band`, `sign_color`). Der Block hat einen eigenen Leser. Optionen der anderen Shift-Modi warnen einmal (`UNUSED_KEYS`, `warnUnusedKeys`). `handle_size` ist standardmäßig `ORBIS_HANDLE_SIZE` (100), der Griff ist immer rund.
- States: `orbis.states` ist eine Map `option -> { color, icon, animation, rules, hold_action }` (`normalizeStates`; `animation` aus `RULE_ANIMATIONS`; `rules` über `normalizeRules`). Halten des Griffs führt `orbisHoldAction` aus: die Aktion der gezeigten Option, sonst `hold_action` der Karte, sonst More-Info. `orbisEntities` nennt das Select und die Entitäten der Regeln fürs Neuzeichnen. `orbis.states` wird mit `Object.hasOwn` gelesen, eine Option namens `constructor` oder `__proto__` nimmt also nichts vom Prototyp. `optionView` liefert je Option `label`, `icon`, `text`, `color`, `animation`; das `icon` des States gewinnt gegen `orbis.icons`.
- Optionen: `orbisOptions` (nicht leere Strings, höchstens `ORBIS_PLACES` = 12), `ignoredOrbisOptions`, `placeOptions` (12 Plätze, `null` für einen Platz ohne Option; er wird nicht gezeichnet), `orbisPlaceCount` (Zahl der Optionen, mindestens 1: die gezeichneten Plätze), `nextOption` / `previousOption` (`stepOption` mit Umlauf), `placeAngle(slot, direction, count)` (`360 / count` Grad je Platz, je Richtung), `turnTo` (nächster Winkel der LED, behält die Richtung eines Schritts). `PENDING_MS` = 3000.
- Ring: `fullRingGeometry`, `fullRingSectors` und `sectorPath` in `src/core/ring.js`: `FULL_RING_PLACES` Plätze zu 30°, der erste oben, im Uhrzeigersinn; der Ring wächst, bis einer von zwölf Plätzen am Bogen `RING_PLACE_MIN_PX` (24) breit ist. `orbisRing` und `orbisDiameter` (`src/core/orbis.js`) liefern die Größe, immer die von zwölf Plätzen; `orbisCardSize` und `orbisGridOptions` speisen `getCardSize` und `getGridOptions`.
- Voller Kreis (2.2.0): die Plätze teilen sich den ganzen Kreis. `orbisRingFor(config, count)` (`fullRingForCount` in `src/core/ring.js`) behält Radius und Band von `orbisRing` und setzt `step` = 360° / `count` und die Winkel der Plätze (`count` unter 1 zählt als 1). `sectorPath` zeichnet einen Sektor von 360° (eine Option) als zwei gegenläufige Kreise (die Mitte bleibt offen) und setzt ab 180° das Large-Arc-Flag (zwei Optionen: Halbringe). Das Markup hält zwölf Plätze (`.ob-seg`, `.ob-ph`); `layout(count)` in `createView` (`src/ui/orbis.js`) zeichnet die ersten `count` davon neu, wenn sich die Zahl der Optionen ändert (`d` des Segments, `--ob-a`, `href` des Textpfads) und gibt den übrigen die Klasse `ob-off` (`display: none`). Ohne Optionen ist der Ring ein blasser, geschlossener Platz (`ob-empty`), die Karte bleibt gesperrt. LED, Textpfad (über 90° und unter 270° der Pfad `-f`) und Textplatz folgen der Zahl.
- UI: `src/ui/orbis.js` (`orbisCss`, `orbisMarkup`, `mountOrbis`, `orbisVars`), eingehängt von `_setCross` in `slabton-card.js` wie die anderen Shift-Modi. Ein Platz ist ein SVG-Pfad `.ob-seg` mit seinem Halter `.ob-ph` (Icon oder Text); der Pfad nimmt die Interaktion von `createInteraction` (Tipp), der Halter nimmt keine Zeigerereignisse. Ein Tipp auf einen Platz verwirft einen Griff-Tipp, der noch auf den zweiten wartet. Der Griff ist ein `.knob` (`knobClass`) mit dem Punkt `.k-axis` und der LED `.k-led` in `.k-hand`, gedreht über `--ob-led`; ein Doppeltipp auf den Griff geht zurück. Texte der Anwender gehen mit `textContent` / `setAttribute` hinein.
- Ringtext (2.2.0): wie beim Rotiferashift ein SVG-`textPath` auf dem Bogen des Rings. `orbisMarkup` schreibt zwei Pfade in den Ring (`#<id>-n` im Uhrzeigersinn, `#<id>-f` dagegen, aus `textPath` in `src/ui/ring.js`, mit `src/ui/rotifera.js` geteilt; `<id>` ist `ob<n>`, auch `data-ring` von `.ob`) und je Halter `svg.ob-t > text.ob-tx > textPath`; der Halter dreht um `--ob-a`, der Text liegt also auf dem Bogen oben in seinem Rahmen. Ein Platz mit einem Winkel über 90° und unter 270° (bei zwölf Optionen Plätze 4 bis 8, in beiden Richtungen) nimmt den Pfad `-f`, sein Text liest also aufrecht; die Plätze bei 90° und 270° lesen senkrecht. Das Icon `.ob-ic` dreht um `--ob-a` zurück. Die Klasse `ob-icon` am Halter blendet den Text eines Platzes mit Icon aus. Platz: `orbisTextWidth(config, count)` (`src/core/orbis.js`) = der Bogen eines Platzes auf der Mitte des Bands (`radius * min(step, 2 * TEXT_ARC_HALF_DEG)`, also höchstens die 80° des Textpfads, `src/core/ring.js`) abzüglich `TEXT_MARGIN_PX` (4); `fitRingText` passt den Text daran an (mindestens 7 px, dann Auslassungspunkte). Die Schriftgröße ist `min(var(--slabton-ring-font-size, <angepasst>px), <angepasst>px)`.
- Verteilung: `MODE.ORBIS` (`src/core/constants.js`), `SHIFT_MODES` in `config.js`. Editor: `orbisSchema` in `src/ui/editor.js` (Entität, Modus, `handle_size`, `orbis.direction`). Kachel `orbis` in `src/core/templates.js`, Texte `editor.template.orbis` und `_desc`, `editor.orbis`, `editor.orbis_direction` und `orbis.handle` in den Locales.
- Tests: `tests/core/orbis.test.js`, `tests/core/ring.test.js`, `tests/ui/orbis.test.js`; geändert: `tests/core/templates.test.js`, `tests/ui/template-picker.test.js`, `tests/ui/editor.test.js`.
- Halo und Stups (2.3.0): der Punkt in der Mitte des Griffs (`.k-axis`) hat den dunklen Halo-Ring des Rotaryshift. Ein Tipp auf einen Platz (auch Enter oder Leertaste auf einem fokussierten Platz) stupst den Griff zu ihm hin: 12 % des Griffs und zurück, zusammen etwa 260 ms (`NUDGE_SHARE`, `NUDGE_MS`, `src/ui/orbis.js`). Der aktive Platz stupst auch, sendet aber nichts. Tipp, Doppeltipp oder Halten auf den Griff, eine Änderung von außen und eine gesperrte Karte stupsen nicht. Reduzierte Bewegung schaltet den Stups ab.
- Bekannte Grenzen: das Touch-Verhalten des Rings ist nur auf einem echten Gerät geprüft. Ein Select mit doppelten Optionen zeigt denselben Text auf zwei Plätzen und leuchtet beide.

## Regeln (states)

Details zu `states:` an Planumshift-Elementen und -Ebenen sowie an Rotiferashift-Ebenen und zu `orbis.states.<option>.rules` (siehe [Modus planum](modes.md#modus-planum), [Modus rotifera](modes.md#modus-rotifera) und [Modus orbis](modes.md#modus-orbis)). Code: `src/core/rules.js` (`normalizeRules`, `matchRule`, `ruleEntities`, rein).

- Eine Regel hat genau eines von `value` und `from`. `value` vergleicht den Text des Zustands (YAML `on` / `off` als „on“ / „off“, Zahlen als ihr Text). `from` braucht einen numerischen Zustand auf oder über der Zahl; `unavailable`, `unknown` und ein leerer Zustand passen nie.
- `attribute` (braucht `entity`): die Regel liest dieses Attribut ihrer Entität statt des Zustands; Zahlen und Wahrheitswerte vergleichen wie ein Zustand (`true` / `false` als „on“ / „off“).
- Eine Orbis-Regel kennt `color`, `icon`, `animation`, braucht `entity` und gilt, solange ihre Option aktiv ist.
- Schlüssel: `entity`, `attribute`, `value` oder `from`, `color`, `icon`, `animation` (`pulse` oder `blink`), `badge` (Boolean, nur Elemente). Andere warnen. Keine Templates, nichts wird ausgewertet.
- Wirkung je Platz: ein Planumshift-Element nimmt `color`, `icon`, `animation`, `badge`; eine Planumshift-Ebene nimmt `color` und `icon` und braucht eine eigene `entity`; eine Rotiferashift-Ebene nimmt `color`, `icon`, `animation`, `entity` optional (Standard: das Select der Ebene). Eine Wirkung, die der Platz nicht kennt, warnt.
- Die erste passende Regel gewinnt und liefert alle ihre Wirkungen. Nur eine Planumshift-Ebene sucht jede Wirkung einzeln, dort verdecken sich eine Icon-Regel und eine Farb-Regel nicht. Die Reihenfolge zählt: höhere Schwellen zuerst. Höchstens 10 Regeln je Liste; mehr warnen und fallen weg.
- Ohne `entity` liest der `value` eines Elements seinen Status (`on`, `off`, `mixed`, `unavailable` bei einer Gruppe; sonst den Zustand der Entität), sein `from` die erste Entität.
- `color` muss eine einfache CSS-Farbe sein (`safeCss`); ein anderer Wert warnt und wird ignoriert. Die Farbe einer Regel füllt das Segment voll; eine feste Farbe ändert nur den Farbton (an voll, aus blass, gemischt halb).
- `animation` steht bei reduzierter Bewegung still; Farbe und Badge bleiben. Entitäten der Regeln werden beobachtet: eine Änderung zeichnet die Karte neu.
- `badge: true` an einem Element: das Fächerstück der Ebene (siehe [Planumshift](#planumshift)) nimmt die Farbe des ersten solchen Elements in der Reihenfolge der Plätze (`levelBadge`). Ein Stück je Ebene, auch für die aktive Ebene; bis zu acht.

## Hover-Text

- Stellen, die nur ein Icon zeigen, bekommen einen nativen Tooltip: `title`, bei Ringplätzen ein SVG-`<title>`. Der Text lautet „Name: Zustand“; den Zustand formatiert Home Assistant in der Sprache des Benutzers (`hass.formatEntityState`), Rückfall ist der rohe Zustand.
- Wo: Marken am Wählrad (rotary, rotifera, Planumshift-Ebenen), Ringplätze (Planumshift-Elemente), Traverseshift-Arme, Stickshift-Punkte, Medientasten. Eine Stelle mit sichtbarem Text bekommt keinen. Ein Aktionselement ohne Entität zeigt nur seinen Namen.
- Eine Funktion setzt ihn (`setHint` und `hintText`, `src/ui/hint.js`), nur mit `textContent` und `setAttribute`. Touch zeigt keinen Tooltip.

## Gemerkte Ebene

Details zu `remember_level` (siehe [Modus planum](modes.md#modus-planum) und [Modus rotifera](modes.md#modus-rotifera)). Code: `src/core/remember.js`.

- Gespeichert in `localStorage` je Browser. Der Schlüssel besteht aus Modus und Ebenennamen: gleich eingerichtete Karten teilen die Ebene, umbenannte Ebenen fangen von vorn an.
- Ein gespeicherter Wert muss eine ganze Zahl unter der Zahl der Ebenen sein; sonst, oder bei gesperrtem Speicher, gilt `start_level`.
- Nur die Ebene wird gespeichert. Keine Entität wird geändert und kein Helfer in Home Assistant angelegt.

## Entwicklung

```bash
npm install
npm run lint
npm test
npm run build
```

`dist/slabton.js` ist die einzige Release-Datei. `npm run check-version` vergleicht
`package.json` und `src/version.js`.

Aufbau: `src/core/` greift nicht auf das DOM zu (Konfiguration, Konstanten, Zeit, Platzhalter, i18n, Puls
und die Modi in `modes/`). `src/ui/` enthält Karte, Render, Styles, Interaktion, Editor und Animationen.
`core` importiert nie aus `ui`. Die Tests spiegeln den Aufbau in `tests/core` und `tests/ui`.

Die Texte liegen in `src/core/locales/<Sprache>.json`. Neue Sprache: `en.json` kopieren, die Werte übersetzen,
Schlüssel und `{Platzhalter}` behalten und die Datei in `src/core/i18n.js` eintragen.
`tests/core/locales.test.js` prüft, dass jede Sprache dieselben Schlüssel und Platzhalter wie Englisch hat.

## Roadmap

Geplant als eigene Folgevorgänge: Zähler durch Ziehen setzen;
Lock der ganzen Karte; Kreis und 3/4-Kreis; mehrere Bars und Griffe; Select-Dropdown; Stunden- und Minutenzeiger auf der Skala; andere Kalender.
