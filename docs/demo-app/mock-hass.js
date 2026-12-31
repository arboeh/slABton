// Minimal Home Assistant stand-in for the docs demo: ha-card, ha-icon and a hass object.
(function () {
  // A failed fetch leaves the icon map empty: icons stay blank instead of an unhandled rejection.
  const ICONS = fetch("icons.json")
    .then((r) => {
      if (!r.ok) throw new Error(`icons.json: HTTP ${r.status}`);
      return r.json();
    })
    .catch((error) => {
      console.warn("slABton demo: icons unavailable", error);
      return {};
    });

  if (!customElements.get("ha-card")) {
    customElements.define("ha-card", class extends HTMLElement {});
  }

  if (!customElements.get("ha-icon")) {
    customElements.define("ha-icon", class extends HTMLElement {
      static get observedAttributes() { return ["icon"]; }
      attributeChangedCallback() { this.render(); }
      connectedCallback() { this.render(); }
      set icon(value) { this.setAttribute("icon", value); }
      get icon() { return this.getAttribute("icon"); }
      async render() {
        const paths = await ICONS;
        const d = paths[this.getAttribute("icon")];
        this.innerHTML = d
          ? `<svg viewBox="0 0 24 24" style="width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);display:block" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`
          : "";
      }
    });
  }

  const minutes = (n) => new Date(Date.now() + n * 60000).toISOString();
  const entity = (id, state, attributes = {}) => ({ entity_id: id, state, attributes });

  const states = {
    "input_select.heating_mode": entity("input_select.heating_mode", "Auto", { options: ["Off", "Auto", "On", "Idle"] }),
    // The other two levels of the rotiferashift example (generic names, no real devices).
    "select.heating_settings": entity("select.heating_settings", "Comfort", { options: ["Eco", "Comfort", "Boost", "Frost"] }),
    "select.heating_sound": entity("select.heating_sound", "Quiet", { options: ["Mute", "Quiet", "Normal", "Loud", "Alarm"] }),
    // The select of the orbisshift example: scenes of an imaginary living room (six of the twelve places are used).
    "input_select.living_scene": entity("input_select.living_scene", "Evening", {
      friendly_name: "Living scene", options: ["Off", "Day", "Evening", "Night", "Cinema", "Party"],
    }),
    "lock.front_door": entity("lock.front_door", "locked"),
    // Items of the planumshift example: cameras of an imaginary house.
    "switch.lawn_cam_detect": entity("switch.lawn_cam_detect", "on", { friendly_name: "Lawn detect" }),
    "switch.lawn_cam_motion": entity("switch.lawn_cam_motion", "on", { friendly_name: "Lawn motion" }),
    "switch.lawn_cam_recordings": entity("switch.lawn_cam_recordings", "on", { friendly_name: "Lawn recordings" }),
    "switch.lawn_cam_snapshots": entity("switch.lawn_cam_snapshots", "on", { friendly_name: "Lawn snapshots" }),
    "switch.garden_cam_armed": entity("switch.garden_cam_armed", "on", { friendly_name: "Garden armed" }),
    "switch.door_cam_stream": entity("switch.door_cam_stream", "on", { friendly_name: "Door stream" }),
    "switch.door_cam_detect": entity("switch.door_cam_detect", "on", { friendly_name: "Door detect" }),
    "switch.hall_cam_stream": entity("switch.hall_cam_stream", "off", { friendly_name: "Hall stream" }),
    "switch.hall_cam_detect": entity("switch.hall_cam_detect", "off", { friendly_name: "Hall detect" }),
    "input_boolean.audio_detection": entity("input_boolean.audio_detection", "on", { friendly_name: "Audio detection" }),
    "camera.lawn": entity("camera.lawn", "idle", { friendly_name: "Lawn" }),
    "switch.lawn_cam_audio_detection": entity("switch.lawn_cam_audio_detection", "off", { friendly_name: "Lawn audio detection" }),
    "camera.garden": entity("camera.garden", "idle", { friendly_name: "Garden" }),
    "switch.garden_cam_detect": entity("switch.garden_cam_detect", "on", { friendly_name: "Garden detect" }),
    "switch.garden_cam_motion": entity("switch.garden_cam_motion", "on", { friendly_name: "Garden motion" }),
    "switch.garden_cam_recordings": entity("switch.garden_cam_recordings", "off", { friendly_name: "Garden recordings" }),
    "switch.garden_cam_snapshots": entity("switch.garden_cam_snapshots", "on", { friendly_name: "Garden snapshots" }),
    "switch.garden_cam_audio_detection": entity("switch.garden_cam_audio_detection", "on", { friendly_name: "Garden audio detection" }),
    "binary_sensor.garden_cam_stream_alert": entity("binary_sensor.garden_cam_stream_alert", "off", { friendly_name: "Garden stream alert" }),
    "select.garden_cam_position": entity("select.garden_cam_position", "front", { friendly_name: "Garden position", options: ["front", "back"] }),
    "camera.door": entity("camera.door", "idle", { friendly_name: "Door" }),
    "switch.door_cam_motion": entity("switch.door_cam_motion", "on", { friendly_name: "Door motion" }),
    "switch.door_cam_recordings": entity("switch.door_cam_recordings", "on", { friendly_name: "Door recordings" }),
    "switch.door_cam_snapshots": entity("switch.door_cam_snapshots", "off", { friendly_name: "Door snapshots" }),
    "switch.door_cam_audio_detection": entity("switch.door_cam_audio_detection", "on", { friendly_name: "Door audio detection" }),
    "binary_sensor.door_cam_stream_alert": entity("binary_sensor.door_cam_stream_alert", "on", { friendly_name: "Door stream alert" }),
    "camera.hall": entity("camera.hall", "idle", { friendly_name: "Hall" }),
    "switch.hall_cam_motion": entity("switch.hall_cam_motion", "on", { friendly_name: "Hall motion" }),
    "switch.hall_cam_recordings": entity("switch.hall_cam_recordings", "on", { friendly_name: "Hall recordings" }),
    "switch.hall_cam_snapshots": entity("switch.hall_cam_snapshots", "on", { friendly_name: "Hall snapshots" }),
    "switch.hall_cam_audio_detection": entity("switch.hall_cam_audio_detection", "on", { friendly_name: "Hall audio detection" }),
    "binary_sensor.hall_cam_stream_alert": entity("binary_sensor.hall_cam_stream_alert", "off", { friendly_name: "Hall stream alert" }),
    "sensor.living_room_temperature": entity("sensor.living_room_temperature", "21.4", { humidity: 48 }),
    "sensor.battery_soc": entity("sensor.battery_soc", "64"),
    // Charging state of the battery: the demo switches it (input_select.select_next) to try the flow on the bar.
    "input_select.battery_state": entity("input_select.battery_state", "charging", { options: ["charging", "discharging", "idle"] }),
    "input_number.target_temperature": entity("input_number.target_temperature", "21", { min: 15, max: 25, step: 0.5 }),
    "counter.guests": entity("counter.guests", "3", { minimum: 0, maximum: 10 }),
    "timer.sauna": entity("timer.sauna", "active", { duration: "0:10:00", remaining: "0:10:00", finishes_at: minutes(5) }),
    "timer.tea": entity("timer.tea", "paused", { duration: "0:10:00", remaining: "0:03:20" }),
    // supported_features: 1 open, 2 close, 4 set position, 8 stop (like HA's cover entity).
    "cover.living_room": entity("cover.living_room", "open", { current_position: 70, supported_features: 15, device_class: "shutter" }),
    "sensor.cover_living_room_mode": entity("sensor.cover_living_room_mode", "auto"),
    "cover.garage_door": entity("cover.garage_door", "closed", { supported_features: 3, device_class: "garage" }),
    // Gallery entities (generic names, no real devices): battery target, home power, charger mode, balance, light, player.
    "sensor.battery_charge_limit": entity("sensor.battery_charge_limit", "80"),
    "sensor.home_power": entity("sensor.home_power", "3200", { unit_of_measurement: "W" }),
    "select.charger_mode": entity("select.charger_mode", "Solar", { options: ["Off", "Solar", "Min+Solar", "Fast"] }),
    // Level sensors at both ends of a bar (0 % and 100 %) for the text-outside examples.
    "sensor.level_empty": entity("sensor.level_empty", "0", { unit_of_measurement: "%" }),
    // Discharging power of an EV (log side of the double-log example) and a sixth select for the rotifera icons example.
    "sensor.ev_discharge_power": entity("sensor.ev_discharge_power", "2400", { unit_of_measurement: "W" }),
    "select.heating_extra": entity("select.heating_extra", "Home", { options: ["Home", "Away", "Frost"] }),
    "sensor.level_full": entity("sensor.level_full", "100", { unit_of_measurement: "%" }),
    "input_number.balance": entity("input_number.balance", "30", { min: -100, max: 100, step: 1, unit_of_measurement: "%" }),
    // brightness 153 of 255 = 60 %.
    "light.ceiling": entity("light.ceiling", "on", { brightness: 153, supported_color_modes: ["brightness"] }),
    // supported_features 20533: volume set (4), pause (1), previous (16), next (32), stop (4096), play (16384).
    "media_player.speaker": entity("media_player.speaker", "playing", { volume_level: 0.6, supported_features: 20533 }),
    "input_datetime.festival": entity(
      "input_datetime.festival",
      new Date(Date.now() + 3 * 86400000 + 3600000).toISOString().slice(0, 19).replace("T", " "),
      { has_date: true, has_time: true },
    ),
  };

  const toSeconds = (hms) => hms.split(":").reduce((sum, part) => sum * 60 + Number(part), 0);
  const toHms = (s) => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .map((n, i) => (i ? String(n).padStart(2, "0") : String(n))).join(":");

  const base = {
    config: { time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
    locale: { language: window.SLABTON_I18N?.language ?? navigator.language ?? "en" },
    callService,
  };
  // Like real HA, every state change yields a new hass object (the card compares old and new).
  let hass = { ...base, states: { ...states } };
  const timers = new Map();

  function publish(id, next) {
    states[id] = next;
    hass = { ...base, states: { ...states } };
    // Deferred: the card may still be inside its own action handler.
    setTimeout(() => document.dispatchEvent(new CustomEvent("mock-hass-changed")), 0);
  }

  function clampCounter(current, delta) {
    const { minimum, maximum } = current.attributes;
    const value = Number(current.state) + delta;
    const lower = minimum ?? -Infinity;
    const upper = maximum ?? Infinity;
    return Math.min(upper, Math.max(lower, value));
  }

  function endTimer(id) {
    const current = states[id];
    const attrs = { ...current.attributes, remaining: current.attributes.duration };
    delete attrs.finishes_at;
    publish(id, { ...current, state: "idle", attributes: attrs });
  }

  function scheduleTimerEnd(id) {
    clearTimeout(timers.get(id));
    const left = Date.parse(states[id].attributes.finishes_at) - Date.now();
    timers.set(id, setTimeout(() => endTimer(id), Math.max(0, left)));
  }

  function timerService(id, service, current) {
    const attrs = { ...current.attributes };
    if (service === "start") {
      attrs.finishes_at = new Date(Date.now() + toSeconds(attrs.duration) * 1000).toISOString();
      attrs.remaining = attrs.duration;
      return { next: { ...current, state: "active", attributes: attrs }, schedule: true };
    }
    if (service === "pause") {
      if (!attrs.finishes_at) return { next: current };
      const left = Math.max(0, Math.round((Date.parse(attrs.finishes_at) - Date.now()) / 1000));
      clearTimeout(timers.get(id));
      attrs.remaining = toHms(left);
      delete attrs.finishes_at;
      return { next: { ...current, state: "paused", attributes: attrs } };
    }
    if (service === "cancel") {
      clearTimeout(timers.get(id));
      attrs.remaining = attrs.duration;
      delete attrs.finishes_at;
      return { next: { ...current, state: "idle", attributes: attrs } };
    }
    return { next: current };
  }

  // Covers: a position cover travels 10 % per tick (opening / closing, then open / closed); one without position
  // reports only the end states after a fixed run.
  const COVER_STEP = 10;
  const COVER_TICK_MS = 400;
  const COVER_RUN_MS = 2500;
  const coverTimers = new Map();

  const restingState = (position) => (position === 0 ? "closed" : "open");

  function moveCover(id, target) {
    clearInterval(coverTimers.get(id));
    clearTimeout(coverTimers.get(id));
    const start = states[id];
    const position = start.attributes.current_position;
    if (position === undefined) {
      const opening = target > 50;
      publish(id, { ...start, state: opening ? "opening" : "closing" });
      coverTimers.set(id, setTimeout(() => publish(id, { ...states[id], state: opening ? "open" : "closed" }), COVER_RUN_MS));
      return;
    }
    if (position === target) return;
    const direction = target > position ? 1 : -1;
    publish(id, { ...start, state: direction > 0 ? "opening" : "closing" });
    coverTimers.set(id, setInterval(() => {
      const current = states[id];
      const reach = current.attributes.current_position + direction * COVER_STEP;
      const next = direction > 0 ? Math.min(target, reach) : Math.max(target, reach);
      const done = next === target;
      publish(id, {
        ...current,
        state: done ? restingState(next) : current.state,
        attributes: { ...current.attributes, current_position: next },
      });
      if (done) clearInterval(coverTimers.get(id));
    }, COVER_TICK_MS));
  }

  function stopCover(id) {
    clearInterval(coverTimers.get(id));
    clearTimeout(coverTimers.get(id));
    const current = states[id];
    if (current.state !== "opening" && current.state !== "closing") return;
    publish(id, { ...current, state: restingState(current.attributes.current_position ?? 100) });
  }

  function coverService(id, service, data, current) {
    if (service === "stop_cover") stopCover(id);
    else if (service === "open_cover") moveCover(id, 100);
    else if (service === "close_cover") moveCover(id, 0);
    else if (service === "set_cover_position") moveCover(id, data.position);
    else if (service === "toggle") moveCover(id, current.state === "closed" ? 100 : 0);
  }

  // Light: brightness_pct sets the brightness (0..255) and switches on; turn_off / toggle change the state.
  function lightService(current, service, data) {
    if (service === "turn_off" || data?.brightness_pct === 0) return { ...current, state: "off" };
    if (service === "toggle") return { ...current, state: current.state === "on" ? "off" : "on" };
    const pct = data?.brightness_pct;
    const attributes = pct === undefined ? current.attributes : { ...current.attributes, brightness: Math.round(pct * 2.55) };
    return { ...current, state: "on", attributes };
  }

  // Player: volume_set and the media keys (play, pause, stop; previous / next keep the state).
  function playerService(current, service, data) {
    const states = { media_play: "playing", media_pause: "paused", media_stop: "idle", turn_off: "off", turn_on: "idle" };
    if (service === "volume_set") return { ...current, attributes: { ...current.attributes, volume_level: data.volume_level } };
    if (service === "media_play_pause") return { ...current, state: current.state === "playing" ? "paused" : "playing" };
    return states[service] ? { ...current, state: states[service] } : current;
  }

  function callService(domain, service, data, target) {
    document.dispatchEvent(new CustomEvent("mock-service-call", { detail: { domain, service, data, target } }));
    const id = target?.entity_id ?? data?.entity_id;
    // The planumshift switches one or several entities at once.
    if (domain === "homeassistant" && (service === "turn_on" || service === "turn_off")) {
      [id].flat().filter((each) => states[each]).forEach((each) => publish(each, { ...states[each], state: service.slice(5) }));
      return Promise.resolve();
    }
    const current = id && states[id];
    if (!current) return Promise.resolve();
    let next = current;
    if (domain === "counter") {
      const delta = service === "increment" ? 1 : service === "decrement" ? -1 : 0;
      next = { ...current, state: String(clampCounter(current, delta)) };
    } else if (domain === "timer") {
      const result = timerService(id, service, current);
      next = result.next;
      publish(id, next);
      if (result.schedule) scheduleTimerEnd(id);
      return Promise.resolve();
    } else if (domain === "cover") {
      coverService(id, service, data, current);
      return Promise.resolve();
    } else if (domain === "light") {
      next = lightService(current, service, data);
    } else if (domain === "media_player") {
      next = playerService(current, service, data);
    } else if (service === "select_option") {
      next = { ...current, state: data.option };
    } else if (service === "select_next") {
      const options = current.attributes.options ?? [];
      if (options.length) next = { ...current, state: options[(options.indexOf(current.state) + 1) % options.length] };
    } else if (service === "set_value") {
      next = { ...current, state: String(data.value) };
    } else if (["lock", "unlock"].includes(service)) {
      next = { ...current, state: service === "lock" ? "locked" : "unlocked" };
    }
    publish(id, next);
    return Promise.resolve();
  }

  scheduleTimerEnd("timer.sauna");
  window.SLABTON_MOCK = { get hass() { return hass; } };
})();
