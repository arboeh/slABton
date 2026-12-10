import { describe, expect, it } from "vitest";
import de from "../../src/core/locales/de.json";
import en from "../../src/core/locales/en.json";
import { DICTIONARIES, LANGUAGES } from "../../src/core/i18n.js";

const TOKEN_RE = /\{(\w+)\}/g;
const tokens = (text) => [...text.matchAll(TOKEN_RE)].map((m) => m[1]).sort();

describe("locale files", () => {
  it("expose every JSON file through DICTIONARIES and LANGUAGES", () => {
    expect(DICTIONARIES.en).toBe(en);
    expect(DICTIONARIES.de).toBe(de);
    expect(LANGUAGES).toEqual(["en", "de"]);
  });

  it("de has exactly the keys of en", () => {
    expect(Object.keys(de).sort()).toEqual(Object.keys(en).sort());
  });

  it("have the unavailable reasons and the editor label in both languages", () => {
    for (const key of [
      "unavailable.missing", "unavailable.unavailable", "unavailable.unknown", "unavailable.invalid",
      "editor.allow_unavailable_actions",
    ]) {
      expect(typeof en[key], key).toBe("string");
      expect(typeof de[key], key).toBe("string");
    }
  });

  it("have the editor notes with the same placeholders in both languages", () => {
    const expected = { "editor.hint_color": ["field"], "editor.hint_step": ["min"], "editor.hint_scale_size": ["size", "thickness"], "editor.hint_scale_size_min": ["min", "size"] };
    for (const [key, names] of Object.entries(expected)) {
      expect(tokens(en[key]), key).toEqual(names);
      expect(tokens(de[key]), key).toEqual(names);
    }
  });

  it("have the quick start texts in both languages", () => {
    const keys = Object.keys(en).filter((key) => key.startsWith("editor.template."));
    expect(keys.length).toBeGreaterThanOrEqual(15);
    for (const key of keys) expect(typeof de[key], key).toBe("string");
    // The existing "preset" label keeps its own name: the quick start is a different feature.
    expect(en["editor.preset"]).toBe("Value profile");
    expect(de["editor.preset"]).toBe("Wertprofil");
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

describe("editor cleanup texts", () => {
  it("name the Advanced section and the balance tile in both languages", () => {
    expect(en["editor.section.advanced"]).toBe("Advanced");
    expect(de["editor.section.advanced"]).toBe("Erweitert");
    expect(en["editor.template.balance"]).toBe("Balance / positive-negative");
    expect(de["editor.template.balance"]).toBe("Balance / Positiv-Negativ");
  });
});

describe("charging entity texts", () => {
  it("are in both languages, without placeholders", () => {
    for (const key of ["editor.bar_charging_entity", "editor.template.charging_entity"]) {
      expect(typeof en[key], key).toBe("string");
      expect(typeof de[key], key).toBe("string");
      expect(tokens(en[key]), key).toEqual([]);
      expect(tokens(de[key]), key).toEqual([]);
    }
  });
});

describe("double bar quick start texts", () => {
  it("are in both languages, without placeholders", () => {
    for (const key of ["editor.template.double", "editor.template.double_desc", "editor.template.double_end_entity"]) {
      expect(typeof en[key], key).toBe("string");
      expect(typeof de[key], key).toBe("string");
      expect(tokens(en[key]), key).toEqual([]);
      expect(tokens(de[key]), key).toEqual([]);
    }
    expect(en["editor.template.double"]).toBe("Double bar");
    expect(de["editor.template.double"]).toBe("Doppelbalken");
  });
});

describe("value text editor texts", () => {
  it("are in both languages, without placeholders (the template text has its own {remaining} example)", () => {
    for (const key of ["editor.section.value_text", "editor.vt_position", "editor.vt_align", "editor.vt_valign", "editor.vt_side", "editor.vt_gap"]) {
      expect(typeof en[key], key).toBe("string");
      expect(typeof de[key], key).toBe("string");
      expect(tokens(en[key]), key).toEqual([]);
      expect(tokens(de[key]), key).toEqual([]);
    }
    expect(tokens(en["editor.vt_template"])).toEqual(["remaining"]);
    expect(tokens(de["editor.vt_template"])).toEqual(["remaining"]);
  });

  it("name every text area of the editor, and none of the removed ones", () => {
    for (const area of ["header", "value", "start", "end", "info", "scale"]) {
      expect(typeof en[`editor.section.text_${area}`], area).toBe("string");
      expect(typeof de[`editor.section.text_${area}`], area).toBe("string");
    }
    for (const area of ["bar", "button", "handle_label", "double_start", "double_end"]) {
      expect(en, area).not.toHaveProperty(`editor.section.text_${area}`);
    }
  });
});

describe("card frame editor text", () => {
  it("is in both languages, without placeholders", () => {
    expect(typeof en["editor.no_frame"]).toBe("string");
    expect(typeof de["editor.no_frame"]).toBe("string");
    expect(tokens(en["editor.no_frame"])).toEqual([]);
    expect(tokens(de["editor.no_frame"])).toEqual([]);
  });
});

describe("target editor texts", () => {
  it("are in both languages", () => {
    for (const key of ["editor.section.target", "editor.target_entity", "editor.target_attribute"]) {
      expect(typeof en[key], key).toBe("string");
      expect(typeof de[key], key).toBe("string");
    }
  });
});
