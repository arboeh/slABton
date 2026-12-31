import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { t } from "../../src/core/i18n.js";
import { SlabtonCardEditor, buildSchema, cleanConfig, validationHints } from "../../src/ui/editor.js";

if (!customElements.get("slabton-card-editor")) customElements.define("slabton-card-editor", SlabtonCardEditor);
if (!customElements.get("ha-form")) customElements.define("ha-form", class extends HTMLElement {});

const flat = (schema) => schema.flatMap((item) => (item.schema ? flat(item.schema) : [item]));
const names = (schema) => flat(schema).map((item) => item.name);

describe("range fields and the bar block", () => {
  it("hides a range field that the bar block overrides", () => {
    const fields = names(buildSchema({ entity: "sensor.a", bar: { min: 5, unit: "W" } }));
    expect(fields).toContain("max");
    expect(fields).not.toContain("min");
    expect(fields).not.toContain("unit");
  });
});

describe("thickness written as a CSS variable", () => {
  const thicknessField = (config) => flat(buildSchema(config)).find((item) => item.name === "thickness");

  it("shows a number box for a number and a text field for a variable, so the variable survives the form", () => {
    expect(thicknessField({ entity: "sensor.a", thickness: 30 }).selector).toHaveProperty("number");
    expect(thicknessField({ entity: "sensor.a" }).selector).toHaveProperty("number");
    expect(thicknessField({ entity: "sensor.a", thickness: "var(--bar-h)" }).selector).toHaveProperty("text");
  });

  it("leaves scale.size alone when the thickness changes to or from a variable (no number to compare)", () => {
    const { edit } = setup({ entity: "sensor.a", thickness: 80, scale: { size: 70 } });
    expect(edit({ thickness: "var(--bar-h)" }).scale.size).toBe(70);
    const back = setup({ entity: "sensor.a", thickness: "var(--bar-h)", scale: { size: 70 } });
    expect(back.edit({ thickness: 30 }).scale.size).toBe(70);
  });

  it("makes no claim about a scale tick longer than the bar while the thickness is unknown", () => {
    const config = { entity: "sensor.a", thickness: "var(--bar-h)", scale: { size: 60 } };
    expect(validationHints(config)).toEqual([]);
  });

  it("still notes a scale tick below the minimum while the thickness is unknown", () => {
    const config = { entity: "sensor.a", thickness: "var(--bar-h)", scale: { size: 1 } };
    expect(validationHints(config)).toHaveLength(1);
  });
});

/** Every option the form has no field for any more (YAML-only): the editor must hand all of them back untouched. */
const FULL_CONFIG = Object.freeze({
  type: "custom:slabton-card",
  entity: "sensor.a",
  mode: "value",
  name: "Header",
  icon: "mdi:thermometer",
  thickness: 60,
  fill_color: "red",
  min: 0,
  max: 40,
  unit: "°C",
  step: 0.5,
  decimals: 1,
  preset: "soc",
  drag: true,
  hold_reverse: true,
  allow_unavailable_actions: true,
  swipe_threshold: 50,
  arm_service: "alarm_arm_home",
  style: "stickshift",
  stickshift: { shape: "circle", gate: { visible: false, color: "" } },
  header_position: "top",
  header_icon_position: "left",
  header_align: "center",
  orientation: "vertical",
  direction: "rtl",
  length: 200,
  handle_size: 30,
  handle_shape: "circle",
  handle_position: "fixed",
  fixed_position: 50,
  handle_content: "text",
  bar_state_color: true,
  bar_track_from_fill: true,
  bar_fill_rounded: true,
  card_frame: false,
  animation: "pulse",
  bar_color: "blue",
  handle_color: "green",
  text_color: "white",
  border_color: "grey",
  border_width: 2,
  border_radius: 8,
  bar_text: "{remaining}",
  handle_text_position: "outside",
  handle_text_tap_action: { action: "more-info" },
  value_text: { template: "Hi", position: "outside-fixed", gap: 4, color: "" },
  bar: { entity: "sensor.b", attribute: "x", segments: { count: 10 }, origin: "center", charging_entity: "binary_sensor.c" },
  target: { entity: "input_number.g", placement: "center" },
  counter: { min: 0, max: 9 },
  timer: { pulse: false, start_action: { action: "none" } },
  clock: { display: "analog", face: { numbers: "all", ticks: false } },
  text: { header: { font_size: 16, color: "" }, value: { font_weight: "bold" } },
  styles: { "--slabton-bar-color": "red" },
  double: { start: { entity: "sensor.a" }, end: { entity: "sensor.b" } },
  tap_action: { action: "toggle" },
  double_tap_action: { action: "more-info" },
  hold_action: { action: "navigate", navigation_path: "/x" },
  scale: { ticks: 8, position: "top", labels: "all", labels_placement: "outside" },
});

/** Editor with `config`, a spy on config-changed and a helper that sends form values like ha-form does. */
function setup(config, hass) {
  const editor = document.createElement("slabton-card-editor");
  if (hass) editor.hass = hass;
  editor.setConfig(config);
  const form = editor.shadowRoot.querySelector("ha-form");
  const handler = vi.fn();
  editor.addEventListener("config-changed", handler);
  const send = (value) => {
    form.dispatchEvent(new CustomEvent("value-changed", { detail: { value } }));
    return handler.mock.calls.at(-1)[0].detail.config;
  };
  /** What ha-form sends back after the user changed `change`: its data, with the change on top. */
  const edit = (change) => send({ ...form.data, ...change });
  return { editor, form, handler, send, edit };
}

describe("buildSchema: the core fields", () => {
  it("offers entity, name, icon, thickness, fill color and the scale switch, and the mode under Advanced", () => {
    const schema = buildSchema({ entity: "input_select.a" });
    expect(schema.map((item) => item.name)).toEqual(["entity", "", "name", "icon", "thickness", "fill_color", "scale"]);
    const advanced = schema.find((item) => item.type === "expandable");
    expect(advanced.title).toBe("Advanced");
    expect(advanced.schema.map((item) => item.name)).toEqual(["mode"]);
  });

  it("offers range and unit in the value mode only", () => {
    for (const config of [{ entity: "sensor.a" }, { entity: "light.a", mode: "value" }, { entity: "input_select.a", mode: "value" }]) {
      expect(names(buildSchema(config)), JSON.stringify(config)).toEqual(expect.arrayContaining(["min", "max", "unit"]));
    }
    for (const config of [{ entity: "input_select.a" }, { entity: "lock.a" }, { entity: "counter.a" }, { entity: "timer.a" }, { mode: "clock" }]) {
      const fields = names(buildSchema(config));
      for (const name of ["min", "max", "unit"]) expect(fields, JSON.stringify(config)).not.toContain(name);
    }
  });

  it("has fewer than 12 fields in every mode", () => {
    for (const config of [{ entity: "sensor.a" }, { entity: "input_select.a" }, { entity: "lock.a" }, { entity: "counter.a" }, { entity: "timer.a" }, { mode: "clock" }]) {
      expect(flat(buildSchema(config)).filter((item) => item.name).length, JSON.stringify(config)).toBeLessThan(12);
    }
  });

  it("has no field for what is YAML-only now", () => {
    const fields = names(buildSchema({ entity: "sensor.a", mode: "value", stickshift: true, clock: { display: "analog" }, handle_position: "fixed" }));
    for (const name of [
      "header_position", "orientation", "handle_shape", "bar_color", "drag", "step", "decimals", "preset", "style", "template", "position",
      "tap_action", "hold_action", "double_tap_action", "attribute", "origin", "ticks", "labels", "swipe_threshold", "face", "hour_format",
      "no_frame", "bar_state_color", "bar_track_from_fill", "fixed_position", "stickshift", "value_text", "target", "text", "bar",
    ]) {
      expect(fields, name).not.toContain(name);
    }
  });

  it("offers the scale as one boolean switch", () => {
    const field = buildSchema({ entity: "switch.a" }).find((item) => item.name === "scale");
    expect(field.selector).toEqual({ boolean: {} });
    expect(field.labelKey).toBe("editor.scale_enabled");
  });

  it("limits the thickness like the config does", () => {
    const field = buildSchema({ entity: "switch.a" }).find((item) => item.name === "thickness");
    expect(field.selector.number).toMatchObject({ min: 12, max: 200, mode: "box" });
  });

  it("limits min and max to 0..100 for a light or player bar, and to the wide range otherwise", () => {
    const range = (config) => flat(buildSchema(config)).filter((field) => field.name === "min" || field.name === "max").map((field) => field.selector.number);
    const light = { entity: "light.lamp", mode: "value", bar: { attribute: "brightness" } };
    for (const limit of range(light)) expect(limit).toMatchObject({ min: 0, max: 100 });
    for (const limit of range({ entity: "media_player.tv", mode: "value", bar: { attribute: "volume_level" } })) expect(limit).toMatchObject({ min: 0, max: 100 });
    for (const limit of range({ entity: "sensor.a", mode: "value" })) expect(limit).toMatchObject({ min: -1e9, max: 1e9 });
    // a separate bar entity is no settable attribute: the wide range stays
    for (const limit of range({ ...light, bar: { entity: "light.other", attribute: "brightness" } })) expect(limit).toMatchObject({ min: -1e9 });
    // a bar that is no map does not break the schema
    for (const limit of range({ entity: "sensor.a", mode: "value", bar: "x" })) expect(limit).toMatchObject({ min: -1e9 });
  });

  it("requires the entity except for the clock and a double bar", () => {
    const required = (config) => buildSchema(config).find((item) => item.name === "entity").required;
    expect(required({ entity: "sensor.a" })).toBe(true);
    expect(required({ entity: "timer.a" })).toBe(true);
    expect(required({ mode: "clock" })).toBe(false);
    expect(required({ double: { start: { entity: "sensor.a" }, end: { entity: "sensor.b" } } })).toBe(false);
  });

  it("works without a config and translates the section title", () => {
    expect(names(buildSchema({}))).toContain("entity");
    expect(names(buildSchema())).toContain("entity");
    expect(buildSchema({ entity: "switch.a" }, "de").find((item) => item.type === "expandable").title).toBe("Erweitert");
  });
});

describe("cleanConfig", () => {
  it("drops cleared values but keeps false and 0", () => {
    expect(cleanConfig({ a: undefined, b: null, c: "", d: 0, e: false, f: "x" })).toEqual({ d: 0, e: false, f: "x" });
  });

  it("leaves nested values untouched, cleared ones in YAML-only blocks included", () => {
    const data = {
      entity: "switch.a",
      tap_action: { action: "perform-action", data: {} },
      styles: { x: "" },
      text: { header: { color: "" }, value: {} },
      bar: { attribute: "", segments: {} },
    };
    expect(cleanConfig(data)).toEqual(data);
  });

  it("copes with no data", () => {
    expect(cleanConfig(undefined)).toEqual({});
  });
});

describe("YAML-only options survive the form (nothing is lost)", () => {
  it("hands every option without a field back when a core field changes", () => {
    const { edit } = setup({ ...FULL_CONFIG });
    expect(edit({ name: "New" })).toEqual({ ...FULL_CONFIG, name: "New" });
  });

  it("keeps bar.gradient and double.<side>.gradient when a core field changes", () => {
    const gradient = [{ value: 0, color: "green" }, { value: 100, color: "red" }];
    const double = { min: 0, max: 30, start: { entity: "sensor.b", gradient }, end: { entity: "sensor.c", gradient } };
    const { edit } = setup({ ...FULL_CONFIG, bar: { min: 0, max: 100, gradient }, double });
    const stored = edit({ name: "New" });
    expect(stored.bar).toEqual({ min: 0, max: 100, gradient });
    expect(stored.double).toEqual(double);
  });

  it("keeps the scale map with all its options while the switch stays on", () => {
    const { form, edit } = setup({ ...FULL_CONFIG });
    expect(form.data.scale).toBe(true);
    expect(edit({ fill_color: "blue" }).scale).toEqual(FULL_CONFIG.scale);
  });

  it("keeps the key order of the options and changes only the edited field", () => {
    const { edit } = setup({ ...FULL_CONFIG });
    const stored = edit({ unit: "%" });
    expect(Object.keys(stored)).toEqual(Object.keys(FULL_CONFIG));
    expect({ ...stored, unit: FULL_CONFIG.unit }).toEqual(FULL_CONFIG);
  });

  it("shows the options without a field neither as changed nor as lost in the form data", () => {
    const { form } = setup({ ...FULL_CONFIG });
    expect(form.data).toEqual({ ...FULL_CONFIG, scale: true });
  });

  it("keeps the options without a field after a second change", () => {
    const { edit } = setup({ ...FULL_CONFIG });
    edit({ name: "One" });
    expect(edit({ name: "Two" })).toEqual({ ...FULL_CONFIG, name: "Two" });
  });

  it("drops a core field the form cleared and keeps the rest", () => {
    const { edit } = setup({ ...FULL_CONFIG });
    const stored = edit({ name: "", unit: undefined, icon: null });
    expect("name" in stored).toBe(false);
    expect("unit" in stored).toBe(false);
    expect("icon" in stored).toBe(false);
    expect(stored.hold_action).toEqual(FULL_CONFIG.hold_action);
    expect(stored.value_text).toEqual(FULL_CONFIG.value_text);
  });

  it("does not touch the config it was given", () => {
    const config = structuredClone(FULL_CONFIG);
    setup(config).edit({ name: "New", thickness: 20 });
    expect(config).toEqual(FULL_CONFIG);
  });
});

describe("scale switch", () => {
  it("shows scale: true and a scale map as on, and scale: false or none as off", () => {
    expect(setup({ entity: "switch.a", scale: true }).form.data).toEqual({ entity: "switch.a", scale: true });
    expect(setup({ entity: "switch.a", scale: {} }).form.data).toEqual({ entity: "switch.a", scale: true });
    expect(setup({ entity: "switch.a", scale: { ticks: 5 } }).form.data).toEqual({ entity: "switch.a", scale: true });
    expect(setup({ entity: "switch.a", scale: { enabled: false, ticks: 5 } }).form.data).toEqual({ entity: "switch.a", scale: true });
    expect(setup({ entity: "switch.a", scale: false }).form.data).toEqual({ entity: "switch.a" });
    expect(setup({ entity: "switch.a" }).form.data).toEqual({ entity: "switch.a" });
  });

  it("stores scale: true when the switch goes on, and nothing when it goes off again", () => {
    const { form, edit } = setup({ entity: "switch.a" });
    expect(edit({ scale: true })).toEqual({ entity: "switch.a", scale: true });
    expect(form.data.scale).toBe(true);
    expect(edit({ scale: false })).toEqual({ entity: "switch.a" });
    expect("scale" in form.data).toBe(false);
  });

  it("drops the options of a scale map with the switch, and starts again with scale: true", () => {
    const { edit } = setup({ entity: "switch.a", scale: { ticks: 5, color: "red" } });
    expect(edit({ scale: false })).toEqual({ entity: "switch.a" });
    expect(edit({ scale: true })).toEqual({ entity: "switch.a", scale: true });
  });

  it("keeps scale: true and a scale map while another field changes", () => {
    expect(setup({ entity: "switch.a", scale: true }).edit({ name: "N" })).toEqual({ entity: "switch.a", scale: true, name: "N" });
    expect(setup({ entity: "switch.a", scale: { ticks: 5 } }).edit({ name: "N" })).toEqual({ entity: "switch.a", scale: { ticks: 5 }, name: "N" });
  });

  it("does not turn the scale on by itself, and drops scale: false when another field changes", () => {
    expect(setup({ entity: "switch.a" }).send({ entity: "switch.a", name: "N" })).toEqual({ entity: "switch.a", name: "N" });
    expect(setup({ entity: "switch.a", scale: false }).edit({ name: "N" })).toEqual({ entity: "switch.a", name: "N" });
  });

  it("shortens a stored tick length when the thickness is lowered below it, and leaves a longer one alone otherwise", () => {
    const { edit } = setup({ entity: "switch.a", thickness: 48, scale: { size: 30, ticks: 4 } });
    expect(edit({ thickness: 20 }).scale).toEqual({ size: 20, ticks: 4 });
    const long = setup({ entity: "switch.a", thickness: 20, scale: { size: 30 } });
    expect(long.edit({ name: "N" }).scale).toEqual({ size: 30 });
  });

  it("leaves a scale: true alone when the thickness changes", () => {
    expect(setup({ entity: "switch.a", scale: true }).edit({ thickness: 20 }).scale).toBe(true);
  });
});

describe("validationHints", () => {
  const hintsOf = (editor) => [...editor.shadowRoot.querySelectorAll(".hints p")].map((p) => p.textContent);

  it("report a fill color the card would ignore, keep the value and clear the note once it is usable", () => {
    const { editor, edit } = setup({ entity: "switch.a" });
    expect(hintsOf(editor)).toEqual([]);
    expect(edit({ fill_color: "red;}" }).fill_color).toBe("red;}");
    expect(hintsOf(editor)).toEqual(["fill_color: this value is not accepted as a color and is ignored by the card."]);
    edit({ fill_color: "red" });
    expect(hintsOf(editor)).toEqual([]);
  });

  it("note a log bar without a min above 0 and stay quiet once min is set", () => {
    expect(validationHints({ mode: "value", bar: { scale: "log" } })).toHaveLength(1);
    expect(validationHints({ mode: "value", bar: { scale: "log", min: 1000 } })).toEqual([]);
    expect(validationHints({ mode: "value", bar: { scale: "linear" } })).toEqual([]);
  });

  it("are produced in the language asked for", () => {
    expect(validationHints({ fill_color: "red;}" }, "de"))
      .toEqual(["fill_color: Dieser Wert wird nicht als Farbe akzeptiert und von der Karte ignoriert."]);
    expect(validationHints({ fill_color: "red", scale: { size: 20, color: "var(--x)" } })).toEqual([]);
    expect(validationHints({ fill_color: "" })).toEqual([]);
    expect(validationHints({})).toEqual([]);
  });

  it("note a tick length of a scale map that does not fit the bar", () => {
    expect(validationHints({ scale: { size: 1 } })).toEqual([expect.stringMatching(/Tick length \(1 px\) is below the minimum of 2 px/)]);
    expect(validationHints({ scale: { size: 2 } })).toEqual([]);
    expect(validationHints({ scale: { size: 1 } }, "de")).toEqual([expect.stringMatching(/liegt unter dem Minimum von 2 px/)]);
    expect(validationHints({ thickness: 20, scale: { size: 30 } })).toEqual([expect.stringMatching(/Tick length \(30 px\)/)]);
    expect(validationHints({ scale: true })).toEqual([]);
  });

  it("show a too long tick length of the stored config under the form", () => {
    const { editor } = setup({ entity: "switch.a", thickness: 20, scale: { size: 30 } });
    expect(hintsOf(editor)).toEqual([expect.stringMatching(/Tick length \(30 px\)/)]);
  });

  it("style the notes with the theme's error color only (no hex fallback)", () => {
    const source = readFileSync(resolve(dirname(fileURLToPath(import.meta.url)), "../../src/ui/editor.js"), "utf8");
    expect(source).toContain("color: var(--error-color);");
    expect(source).not.toMatch(/var\(--error-color,/);
  });
});

describe("note about the code editor", () => {
  const noteOf = (editor) => editor.shadowRoot.querySelector(".more");

  it("shows a text and a link to the documentation below the form", () => {
    const { editor } = setup({ entity: "switch.a" });
    const note = noteOf(editor);
    expect(note.textContent).toBe("More options are available in the code editor (YAML only), see the documentation.");
    const link = note.querySelector("a");
    expect(link.getAttribute("href")).toBe("https://slabton.de/configuration/");
    expect(link.textContent).toBe("documentation");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    expect(editor.shadowRoot.lastElementChild).toBe(note);
  });

  it("is written in the language of the user, also when the language arrives after the first render", () => {
    const { editor } = setup({ entity: "switch.a" }, { states: {}, locale: { language: "de" } });
    expect(noteOf(editor).textContent).toBe("Weitere Optionen gibt es im Code-Editor (nur YAML), siehe die Dokumentation.");
    expect(noteOf(editor).querySelector("a").getAttribute("href")).toBe("https://slabton.de/de/configuration/");
    editor.hass = { states: {}, locale: { language: "en" } };
    expect(noteOf(editor).textContent).toMatch(/^More options/);
    expect(noteOf(editor).querySelector("a").getAttribute("href")).toBe("https://slabton.de/configuration/");
    expect(noteOf(editor).querySelectorAll("a")).toHaveLength(1);
  });

  it("stays when the form data changes", () => {
    const { editor, edit } = setup({ entity: "switch.a" });
    const note = noteOf(editor);
    edit({ name: "N" });
    expect(noteOf(editor)).toBe(note);
    expect(note.querySelectorAll("a")).toHaveLength(1);
  });

  it("is not part of the form schema", () => {
    expect(JSON.stringify(buildSchema({ entity: "switch.a" }))).not.toContain("more_options");
  });
});

describe("SlabtonCardEditor", () => {
  it("warns when the form component cannot be loaded", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    window.loadCardHelpers = () => Promise.reject(new Error("no helpers"));
    const editor = document.createElement("slabton-card-editor");
    document.body.appendChild(editor);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(warn).toHaveBeenCalledWith(expect.stringMatching(/no helpers/));
    delete window.loadCardHelpers;
    editor.remove();
    warn.mockRestore();
  });

  it("renders ha-form and emits config-changed", () => {
    const hass = { states: {} };
    const { editor, form, handler, send } = setup({ type: "custom:slabton-card", entity: "switch.a" }, hass);
    expect(form).not.toBeNull();
    expect(form.hass).toBe(hass);
    expect(form.data).toEqual({ type: "custom:slabton-card", entity: "switch.a" });
    expect(form.schema.length).toBeGreaterThan(3);
    expect(form.computeLabel({ name: "thickness" })).toBe("Bar thickness in px");
    expect(form.computeLabel({ name: "unknown", title: "Advanced" })).toBe("Advanced");

    expect(send({ type: "custom:slabton-card", entity: "lock.door", name: "" })).toEqual({ type: "custom:slabton-card", entity: "lock.door" });
    expect(handler).toHaveBeenCalledTimes(1);
    expect(editor._config).toEqual({ type: "custom:slabton-card", entity: "lock.door" });
  });

  it("refreshes the schema after a change (the value fields go with the value mode)", () => {
    const { form, send } = setup({ entity: "sensor.a" });
    expect(names(form.schema)).toContain("min");
    send({ entity: "lock.a" });
    expect(names(form.schema)).not.toContain("min");
    expect(form.data).toEqual({ entity: "lock.a" });
  });

  it("labels the core fields in the language of the user", () => {
    const labelsOf = (language) => {
      const { form } = setup({ entity: "sensor.a" }, { states: {}, locale: { language } });
      return flat(form.schema).map((item) => form.computeLabel(item));
    };
    expect(labelsOf("en")).toEqual(["Entity", "Mode", "Header text", "Icon", "Minimum", "Maximum", "Unit", "Bar thickness in px", "Fill color", "Show scale"]);
    expect(labelsOf("de")).toEqual(["Entität", "Modus", "Kopfzeilentext", "Symbol", "Minimum", "Maximum", "Einheit", "Balkendicke in px", "Füllfarbe", "Skala anzeigen"]);
    expect(t("en", "editor.scale_enabled")).toBe("Show scale");
  });

  it("titles the Advanced section in both languages", () => {
    for (const [language, title] of [["en", "Advanced"], ["de", "Erweitert"]]) {
      const { form } = setup({ entity: "sensor.a" }, { states: {}, locale: { language } });
      expect(form.computeLabel(form.schema.find((item) => item.type === "expandable"))).toBe(title);
    }
  });

  it("falls back to a YAML hint without ha-form", () => {
    const original = customElements.get("ha-form");
    const editor = document.createElement("slabton-card-editor");
    // jsdom cannot undefine an element: a stand-in registry lookup is enough to reach the fallback branch.
    const lookup = vi.spyOn(customElements, "get").mockImplementation((name) => (name === "ha-form" ? undefined : original));
    editor.setConfig({ entity: "switch.a" });
    lookup.mockRestore();
    expect(editor.shadowRoot.textContent).toMatch(/YAML/);
    expect(editor.shadowRoot.querySelector(".more")).toBeNull();
  });

  it("forwards hass updates to the form", () => {
    const { editor, form } = setup({ entity: "switch.a" });
    const next = { states: { a: 1 } };
    editor.hass = next;
    expect(form.hass).toBe(next);
    expect(editor.hass).toBe(next);
  });
});

describe("traverseshift form", () => {
  const schema = () => buildSchema({ mode: "traverse" });

  it("asks for the entity as an option, not as a must, and has no scale or fill color", () => {
    const entity = flat(schema()).find((item) => item.name === "entity");
    expect(entity.required).toBeUndefined();
    expect(names(schema())).toEqual(["entity", "mode", "handle_size", "thickness", "handle_shape"]);
  });

  it("hands name, icon and arm length back untouched when a core field changes", () => {
    const config = { type: "custom:slabton-card", mode: "traverse", name: "Header", icon: "mdi:layers", arm_length: 40 };
    const { form, edit } = setup(config);
    expect(form.data).toEqual(config);
    expect(edit({ thickness: 30 })).toEqual({ ...config, thickness: 30 });
  });

  it("offers the round, square and oval handle shapes, with its own label", () => {
    const shape = flat(schema()).find((item) => item.name === "handle_shape");
    expect(shape.selector.select.options.map((option) => option.value)).toEqual(["round", "square", "oval"]);
    expect(shape.labelKey).toBe("editor.traverse_shape");
  });
});

describe("rotaryshift form", () => {
  const schema = () => buildSchema({ mode: "rotary" });

  it("needs a select or input_select entity and shows only the core: orientation and the two sizes of the look", () => {
    const entity = flat(schema()).find((item) => item.name === "entity");
    expect(entity.required).toBe(true);
    expect(entity.selector.entity.domain).toEqual(["select", "input_select"]);
    expect(names(schema())).toEqual(["entity", "mode", "orientation", "handle_size", "thickness"]);
  });

  it("offers horizontal and vertical", () => {
    const orientation = flat(schema()).find((item) => item.name === "orientation");
    expect(orientation.selector.select.options.map((option) => option.value)).toEqual(["horizontal", "vertical"]);
  });

  it("hands every option without a field back when a core field changes", () => {
    const config = {
      type: "custom:slabton-card", mode: "rotary", entity: "input_select.a", name: "Header", icon: "mdi:layers",
      arm_length: 100, back_arm_length: 50, bar_length: "full", rotaryshift: { direct_select: false },
    };
    const { form, edit } = setup(config);
    expect(form.data).toEqual(config);
    expect(edit({ thickness: 30 })).toEqual({ ...config, thickness: 30 });
  });
});

describe("rotiferashift form", () => {
  const LEVELS = [{ name: "Settings", entity: "input_select.a", color: "red" }, { name: "Sound", entity: "select.b" }];
  /** Every option the form has no field for any more: it stays valid in YAML and the form hands it back untouched. */
  const YAML_ONLY = Object.freeze({
    name: "Header",
    icon: "mdi:layers",
    arm_length: 100,
    back_arm_length: 50,
    level_arm_length: 44,
    start_level: 1,
    level_arm_side: "end",
    bar_length: "full",
    rotiferashift: { direction: "left", wrap: false },
  });
  const config = () => ({ type: "custom:slabton-card", mode: "rotifera", levels: LEVELS, ...YAML_ONLY });

  it("shows only the core fields, in the order mode, orientation, sizes, level values", () => {
    expect(names(buildSchema({ mode: "rotifera", levels: LEVELS }))).toEqual(["mode", "orientation", "handle_size", "thickness", "level_values"]);
  });

  it("labels every field in both languages", () => {
    for (const language of ["en", "de"]) {
      const { form } = setup(config(), { states: {}, locale: { language } });
      for (const item of flat(form.schema)) {
        const label = form.computeLabel(item);
        expect(label, `${language} ${item.name}`).toBeTruthy();
        expect(label, `${language} ${item.name}`).not.toBe(item.name);
      }
    }
  });

  it("hands the levels and every option without a field back when a core field changes", () => {
    const { edit } = setup(config());
    expect(edit({ thickness: 30, level_values: "show" })).toEqual({ ...config(), thickness: 30, level_values: "show" });
  });

  it("keeps the options without a field in the form data, so a change does not lose them", () => {
    const { form } = setup(config());
    expect(form.data).toEqual(config());
  });
});

describe("orbisshift form", () => {
  const config = () => ({
    type: "custom:slabton-card", mode: "orbis", entity: "input_select.a", name: "Header", icon: "mdi:layers",
    orbis: { direction: "left", labels: { Off: "Aus" }, ring_width: 30 },
  });

  it("needs a select or input_select entity and shows entity, mode, handle size and the direction of rotation", () => {
    const schema = buildSchema({ mode: "orbis" });
    const entity = flat(schema).find((item) => item.name === "entity");
    expect(entity.required).toBe(true);
    expect(entity.selector.entity.domain).toEqual(["select", "input_select"]);
    expect(names(schema)).toEqual(["entity", "mode", "handle_size", "direction"]);
  });

  it("has no orientation and no bar thickness: an orbis has no bar", () => {
    const fields = names(buildSchema({ mode: "orbis" }));
    expect(fields).not.toContain("orientation");
    expect(fields).not.toContain("thickness");
  });

  it("offers both directions of rotation", () => {
    const direction = flat(buildSchema({ mode: "orbis" })).find((item) => item.name === "direction");
    expect(direction.selector.select.options.map((option) => option.value)).toEqual(["right", "left"]);
    expect(direction.labelKey).toBe("editor.orbis_direction");
  });

  it("labels every field in both languages", () => {
    for (const language of ["en", "de"]) {
      const { form } = setup(config(), { states: {}, locale: { language } });
      for (const item of flat(form.schema)) {
        const label = form.computeLabel(item);
        expect(label, `${language} ${item.name}`).toBeTruthy();
        expect(label, `${language} ${item.name}`).not.toBe(item.name);
      }
    }
  });

  it("hands every option without a field back when a core field changes", () => {
    const { edit } = setup(config());
    expect(edit({ handle_size: 120 })).toEqual({ ...config(), handle_size: 120 });
  });
});
