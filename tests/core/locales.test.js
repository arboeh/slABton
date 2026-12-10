import { describe, expect, it } from "vitest";
import de from "../../src/core/locales/de.json";
import en from "../../src/core/locales/en.json";
import { DICTIONARIES, LANGUAGES } from "../../src/core/i18n.js";

const TOKEN_RE = /\{(\w+)\}/g;
const tokens = (text) => [...text.matchAll(TOKEN_RE)].map((m) => m[1]).sort();

/** The form fields of the shrunk editor (`buildSchema`): each has a label under `editor.<name>`, the scale switch under `editor.scale_enabled`. */
const CORE_LABELS = ["entity", "mode", "name", "icon", "thickness", "fill_color", "min", "max", "unit", "scale_enabled"];

/** Texts of form fields that the editor no longer shows (YAML only now): they must not linger in the dictionaries. */
const REMOVED_EDITOR_KEYS = [
  "editor.header_position", "editor.orientation", "editor.handle_shape", "editor.bar_color", "editor.drag", "editor.preset", "editor.step",
  "editor.decimals", "editor.tap_action", "editor.section.value_text", "editor.vt_template", "editor.entity_bar", "editor.bar_charging_entity",
  "editor.section.layout", "editor.section.colors", "editor.section.actions", "editor.section.scale", "editor.section.text", "editor.section.target",
  "editor.scale_ticks", "editor.style", "editor.sx_shape", "editor.no_frame", "editor.allow_unavailable_actions", "editor.hint_step", "editor.hint_font_weight",
];

describe("locale files", () => {
  it("expose every JSON file through DICTIONARIES and LANGUAGES", () => {
    expect(DICTIONARIES.en).toBe(en);
    expect(DICTIONARIES.de).toBe(de);
    expect(LANGUAGES).toEqual(["en", "de"]);
  });

  it("de has exactly the keys of en", () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  it("have the unavailable reasons in both languages", () => {
    for (const key of ["unavailable.missing", "unavailable.unavailable", "unavailable.unknown", "unavailable.invalid", "unavailable.attribute"]) {
      expect(typeof en[key], key).toBe("string");
      expect(typeof de[key], key).toBe("string");
    }
  });

  it("have the editor notes with the same placeholders in both languages", () => {
    const expected = { "editor.hint_color": ["field"], "editor.hint_scale_size": ["size", "thickness"], "editor.hint_scale_size_min": ["min", "size"] };
    for (const [key, names] of Object.entries(expected)) {
      expect(tokens(en[key]), key).toEqual(names);
      expect(tokens(de[key]), key).toEqual(names);
    }
  });

  it("have the quick start texts in both languages", () => {
    const keys = Object.keys(en).filter((key) => key.startsWith("editor.template."));
    expect(keys.length).toBeGreaterThanOrEqual(15);
    for (const key of keys) expect(typeof de[key], key).toBe("string");
  });

  it("only hold non-empty strings", () => {
    for (const dict of [en, de]) {
      for (const [key, value] of Object.entries(dict)) {
        expect(typeof value, key).toBe("string");
        expect(value.trim(), key).not.toBe("");
      }
    }
  });

  it("use the same {placeholders} in every language", () => {
    for (const key of Object.keys(en)) {
      expect(tokens(de[key]), key).toEqual(tokens(en[key]));
    }
  });
});

describe("editor texts of the core form", () => {
  it("label every core field in both languages, without placeholders", () => {
    for (const name of CORE_LABELS) {
      for (const dict of [en, de]) {
        expect(typeof dict[`editor.${name}`], name).toBe("string");
        expect(tokens(dict[`editor.${name}`]), name).toEqual([]);
      }
    }
  });

  it("name the Advanced section and the balance tile in both languages", () => {
    expect(en["editor.section.advanced"]).toBe("Advanced");
    expect(de["editor.section.advanced"]).toBe("Erweitert");
    expect(en["editor.template.balance"]).toBe("Balance / positive-negative");
    expect(de["editor.template.balance"]).toBe("Balance / Positiv-Negativ");
  });

  it("have the note about the code editor and the text of its link, without placeholders", () => {
    for (const key of ["editor.more_options", "editor.more_options_link"]) {
      expect(typeof en[key], key).toBe("string");
      expect(typeof de[key], key).toBe("string");
      expect(tokens(en[key]), key).toEqual([]);
      expect(tokens(de[key]), key).toEqual([]);
    }
    expect(en["editor.more_options_link"]).toBe("documentation");
    expect(de["editor.more_options_link"]).toBe("Dokumentation");
  });

  it("no longer hold texts of fields that are YAML-only now", () => {
    for (const key of REMOVED_EDITOR_KEYS) {
      expect(en, key).not.toHaveProperty(key);
      expect(de, key).not.toHaveProperty(key);
    }
  });
});

describe("quick start texts of the tiles that ask for an entity", () => {
  it("are in both languages, without placeholders", () => {
    for (const key of ["editor.template.charging_entity", "editor.template.double", "editor.template.double_desc", "editor.template.double_end_entity"]) {
      expect(typeof en[key], key).toBe("string");
      expect(typeof de[key], key).toBe("string");
      expect(tokens(en[key]), key).toEqual([]);
      expect(tokens(de[key]), key).toEqual([]);
    }
    expect(en["editor.template.double"]).toBe("Double bar");
    expect(de["editor.template.double"]).toBe("Doppelbalken");
  });
});
