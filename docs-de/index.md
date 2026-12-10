---
title: slABton
---

# ![slABton](/assets/heading-light.svg#only-light)![slABton](/assets/heading-dark.svg#only-dark)

[![CI](https://github.com/arboeh/slABton/actions/workflows/ci.yml/badge.svg)](https://github.com/arboeh/slABton/actions/workflows/ci.yml)
[![CodeQL](https://github.com/arboeh/slABton/actions/workflows/dynamic/github-code-scanning/codeql/badge.svg)](https://github.com/arboeh/slABton/security/code-scanning)
[![codecov](https://codecov.io/gh/arboeh/slABton/graph/badge.svg)](https://codecov.io/gh/arboeh/slABton)
[![HACS](https://github.com/arboeh/slABton/actions/workflows/hacs.yml/badge.svg)](https://github.com/arboeh/slABton/actions/workflows/hacs.yml)
[![Release](https://img.shields.io/github/v/release/arboeh/slABton)](https://github.com/arboeh/slABton/releases)
[![Lizenz: MPL 2.0](https://img.shields.io/badge/license-MPL%202.0-blue.svg)](https://github.com/arboeh/slABton/blob/main/LICENSE)

Slider-Button-Bar-Karte für Home Assistant: eine Bar mit verschiebbarem Griff-Button.
Mehrere Zustände schalten, per Swipe sperren / entsperren oder einen Wert anzeigen.

<video autoplay loop muted playsinline poster="/assets/promo/slabton-promo-poster.png" style="width: 100%; border-radius: 8px; margin: 1.5rem 0;">
  <source src="/assets/promo/slabton-promo.webm" type="video/webm">
  <source src="/assets/promo/slabton-promo.mp4" type="video/mp4">
</video>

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

## Funktionen

- Griffformen: rund (Standard), oval, eckig
- Griffposition: `flex` (folgt dem Wert), `fixed`, `switch`, `start`, `mid`, `end`
- Horizontal und vertikal, `ltr` und `rtl`
- Modi: `state`, `lock`, `value` (Presets Thermometer, Energy, SoC), `counter`, `timer`, `clock`
- Analoguhr: Zifferblatt mit Stunden-, Minuten- und Sekundenzeiger im Griff (`clock.display: analog`)
- Timer: Home-Assistant-`timer.*` oder Countdown auf ein `input_datetime` / `input_date`, Pulsieren bei Ablauf, Zeitzonen
- Text in der Bar (`value_text.template`) mit einfachen Platzhaltern, ohne Templates
- Bar-Wert aus einer eigenen Entity (`bar:`)
- Doppelte Bar (`double:`): zwei Entitäten als zwei Balken auf einer Bar, die sich an einem verschiebbaren Nullpunkt treffen (nur Anzeige)
- Schwellenfarben (`thresholds:`) nach Wertbereich, runde Füllung (`bar_fill_rounded`), Skalenbeschriftung mit Null (`scale.labels`)
- Skala in der Bar (`scale:`): Striche, Position, Größe, Farbe, Beschriftung; stündliche Striche im Modus Uhr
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
