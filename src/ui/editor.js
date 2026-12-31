// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Visual editor built on Home Assistant's `ha-form` (schema editor, no custom inputs). It shows the core
 * options only (entity, name, icon, range and unit of the value mode, thickness, fill color, scale on/off);
 * everything else stays YAML-only, with a note and a link to the documentation under the form. The editor
 * writes the whole config back, so options without a form field survive editing in the UI untouched.
 * Labels come from the dictionaries in i18n.js (language of the Home Assistant user).
 */

import { DEFAULTS, MAX_HANDLE_SIZE, MIN_HANDLE_SIZE, SHIFT_MODES, inferMode, isLegacyCoverConfig } from "../core/config.js";
import { MAX_THICKNESS, MIN_SCALE_SIZE, MIN_THICKNESS, MODE, MODES, settableAttribute } from "../core/constants.js";
import { ORBIS_DIRECTIONS } from "../core/orbis.js";
import { ROTARY_ORIENTATIONS } from "../core/rotary.js";
import { LEVEL_VALUES } from "../core/rotifera.js";
import { TRAVERSE_SHAPES } from "../core/traverse.js";
import { DEFAULT_LANGUAGE, hasTranslation, resolveLanguage, t } from "../core/i18n.js";
import { HA_MANAGED_KEYS, isUntouchedConfig } from "../core/templates.js";
import { BAR_SCALE_LOG, isPlainObject, safeCss, toNumber, warn } from "../core/util.js";
import { PICKER_TAG } from "./template-picker.js";

/** Documentation page with all options (linked below the form): the German site for German users. */
const docsUrl = (lang) => (lang === "de" ? "https://slabton.de/de/configuration/" : "https://slabton.de/configuration/");

const select = (options) => ({
  select: { mode: "dropdown", options: options.map((value) => ({ value, label: value })) },
});
const number = (min, max) => ({ number: { min, max, mode: "box" } });
const text = () => ({ text: {} });
const bool = () => ({ boolean: {} });

/** True for an option the config sets (not undefined, null or an empty string). */
const isSet = (value) => value !== undefined && value !== null && value !== "";
const isCleared = (value) => !isSet(value);

/** Named expandable section: ha-form passes `data[name]` to its fields. */
const section = (name, title, schema) => ({ type: "expandable", name, title, schema });

/** Domain of the card's entity ("" without one) and its `bar` map (empty when it is not a map). */
const domainOf = (config) => (typeof config.entity === "string" ? config.entity.split(".")[0] : "");
const barOf = (config) => (isPlainObject(config.bar) ? config.bar : {});

/**
 * Light brightness or player volume as the own bar: explicit value mode, `bar.attribute` of the table, no `bar.entity`
 * (or the card's own entity, which the config treats the same way).
 */
function hasSettableAttribute(config) {
  const bar = barOf(config);
  return config.mode === MODE.VALUE && (!bar.entity || bar.entity === config.entity) && Boolean(settableAttribute(domainOf(config), bar.attribute));
}

/** Limit of the `min` / `max` boxes; a settable attribute is a percentage, which the card clamps to 0..100. */
const RANGE_LIMIT = 1e9;
const rangeSelector = (config) => (hasSettableAttribute(config) ? number(0, 100) : number(-RANGE_LIMIT, RANGE_LIMIT));

/**
 * True for a size written as a CSS variable (`var(--bar-height)`), set in the code editor: the number box of the form cannot hold
 * it, so that field becomes a text field while the value is one, and the checks against the bar thickness (unknown then) step aside.
 */
const isVarSize = (value) => typeof value === "string" && /^\s*var\(/.test(value);

/** Mode the config resolves to: the explicit one, else the one the entity's domain suggests. */
const modeOf = (config) => (MODES.includes(config.mode) ? config.mode : inferMode(domainOf(config), { legacyCover: isLegacyCoverConfig(config) }));

/** The value mode shows its range and unit; the other modes have no core field of their own. */
function valueFields(config, mode) {
  if (mode !== MODE.VALUE) return [];
  // A key set in the `bar:` block overrides the flat one, so a form field for it would have no effect: leave it to YAML.
  const own = (name) => config.bar?.[name] == null || config.bar[name] === "";
  const fields = [
    { name: "min", selector: rangeSelector(config) },
    { name: "max", selector: rangeSelector(config) },
    { name: "unit", selector: text() },
  ].filter((field) => own(field.name));
  return fields.length ? [{ type: "grid", name: "", schema: fields }] : [];
}

/**
 * Form of a traverseshift: entity (optional), the two sizes of the look and the handle shape. Name, icon, `arm_length` and the
 * `traverseshift:` block are YAML, as for the dials.
 */
function traverseSchema(lang) {
  return [
    { name: "entity", selector: { entity: {} } },
    section("", t(lang, "editor.section.advanced"), [{ name: "mode", selector: select(MODES) }]),
    { type: "grid", name: "", schema: [
      { name: "handle_size", selector: number(MIN_HANDLE_SIZE, MAX_HANDLE_SIZE) },
      { name: "thickness", selector: number(MIN_THICKNESS, MAX_THICKNESS) },
    ] },
    { name: "handle_shape", labelKey: "editor.traverse_shape", selector: select(TRAVERSE_SHAPES) },
  ];
}

/** The fields both dials share: the orientation and the two sizes of the look. */
function dialFields() {
  return [
    { name: "orientation", labelKey: "editor.rotary_orientation", selector: select(ROTARY_ORIENTATIONS) },
    { type: "grid", name: "", schema: [
      { name: "handle_size", selector: number(MIN_HANDLE_SIZE, MAX_HANDLE_SIZE) },
      { name: "thickness", selector: number(MIN_THICKNESS, MAX_THICKNESS) },
    ] },
  ];
}

/**
 * Form of a rotaryshift: only the core, the select, the orientation and the two sizes of the look. Name, icon, the arm lengths, the bar
 * length and the `rotaryshift:` block are YAML: they stay valid there, and the form hands them back untouched.
 */
function rotarySchema(lang) {
  return [
    { name: "entity", required: true, selector: { entity: { domain: ["select", "input_select"] } } },
    section("", t(lang, "editor.section.advanced"), [{ name: "mode", selector: select(MODES) }]),
    ...dialFields(),
  ];
}

/**
 * Form of a rotiferashift: only the core, the orientation, the two sizes of the look and whether the ring shows the value of each level. There
 * is no entity field: every level has its own select, and the levels (a list of maps) are YAML. So are the name and icon, the arm lengths, the
 * start level, the direction and arm side of the ring, the wrap and the bar length: they stay valid in YAML, and the form hands them back untouched.
 */
function rotiferaSchema(lang) {
  return [
    section("", t(lang, "editor.section.advanced"), [{ name: "mode", selector: select(MODES) }]),
    ...dialFields(),
    { name: "level_values", selector: select(LEVEL_VALUES) },
  ];
}

/**
 * Form of a planumshift: only the core, the orientation and the two sizes of the look. There is no entity field: the levels and their
 * items (lists of maps) are YAML, as are the name and icon, the start level and the `planumshift:` block: they stay valid in YAML, and
 * the form hands them back untouched.
 */
function planumSchema(lang) {
  return [
    section("", t(lang, "editor.section.advanced"), [{ name: "mode", selector: select(MODES) }]),
    ...dialFields(),
  ];
}

/**
 * Form of an orbisshift: the select, the size of the handle and the direction of rotation. Name, icon, the
 * texts, icons and states of the options and the width of the ring (`orbis:` block) are YAML: they stay valid there, and the form hands
 * them back untouched. No orientation and no bar thickness: an orbis has no bar.
 */
function orbisSchema(lang) {
  return [
    { name: "entity", required: true, selector: { entity: { domain: ["select", "input_select"] } } },
    section("", t(lang, "editor.section.advanced"), [{ name: "mode", selector: select(MODES) }]),
    { name: "handle_size", selector: number(MIN_HANDLE_SIZE, MAX_HANDLE_SIZE) },
    section("orbis", t(lang, "editor.orbis"), [
      { name: "direction", labelKey: "editor.orbis_direction", selector: select(ORBIS_DIRECTIONS) },
    ]),
  ];
}

/** ha-form schema for the given (raw) config. */
export function buildSchema(config = {}, lang = DEFAULT_LANGUAGE) {
  const mode = modeOf(config);
  // The directions (actions, icons) are YAML: a nested action per direction does not fit the flat form.
  if (mode === MODE.TRAVERSE) return traverseSchema(lang);
  if (mode === MODE.ROTARY) return rotarySchema(lang);
  if (mode === MODE.ROTIFERA) return rotiferaSchema(lang);
  if (mode === MODE.PLANUM) return planumSchema(lang);
  if (mode === MODE.ORBIS) return orbisSchema(lang);
  return [
    { name: "entity", required: mode !== MODE.CLOCK && !config.double, selector: { entity: {} } },
    section("", t(lang, "editor.section.advanced"), [{ name: "mode", selector: select(MODES) }]),
    { name: "name", selector: text() },
    { name: "icon", selector: { icon: {} } },
    ...valueFields(config, mode),
    { name: "thickness", selector: isVarSize(config.thickness) ? text() : number(MIN_THICKNESS, MAX_THICKNESS) },
    { name: "fill_color", selector: text() },
    // Form-only switch: `labelKey`, because the stored `scale` is a map or `true`, see `formData` and `resolveScale`.
    { name: "scale", labelKey: "editor.scale_enabled", selector: bool() },
  ];
}

/** Drop keys the form cleared (undefined, null or empty string). Nested values stay as written (YAML-only blocks). */
export function cleanConfig(data) {
  return Object.fromEntries(Object.entries(data ?? {}).filter(([, value]) => !isCleared(value)));
}

/** True for a scale the card draws: `true` or an option map (a missing or `false` scale is off). */
const scaleOn = (scale) => scale === true || isPlainObject(scale);

/**
 * Form data of a config. The form has one switch for the scale (`scale: true` for `true` and for a map); the
 * options of a scale map are YAML-only and stay in the stored config.
 */
function formData(config) {
  const { scale, ...rest } = config;
  return scaleOn(scale) ? { ...rest, scale: true } : rest;
}

/** Scale to store after a form change: the stored one while the switch stays on (map or `true`), `true` when it is turned on, else none. */
function resolveScale(formScale, previous) {
  if (formScale !== true) return undefined;
  return scaleOn(previous) ? previous : true;
}

/** Bar thickness the config resolves to (the longest tick): same limits and default as `normalizeConfig`. */
const thicknessOf = (config) => (isVarSize(config.thickness)
  ? null
  : toNumber(config.thickness, DEFAULTS.thickness, MIN_THICKNESS, MAX_THICKNESS));

/** `scale.size` after the bar thickness changed from `from` to `to`: a tick longer than the bar is shortened to it. */
function scaleForThickness(scale, from, to) {
  if (from == null || to == null || from === to || !isPlainObject(scale)) return scale;
  const size = toNumber(scale.size, null, -Infinity, Infinity);
  return size != null && size > to ? { ...scale, size: to } : scale;
}

/**
 * True for `bar.scale: log` without a `min` above 0 (the bar's own `min`, else the flat one): the card then keeps the linear scale.
 * A double bar sets its range per side and a shift mode has no value bar: no claim about those.
 */
function logScaleNeedsMin(config) {
  const bar = barOf(config);
  if (bar.scale !== BAR_SCALE_LOG || config.double || SHIFT_MODES.includes(modeOf(config))) return false;
  return !(toNumber(isSet(bar.min) ? bar.min : config.min, 0, -RANGE_LIMIT, RANGE_LIMIT) > 0);
}

/**
 * Notes on values the card would ignore (with a warning in the console). The values stay in the form so that
 * typing a longer value is not cut off; the note disappears once the value is usable.
 * @returns {string[]} texts in the language `lang`
 */
export function validationHints(config, lang = DEFAULT_LANGUAGE) {
  const hints = [];
  if (isSet(config.fill_color) && safeCss(config.fill_color, null) === null) {
    hints.push(t(lang, "editor.hint_color", { field: "fill_color" }));
  }
  // A thickness written as a variable has no number to compare with: only the check against the minimum size stays.
  const thickness = thicknessOf(config);
  const size = isPlainObject(config.scale) ? toNumber(config.scale.size, null, -Infinity, Infinity) : null;
  if (size != null && thickness != null && size > thickness) hints.push(t(lang, "editor.hint_scale_size", { size, thickness }));
  else if (size != null && size < MIN_SCALE_SIZE) hints.push(t(lang, "editor.hint_scale_size_min", { size, min: MIN_SCALE_SIZE }));
  if (logScaleNeedsMin(config)) hints.push(t(lang, "editor.hint_log_min"));
  return hints;
}

export class SlabtonCardEditor extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
    this._form = null;
    this._hints = null;
    // Note with the link to the documentation under the form; `_noteLang` is the language it is written in.
    this._note = null;
    this._noteLang = null;
    // Quick start picker: shown for a card that has not been set up, until the user picks "none".
    this._picker = null;
    this._pickerDismissed = false;
    this._waiting = false;
    this._computeLabel = (item) => this._label(item);
  }

  /** Label of a form item: dictionary entry, else the section title, else the field name. */
  _label(item) {
    const lang = resolveLanguage(this._hass);
    const key = `editor.${item.name}`;
    if (item.labelKey) return t(lang, item.labelKey);
    if (item.name && hasTranslation(lang, key)) return t(lang, key);
    return item.title ?? item.name;
  }

  connectedCallback() {
    // ha-form is lazy-loaded by the frontend; ask for it, then re-render.
    window.loadCardHelpers?.()
      .then((helpers) => helpers.createCardElement({ type: "entities", entities: [] }))
      .then(() => this._render())
      .catch((error) => warn(`could not load the form component for the visual editor: ${error?.message ?? error}`));
  }

  setConfig(config) {
    this._config = { ...config };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
    if (this._picker) this._picker.hass = hass;
    this._renderNote();
  }

  get hass() {
    return this._hass;
  }

  _schema() {
    return buildSchema(this._config, resolveLanguage(this._hass));
  }

  _render() {
    if (!customElements.get("ha-form")) {
      this._form = null;
      this._hints = null;
      this._note = null;
      this._picker = null;
      const hint = document.createElement("p");
      hint.textContent = t(resolveLanguage(this._hass), "editor.no_form");
      this.shadowRoot.replaceChildren(hint);
      if (!this._waiting) {
        this._waiting = true;
        customElements.whenDefined("ha-form").then(() => {
          this._waiting = false;
          this._render();
        });
      }
      return;
    }
    if (!this._form) {
      this.shadowRoot.innerHTML = "";
      this._form = document.createElement("ha-form");
      this._form.computeLabel = this._computeLabel;
      this._form.addEventListener("value-changed", (event) => this._onChanged(event));
      this._hints = document.createElement("div");
      this._hints.className = "hints";
      this._hints.setAttribute("role", "status");
      this._note = document.createElement("p");
      this._note.className = "more";
      this._noteLang = null;
      const style = document.createElement("style");
      style.textContent = ".hints p { margin: 8px 0 0; font-size: 12px; color: var(--error-color); }"
        + " .more { margin: 12px 0 0; font-size: 12px; color: var(--secondary-text-color); }"
        + " .more a { color: var(--primary-color); }";
      this.shadowRoot.append(this._form, style, this._hints, this._note);
    }
    this._form.hass = this._hass;
    this._form.data = formData(this._config);
    this._form.schema = this._schema();
    this._renderHints();
    this._renderNote();
    this._syncPicker();
  }

  /** Show the quick start picker above the form while the card is untouched; drop it as soon as it is not. */
  _syncPicker() {
    const wanted = !this._pickerDismissed && isUntouchedConfig(this._config);
    if (!wanted) {
      this._picker?.remove();
      this._picker = null;
      return;
    }
    if (!this._picker) {
      const picker = document.createElement(PICKER_TAG);
      picker.addEventListener("template-apply", (event) => this._applyTemplate(event.detail.config));
      picker.addEventListener("template-dismiss", () => {
        this._pickerDismissed = true;
        this._syncPicker();
      });
      this._picker = picker;
      picker.hass = this._hass;
      this.shadowRoot.prepend(picker);
    }
    this._picker.hass = this._hass;
  }

  /** Replace the card options by the expanded template; only the keys Home Assistant manages stay. */
  _applyTemplate(expanded) {
    const kept = Object.fromEntries(HA_MANAGED_KEYS.filter((key) => this._config[key] !== undefined).map((key) => [key, this._config[key]]));
    this._config = { type: "custom:slabton-card", ...kept, ...expanded };
    this._publish();
  }

  /** Show the notes of `validationHints` (text only) below the form. */
  _renderHints() {
    if (!this._hints) return;
    const notes = validationHints(this._config, resolveLanguage(this._hass)).map((text) => {
      const note = document.createElement("p");
      note.textContent = text;
      return note;
    });
    this._hints.replaceChildren(...notes);
  }

  /** Write the note "more options in the code editor" with the link to the documentation; rewritten only when the language changes. */
  _renderNote() {
    if (!this._note) return;
    const lang = resolveLanguage(this._hass);
    if (lang === this._noteLang) return;
    this._noteLang = lang;
    const link = document.createElement("a");
    link.href = docsUrl(lang);
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = t(lang, "editor.more_options_link");
    this._note.replaceChildren(`${t(lang, "editor.more_options")} `, link, ".");
  }

  _onChanged(event) {
    event.stopPropagation();
    const { scale: formScale, ...rest } = event.detail.value ?? {};
    const cleaned = cleanConfig(rest);
    const scale = scaleForThickness(
      resolveScale(formScale, this._config.scale), thicknessOf(this._config), thicknessOf(cleaned),
    );
    this._config = scale === undefined ? cleaned : { ...cleaned, scale };
    this._publish();
  }

  /** Tell Home Assistant about `this._config` and keep the form, notes and picker in step with it. */
  _publish() {
    this.dispatchEvent(new CustomEvent("config-changed", {
      detail: { config: this._config }, bubbles: true, composed: true,
    }));
    // Keep the form in step with the stored config, whether or not HA calls setConfig back.
    this._form.data = formData(this._config);
    this._form.schema = this._schema();
    this._renderHints();
    this._syncPicker();
  }
}
