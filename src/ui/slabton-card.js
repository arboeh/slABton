// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * slABton card - slider button bar for Home Assistant.
 *
 * A bar with a movable handle button. Modes: `state` (multi-state click /
 * drag), `lock` (swipe to lock/unlock), `value` (number display; drag sets
 * `input_number` / `number` and the position of a `cover`),
 * `counter`, `timer` and `clock`. Timer and clock tick locally once per
 * second, only while the card is connected and the page is visible.
 * Plain custom element, no runtime dependencies. All config values are
 * validated (config.js) before they reach the DOM, CSS or a service call.
 */

import { withRememberedLevel } from "../core/remember.js";
import { VERSION } from "../version.js";
import { HANDLE_NONE, normalizeConfig } from "../core/config.js";
import { doubleGeometry, measureSide } from "../core/double.js";
import {
  ACTION, ANIMATION_PULSE, CARD_SIZE, CARD_UNIT_PX, GRID, GRID_FIT_TOLERANCE_PX, MODE, NOTICE, SCALE_BOUND, TICK_MS, hasAction,
} from "../core/constants.js";
import { resolveLanguage, resolveLocale, t } from "../core/i18n.js";
import { Pulse } from "../core/pulse.js";
import { chargeFlow } from "./animations.js";
import { createInteraction } from "./interaction.js";
import * as clockMode from "../core/modes/clock.js";
import * as counterMode from "../core/modes/counter.js";
import * as lockMode from "../core/modes/lock.js";
import * as stateMode from "../core/modes/state.js";
import * as timerMode from "../core/modes/timer.js";
import * as valueMode from "../core/modes/value.js";
import { planumEntities } from "../core/planum.js";
import { rotiferaEntities } from "../core/rotifera.js";
import { renderTemplate } from "../core/placeholders.js";
import { STUB_DOMAINS } from "../core/templates.js";
import { orbisEntities } from "../core/orbis.js";
import { mountOrbis, orbisCardSize, orbisGridOptions, orbisVars } from "./orbis.js";
import { mountRotary, rotaryCardSize, rotaryGridOptions, rotaryVars } from "./rotary.js";
import { mountTraverse, traverseCardSize, traverseGridOptions, traverseVars } from "./traverse.js";
import {
  matchState, renderCard, renderPoints, stickshiftSignature, thinLabels, updatePointContent, updatePoints, updateSwitches, updateView, zoneOf,
} from "./render.js";
import { applyVars, buildCss, cardHeightPx, gridColumns, handleDimensions } from "./styles.js";
import {
  isUnavailable, originFraction, resolveHandlePosition, safeUrl, stripUnitMarks, unavailableReason, warn,
} from "../core/util.js";
import { SlabtonCardEditor } from "./editor.js";

export const CARD_TAG = "slabton-card";
export const EDITOR_TAG = "slabton-card-editor";
export const MIN_CALL_INTERVAL_MS = 250;
export const PENDING_TIMEOUT_MS = 3000;
/** How long a pending cover position is kept while the cover travels towards it, in ms. */
export const TRAVEL_PENDING_TIMEOUT_MS = 180000;
/** How long an action point (previous / next track) lights up after it ran, in ms (matches the CSS animation). */
const POINT_FLASH_MS = 350;

const MODES = {
  [MODE.STATE]: stateMode,
  [MODE.LOCK]: lockMode,
  [MODE.VALUE]: valueMode,
  [MODE.COUNTER]: counterMode,
  [MODE.TIMER]: timerMode,
  [MODE.CLOCK]: clockMode,
};
/** Modes with a DOM and gestures of their own (a cross of arms); the dial modes are the ones that turn through a select. */
const isDialMode = (mode) => mode === MODE.ROTARY || mode === MODE.ROTIFERA || mode === MODE.PLANUM;
/** The orbisshift: a handle with a full ring of places and no bar (it has a DOM and gestures of its own, too). */
const isOrbisMode = (mode) => mode === MODE.ORBIS;
const isCrossMode = (mode) => mode === MODE.TRAVERSE || isDialMode(mode) || isOrbisMode(mode);
const NOTICES = {
  [NOTICE.TIME_ONLY]: "timer: an input_datetime without a date cannot be used as a countdown target (use has_date or input_date)",
  [NOTICE.UNSUPPORTED_ENTITY]: "timer mode supports timer.*, input_datetime.* and input_date.* entities",
  [NOTICE.INVALID_RANGE]: "counter: the maximum must be greater than the minimum (check counter.min / counter.max or the entity attributes)",
  [NOTICE.INVALID_VALUE_RANGE]: "value: the maximum must be greater than the minimum (check min / max or the entity attributes); the bar cannot be dragged",
};

export class SlabtonCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = null;
    this._hass = null;
    this._refs = null;
    this._mode = null;
    this._traverse = null;
    this._varKeys = [];
    this._interactions = [];
    // Stickshift points: rebuilt whenever the list of states changes, so they are kept apart.
    this._pointInteractions = [];
    this._pending = null;
    this._pendingTimer = null;
    this._dragPos = null;
    this._dragStartPos = 0;
    // True while the entity is unavailable and the config does not allow actions then (set by `_update`).
    this._blocked = false;
    this._lastCall = { key: "", at: 0 };
    this._tick = null;
    this._pulse = new Pulse();
    // Timer start / end actions: no re-entry, and the end time whose end action the card ran by cancelling.
    this._runningTimerAction = false;
    this._endRanFor = null;
    // A point action runs while another one is running: no re-entry (see `_runPointAction`).
    this._runningPointAction = false;
    this._noticed = new Set();
    this._onVisibility = () => this._handleVisibility();
  }

  static getConfigElement() {
    return document.createElement(EDITOR_TAG);
  }

  static getStubConfig(hass) {
    const entity = Object.keys(hass?.states ?? {}).find((id) => STUB_DOMAINS.includes(id.split(".")[0]));
    return { type: `custom:${CARD_TAG}`, entity: entity ?? "" };
  }

  setConfig(raw) {
    const config = normalizeConfig(raw);
    this._teardown();
    this._config = config;
    this._mode = MODES[config.mode];
    if (isCrossMode(config.mode)) {
      this._setCross(config);
      return;
    }
    this._varKeys = applyVars(this, config, this._varKeys);
    this._refs = renderCard(this.shadowRoot, config, buildCss());
    this._bind();
    this._watchLabels();
    if (this._hass) this._update();
  }

  /**
   * Traverseshift, Rotaryshift, Rotiferashift and Planumshift: their own DOM and gestures (see `traverse.js`, `rotary.js`, `rotifera.js`,
   * `planum.js`); the card only runs their actions and passes the hass on. All live in `this._traverse`; the rotiferashift is a rotaryshift
   * with levels and a cross, the planumshift one with levels that are pages of a ring of buttons.
   */
  _setCross(config) {
    const rotary = isDialMode(config.mode);
    const orbis = isOrbisMode(config.mode);
    // No mode module: they have no view, edge or step of their own (`_runAction` only asks `edgeOf`, which a bare object lacks).
    this._mode = { id: config.mode };
    this._refs = null;
    const vars = orbis ? orbisVars(config) : (rotary ? rotaryVars(config) : traverseVars(config));
    for (const key of this._varKeys) this.style.removeProperty(key);
    for (const [key, value] of Object.entries(vars)) this.style.setProperty(key, value);
    this._varKeys = Object.keys(vars);
    const mount = orbis ? mountOrbis : (rotary ? mountRotary : mountTraverse);
    this._traverse = mount(this.shadowRoot, withRememberedLevel(config), { run: (action) => this._runAction(action) });
    if (this._hass) this._traverse.update(this._hass);
  }

  set hass(hass) {
    const previous = this._hass;
    this._hass = hass;
    if (!this._config) return;
    if (previous && !this._relevantChanged(previous, hass)) return;
    this._update();
  }

  get hass() {
    return this._hass;
  }

  /** Masonry size in units of `CARD_UNIT_PX`: the base size plus the units the content needs beyond it. */
  getCardSize() {
    if (this._config?.mode === MODE.TRAVERSE) return traverseCardSize(this._config, CARD_UNIT_PX);
    if (isDialMode(this._config?.mode)) return rotaryCardSize(this._config, CARD_UNIT_PX);
    if (isOrbisMode(this._config?.mode)) return orbisCardSize(this._config, CARD_UNIT_PX);
    const base = this._baseCardSize();
    return base + this._extraUnits(base);
  }

  /**
   * Sections view: the width in columns, the height from the content (`rows: "auto"`); a `grid_options:` of the user wins per key.
   * A vertical card whose handle is wider than the default columns gets more columns, and cannot shrink below them.
   */
  getGridOptions() {
    if (this._config?.mode === MODE.TRAVERSE) return traverseGridOptions(this._config);
    if (isDialMode(this._config?.mode)) return rotaryGridOptions(this._config);
    if (isOrbisMode(this._config?.mode)) return orbisGridOptions(this._config);
    if (this._config?.orientation !== "vertical") return { ...GRID.horizontal };
    const columns = gridColumns(this._config);
    return columns > GRID.vertical.columns ? { ...GRID.vertical, columns, min_columns: columns } : { ...GRID.vertical };
  }

  _baseCardSize() {
    return this._config?.orientation === "vertical" ? CARD_SIZE.vertical : CARD_SIZE.horizontal;
  }

  /**
   * Extra masonry units on top of the base size: how far the card's height need (bar, handle and its overhang)
   * exceeds the height of the base size (`CARD_UNIT_PX` per unit), minus a small tolerance. A thin bar leaves room
   * in the base size, so a handle sticking out of it costs nothing until that room is used up. Not counted: the
   * header and the info line of a vertical card.
   */
  _extraUnits(baseUnits) {
    if (!this._config) return 0;
    const overflow = cardHeightPx(this._config) - GRID_FIT_TOLERANCE_PX - CARD_UNIT_PX * baseUnits;
    return overflow > 0 ? Math.ceil(overflow / CARD_UNIT_PX) : 0;
  }

  connectedCallback() {
    document.addEventListener("visibilitychange", this._onVisibility);
    this._watchLabels();
    this._traverse?.resume?.();
    if (this._config && this._refs) this._update();
  }

  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this._onVisibility);
    this._labelObserver?.disconnect();
    this._clearPending();
    this._stopTick();
    this._traverse?.cancel();
  }

  // --- clock tick ---------------------------------------------------------

  /** Run the 1 s tick only while it is needed, the card is on screen and the page is visible. */
  _syncTick(view) {
    const wanted = this.isConnected && !document.hidden
      && (this._mode.needsTick?.(view) === true || this._pulse.active);
    if (wanted && this._tick === null) this._tick = setInterval(() => this._update(), TICK_MS);
    else if (!wanted) this._stopTick();
  }

  _stopTick() {
    if (this._tick !== null) clearInterval(this._tick);
    this._tick = null;
  }

  _handleVisibility() {
    if (document.hidden) this._stopTick();
    else this._update();
  }

  // --- timer expiry (pulse) -----------------------------------------------

  /** Sample the timer and let the pulse start or end; a timer that ran out runs `timer.end_action`. Only `_update()` calls this. */
  _advance(now) {
    if (!this._mode.timing) return;
    const ctx = this._context(now, false);
    const expired = this._pulse.advance(this._mode.timing(this._config, this._stateObj(), ctx), now, this._config.timer);
    // A cancel that already ran the end action may land within the expiry tolerance: that end counts once.
    if (!expired || this._pulse.firedFor === this._endRanFor) return;
    this._endRanFor = this._pulse.firedFor;
    this._runTimerAction(this._config.timer.end_action);
  }

  /** Run `timer.start_action` / `timer.end_action` (a missing one does nothing; one that starts the timer again cannot loop). */
  _runTimerAction(action) {
    if (!hasAction(action) || this._runningTimerAction) return;
    this._runningTimerAction = true;
    try {
      this._runAction(action);
    } finally {
      this._runningTimerAction = false;
    }
  }

  /**
   * Edge of the timer run that `action` causes (`timerMode.edgeOf`), or null: the start action runs before
   * `timer.start`, the end action after `timer.cancel` (the device must not stay on).
   */
  _timerEdge(action) {
    if (this._runningTimerAction || !this._mode.edgeOf) return null;
    return this._mode.edgeOf(this._config, this._stateObj(), action);
  }

  /**
   * Remember the end time of the timer run the card cancels: its end action runs with the cancel. Returns true when
   * that end action already ran for this run (the timer expired just before a late hold).
   */
  _markEndRan() {
    const timing = this._mode.timing?.(this._config, this._stateObj(), this._context(Date.now(), false));
    const finishesAt = timing?.finishesAt ?? null;
    const alreadyRan = finishesAt != null && finishesAt === this._endRanFor;
    this._endRanFor = finishesAt;
    return alreadyRan;
  }

  /** A tap ends the pulse and does nothing else. Returns true when a pulse was running. */
  _dismissExpired() {
    if (!this._pulse.dismiss()) return false;
    this._update();
    return true;
  }

  // --- state helpers ------------------------------------------------------

  _entities() {
    // A rotiferashift has no entity of its own: every level brings one (and its rules may read more).
    if (this._config.mode === MODE.ROTIFERA) return rotiferaEntities(this._config);
    // A planumshift follows the entities of the items of all its levels (the ring shows the active level; the others stay current), and those
    // of the rules of its items and levels.
    if (this._config.mode === MODE.PLANUM) return planumEntities(this._config);
    // An orbis follows its select and the entities of the rules of its options.
    if (isOrbisMode(this._config.mode)) return orbisEntities(this._config);
    if (isCrossMode(this._config.mode)) return [this._config.entity].filter(Boolean);
    const switches = Object.values(this._config.switches).map((s) => s.entity);
    const zones = Object.values(this._config.handle_zones).map((z) => z.entity);
    // Stickshift points show the state of their own entity: a change of it redraws the card, too.
    const points = this._config.stickshift ? this._config.states.map((state) => state.entity) : [];
    // The target marker follows its own entity.
    const target = this._config.target?.entity;
    // The charge flow follows the charging entity.
    const charging = this._config.bar_charging_entity;
    // Both bars of a `double:` card follow their own entity.
    const double = this._config.double ? [this._config.double.start.entity, this._config.double.end.entity] : [];
    return [this._config.entity, this._config.bar_entity, target, charging, ...double, ...switches, ...zones, ...points].filter(Boolean);
  }

  _relevantChanged(previous, next) {
    return this._entities().some((id) => previous.states?.[id] !== next.states?.[id]);
  }

  _stateObj() {
    return this._hass?.states?.[this._config.entity];
  }

  /** Optimistic value until the entity reports a new state (or a timeout). Pure read. */
  _pendingValue() {
    if (!this._pending || this._pending.base !== this._stateObj()) return null;
    return this._pending.value;
  }

  /**
   * Drop a pending value the entity has already replaced, unless the mode keeps it (a cover still travelling to
   * it): then it is bound to the new state and the timeout is extended to the length of a travel.
   */
  _expirePending() {
    if (!this._pending) return;
    const stateObj = this._stateObj();
    if (this._pending.base === stateObj) return;
    if (this._mode.keepsPending?.(this._config, stateObj, this._pending.value, this._pending.origin)) {
      this._pending = { ...this._pending, base: stateObj };
      // null: the mode keeps the running timer, undefined: the length of a travel.
      const keptMs = this._mode.keptPendingTimeoutMs?.(this._config);
      if (keptMs !== null) this._armPendingTimer(keptMs ?? TRAVEL_PENDING_TIMEOUT_MS);
      return;
    }
    this._clearPending();
  }

  _setPending(value) {
    this._clearPending();
    // `origin` stays the state before the input; `base` follows each update that keeps the value.
    const stateObj = this._stateObj();
    this._pending = { value, base: stateObj, origin: stateObj };
    this._armPendingTimer(this._mode.pendingTimeoutMs?.(this._config) ?? PENDING_TIMEOUT_MS);
  }

  _armPendingTimer(ms) {
    clearTimeout(this._pendingTimer);
    this._pendingTimer = setTimeout(() => {
      this._clearPending();
      if (this._config) this._update();
    }, ms);
  }

  _clearPending() {
    this._pending = null;
    clearTimeout(this._pendingTimer);
    this._pendingTimer = null;
  }

  _context(now, expired) {
    const hass = this._hass;
    return {
      now,
      lang: resolveLanguage(hass),
      locale: resolveLocale(hass),
      hassTimeZone: hass?.config?.time_zone ?? null,
      expired,
    };
  }

  /** Mode view plus the parts the card adds: separate bar entity, texts, pulse state. Pure read. */
  _view(now = Date.now()) {
    const config = this._config;
    const stateObj = this._stateObj();
    const ctx = { ...this._context(now, this._pulse.active), dragPos: this._dragPos };
    const view = this._mode.view(config, stateObj, this._pendingValue() ?? undefined, ctx);
    const decorated = this._decorate(view, stateObj, ctx);
    return config.double ? this._withDouble(decorated) : decorated;
  }

  /**
   * `double:` card: the view of the card's own entity gives way to the two sides. Nothing is unavailable or blocked as a whole (a side
   * that cannot be read shows an empty bar and "–"); the aria text names both values.
   */
  _withDouble(decorated) {
    const config = this._config;
    const sides = ["start", "end"].map((key) => {
      const side = config.double[key];
      const state = this._hass?.states?.[side.entity];
      const reading = measureSide(side, state, config.decimals);
      const name = side.name ?? state?.attributes?.friendly_name ?? "";
      const values = { name, state: state?.state ?? "", value: reading.text };
      const label = side.text ? renderTemplate(side.text, values, MODE.VALUE) : reading.text;
      // The second text beside the bar (`label_text`); a template that cannot be used shows the name.
      const labelText = side.label?.text ? renderTemplate(side.label.text, values, MODE.VALUE) : name;
      return { key, ...reading, name, label, ...(side.label ? { labelText } : {}) };
    });
    const geometry = doubleGeometry(
      config.double.zero, sides[0].frac, sides[1].frac, config.orientation === "horizontal", config.direction === "rtl",
    );
    const ariaText = sides.map((side) => [side.name, stripUnitMarks(side.text)].filter(Boolean).join(" ")).join(", ");
    return {
      ...decorated,
      unavailable: false,
      blocked: false,
      unavailableText: null,
      fillPos: 0,
      originPos: 0,
      targetPos: null,
      color: null,
      barColor: null,
      textColor: null,
      text: "",
      positionText: "",
      ariaText,
      double: { sides, geometry },
    };
  }

  /** Position 0..1 where the fill starts (`bar.origin`); 0 = start of the bar. Only the value bar has one. */
  _originPos(stateObj, barState) {
    const config = this._config;
    if (config.bar_origin === "min" || (config.mode !== MODE.VALUE && !config.bar_entity)) return 0;
    const { min, max } = config.bar_entity
      ? valueMode.range(config, barState, config.bar_attribute ?? undefined)
      : valueMode.range(config, stateObj);
    return originFraction(config.bar_origin, min, max);
  }

  /** Position 0..1 of the `target:` value on the range of the bar (the bar entity, else the main entity), or null. */
  _targetPos(stateObj, barState) {
    const { target, bar_entity: barEntity, bar_attribute: barAttribute } = this._config;
    if (!target) return null;
    const targetState = this._hass?.states?.[target.entity];
    return barEntity
      ? valueMode.targetFraction(this._config, barState, barAttribute ?? undefined, targetState, target.attribute)
      : valueMode.targetFraction(this._config, stateObj, undefined, targetState, target.attribute);
  }

  /** Screen reader text of the `target:` value ("target 75 %"), or null without a readable target. */
  _targetAria(lang) {
    const target = this._config.target;
    if (!target) return null;
    const reading = valueMode.measure(this._config, this._hass?.states?.[target.entity], undefined, target.attribute ?? undefined);
    return reading.valid ? t(lang, "aria.target", { value: stripUnitMarks(reading.text) }) : null;
  }

  _decorate(view, stateObj, ctx) {
    const config = this._config;
    const barState = config.bar_entity ? this._hass?.states?.[config.bar_entity] : null;
    const bar = config.bar_entity ? valueMode.measure(config, barState, undefined, config.bar_attribute ?? undefined) : null;
    // A bar attribute that cannot be read is shown like an unavailable entity, but never blocks the actions.
    const barBroken = Boolean(config.bar_attribute && bar && !bar.valid);
    // No readable value: an empty bar, not a fill from the bar start to the origin.
    const valueInvalid = Boolean(view.unavailable) || Boolean(bar && !bar.valid);
    const unavailableKey = view.unavailable
      ? (unavailableReason(stateObj) ?? "invalid")
      : (barBroken ? (unavailableReason(barState) ?? "attribute") : null);
    const values = {
      name: config.name ?? stateObj?.attributes?.friendly_name ?? "",
      state: stateObj?.state ?? "",
      value: view.text,
      ...view.values,
      ...(bar ? { value: bar.text } : {}),
    };
    this._notify(view.notice);
    // State mode, bar attribute of the main entity: the handle sits on the measured value like in the value mode
    // (the state position of a cover or climate entity means nothing here). A separate `bar.entity` keeps the
    // handle on the state.
    const handleOnBar = Boolean(bar?.valid && config.bar_own_attribute && config.mode === MODE.STATE);
    const pos = handleOnBar ? resolveHandlePosition(config, bar.frac, bar.frac > 0) : view.pos;
    const zone = config.handle_zones[zoneOf(pos)];
    const zoneState = zone ? matchState(zone.states, zone.entity ? this._hass?.states?.[zone.entity] : null) : null;
    // Stickshift: the active point with an own entity shows that entity's state (above the zone and the main state).
    const pointState = this._pointMatch(this._activeEntry());
    const targetAria = this._targetAria(ctx.lang);
    const barColor = this._barColor(view, bar);
    return {
      ...view,
      // The handle keeps the color of the state (`color`); only a value bar's handle follows the bar (it shows that value).
      color: this._config.mode === MODE.VALUE ? barColor : view.color,
      barColor,
      textColor: this._barTextColor(view, bar),
      ariaText: targetAria && view.ariaText ? `${view.ariaText}, ${targetAria}` : view.ariaText,
      icon: pointState?.icon ?? zoneState?.icon ?? zone?.icon ?? view.icon,
      iconColor: pointState?.color ?? zoneState?.color ?? this._stickshiftIconColor(view),
      pos,
      unavailable: Boolean(view.unavailable) || barBroken,
      blocked: Boolean(view.unavailable),
      unavailableText: unavailableKey ? t(ctx.lang, `unavailable.${unavailableKey}`) : null,
      fillPos: bar ? bar.frac : view.fillPos,
      originPos: valueInvalid ? 0 : this._originPos(stateObj, barState),
      targetPos: this._targetPos(stateObj, barState),
      chargeFlow: config.bar_charging_entity ? chargeFlow(this._hass?.states?.[config.bar_charging_entity]) : null,
      modeFillPos: view.fillPos,
      scaleLabels: this._boundScaleLabels(barState),
      scaleRange: this._boundScaleRange(barState),
      gradientRange: this._gradientRange(stateObj, barState),
      // A travelling cover pulses like an expired timer, but only with `animation: pulse` (opt-in).
      expired: ctx.expired || Boolean(view.moving && config.animation === ANIMATION_PULSE),
      barText: config.bar_text ? renderTemplate(config.bar_text, values, config.mode) : null,
      info: config.timer.info ? renderTemplate(config.timer.info, values, config.mode) : null,
    };
  }

  /**
   * Color of the bar: the `thresholds` color of the value of a separate bar (entity or attribute) when it is readable, else the
   * color of the view (the state color; in the value mode the view colors by the card's own value, which a separate bar does not show).
   * It reaches the bar and its fill (`--slabton-active-color`); the handle takes `view.color` (see `_decorate`).
   */
  _barColor(view, bar) {
    const { thresholds, mode } = this._config;
    if (!bar || !thresholds) return view.color ?? null;
    const own = mode === MODE.VALUE ? null : (view.color ?? null);
    return (bar.valid ? valueMode.thresholdColor(thresholds, bar.value) : null) ?? own;
  }

  /**
   * Text color of the `thresholds` entry that holds the value of the bar (same source as `_barColor`: a separate bar's value
   * when there is one, else the card's own value in the view), or null. It reaches the outside text and `bar_text`.
   */
  _barTextColor(view, bar) {
    const { thresholds } = this._config;
    if (!bar || !thresholds) return view.textColor ?? null;
    return (bar.valid ? valueMode.thresholdEntry(thresholds, bar.value)?.textColor : null) ?? null;
  }

  /** Stickshift: icon color of the handle on the active point (`active_color`, else the color of the state). */
  _stickshiftIconColor(view) {
    const sx = this._config.stickshift;
    // No active point (state not among the points): nothing to mark.
    return sx && this._activeEntry() ? (sx.active_color ?? view.color ?? null) : null;
  }

  /**
   * Texts of the scale labels that follow the range of the bar entity (its `min` / `max` attributes), or null
   * when no label does. A range that is not valid (max <= min) leaves both texts empty. Without a usable bar state
   * (missing or unavailable: HA drops its attributes) the labels keep their last text instead of falling back to
   * the configured range.
   */
  _boundScaleLabels(barState) {
    const range = this._boundRange(barState);
    if (!range) return null;
    const { min, max } = range;
    if (!(max > min)) return { min: "", max: "" };
    return { min: min.toFixed(this._config.decimals), max: max.toFixed(this._config.decimals) };
  }

  /**
   * Range of the bar entity (`{min, max, decimals}`) for the labels between the ends and the zero label, which the render step
   * computes itself; null when no label follows the range or the bar state cannot be used (same rule as `_boundScaleLabels`).
   */
  _boundScaleRange(barState) {
    const labels = this._config.scale?.labels;
    if (!labels?.some((label) => label.bound === SCALE_BOUND.TICK || label.bound === SCALE_BOUND.ZERO)) return null;
    const range = this._boundRange(barState);
    return range ? { ...range, decimals: this._config.decimals } : null;
  }

  /**
   * `{min, max}` for `bar.gradient`: the range of the entity the bar measures (a separate bar entity, else the card's own),
   * so an entity with `min` / `max` attributes (`input_number`) fits without them in the config. Null without a gradient or a usable state.
   */
  _gradientRange(stateObj, barState) {
    const config = this._config;
    if (!config.bar_gradient) return null;
    const source = config.bar_entity ? barState : stateObj;
    if (!source || isUnavailable(source)) return null;
    const entityId = config.bar_entity ?? config.entity;
    return valueMode.range(config, { entity_id: entityId, ...source }, config.bar_attribute ?? undefined);
  }

  /** `{min, max}` of the bar entity when a scale label follows it and its state is usable, else null. */
  _boundRange(barState) {
    const config = this._config;
    if (!config.scale?.labels?.some((label) => label.bound)) return null;
    if (!barState || isUnavailable(barState)) return null;
    const { min, max } = valueMode.range(config, { entity_id: config.bar_entity, ...barState }, config.bar_attribute ?? undefined);
    return { min, max };
  }

  /** Log a mode notice once per config. */
  _notify(notice) {
    if (!notice || this._noticed.has(notice)) return;
    this._noticed.add(notice);
    warn(NOTICES[notice] ?? notice);
  }

  _update() {
    if (this._traverse) {
      this._traverse.update(this._hass);
      return;
    }
    if (!this._config || !this._refs) return;
    this._expirePending();
    const now = Date.now();
    this._advance(now);
    const view = this._view(now);
    this._blocked = Boolean(view.blocked) && !this._config.allow_unavailable_actions;
    updateView(this._refs, this._config, view, { dragPos: this._dragPos });
    this._syncNoDrag();
    updateSwitches(this._refs, this._config, this._hass);
    this._syncStickshift();
    this._syncTick(view);
  }

  // --- stickshift ---------------------------------------------------------

  /** Value of the active state: the optimistic value while a change is pending, else the entity's state. */
  _currentValue() {
    return stateMode.currentValue(this._config, this._stateObj(), this._pendingValue());
  }

  /** The state entry (with its own actions) for `value`, else undefined. */
  _stateEntry(value) {
    return stateMode.resolveStates(this._config, this._stateObj()).find((entry) => entry.value === value);
  }

  /** Stickshift only: the entry of the active state (its actions rank above the zone's and the card's). */
  _activeEntry() {
    return this._config.stickshift ? this._stateEntry(this._currentValue()) : undefined;
  }

  /** The `states` entry of the point's own entity that matches its current state, else null (no own entity). */
  _pointMatch(entry) {
    if (!entry?.entity || !entry.states?.length) return null;
    return matchState(entry.states, this._hass?.states?.[entry.entity]);
  }

  /**
   * The point as shown: a media key gets its translated name as label; icon, color and text of the matching state of
   * the point's own entity win over its own.
   */
  _pointDisplay(entry) {
    const named = entry.labelKey ? { ...entry, label: t(resolveLanguage(this._hass), entry.labelKey) } : entry;
    const match = this._pointMatch(named);
    if (!match) return named;
    return { ...named, icon: match.icon ?? named.icon, color: match.color ?? named.color, text: match.text ?? named.text };
  }

  /** Keep the points in step with the states of the entity; they are rebuilt only when the list changed. */
  _syncStickshift() {
    if (!this._config.stickshift) return;
    const all = stateMode.resolveStates(this._config, this._stateObj()).map((entry) => this._pointDisplay(entry));
    // Fewer than two states leave nothing to choose from.
    const states = all.length >= 2 ? all : [];
    if (this._refs.pointSignature !== stickshiftSignature(states)) this._rebuildPoints(states);
    updatePointContent(this._refs, states);
    updatePoints(this._refs, states.findIndex((entry) => entry.value === this._currentValue()), this._blocked);
  }

  _rebuildPoints(states) {
    for (const interaction of this._pointInteractions) interaction.destroy();
    const buttons = renderPoints(this._refs, this._config, states);
    this._pointInteractions = buttons.map((button, i) => this._bindPoint(button, states[i]));
  }

  _bindPoint(button, state) {
    const config = this._config;
    return createInteraction({
      horizontal: config.orientation === "horizontal",
      reversed: config.direction === "rtl",
      handle: button,
      // Double tap and hold belong to the active point (the handle): an inactive point only selects its state.
      hasDoubleTap: () => !this._blocked && this._isActivePoint(state) && hasAction(state.double_tap_action),
      hasHold: () => !this._blocked && this._isActivePoint(state) && hasAction(state.hold_action),
      onTap: () => this._pointTap(state, button),
      onDoubleTap: () => this._runPointAction(state, "double_tap_action"),
      onHold: () => this._runPointAction(state, "hold_action"),
      onStep: (step) => this._step(step),
    });
  }

  /**
   * Tap on a point. An inactive point selects its state at once (any distance) and then runs its own tap action;
   * the active point only runs its own action (else the card's or the mode's default), without a state change.
   * An action point (previous / next track) only runs its service: no pending value, it never becomes active.
   */
  _pointTap(state, button) {
    if (this._blocked) return;
    if (state.momentary) {
      this._runActionPoint(stateMode.selectAction(this._config, state.value), button);
      return;
    }
    if (state.value === this._currentValue()) {
      this._runTrigger("tap_action");
      return;
    }
    this._runAction(stateMode.selectAction(this._config, state.value));
    this._setPending(state.value);
    this._runPointAction(state, "tap_action");
    this._update();
  }

  /**
   * Run an action point's service and light the point up. Every tap counts (two quick taps on "next" skip two
   * tracks), so the duplicate filter of `_call` is reset first.
   */
  _runActionPoint(action, button) {
    this._lastCall = { key: "", at: 0 };
    this._runAction(action);
    this._flashPoint(button);
  }

  /** Short light-up of an action point: its handle does not move, so this is the only sign that it ran. */
  _flashPoint(button) {
    if (!button) return;
    button.classList.remove("flash");
    void button.offsetWidth; // restart the animation on a quick second tap
    button.classList.add("flash");
    setTimeout(() => button.classList.remove("flash"), POINT_FLASH_MS);
  }

  _isActivePoint(state) {
    return state.value === this._currentValue();
  }

  /** Run the own action of a point (double tap and hold only run on the active point, never change the state). */
  _runPointAction(entry, kind) {
    if (this._blocked || !this._config.stickshift) return;
    const action = entry?.[kind];
    // A point action that cycles lands on the next point, whose action may cycle again: no re-entry.
    if (!hasAction(action) || this._runningPointAction) return;
    this._runningPointAction = true;
    try {
      this._runAction(action);
    } finally {
      this._runningPointAction = false;
    }
  }

  /** The handle arrived on the point of `value` (drag, key or cycle): run that point's tap action. */
  _runArrivalAction(value) {
    // The timer swipe's pending ("on" / "off") is a display value, never a state entry.
    if (this._config.stickshift && this._mode.id !== MODE.TIMER) this._runPointAction(this._stateEntry(value), "tap_action");
  }

  /** Timer card with both a start and an end action (the swipe layout); other timer cards stay as they were. */
  _timerSwitchLike() {
    const { start_action: start, end_action: end } = this._config.timer;
    return this._mode.id === MODE.TIMER && Boolean(start && end);
  }

  /**
   * Value mode and the timer swipe layout: `nodrag` (normal touch scrolling over the handle) follows what can really
   * be dragged now, not only the config: a read-only bar, a fixed handle or an invalid range cannot be dragged
   * either. Only the cursor and `touch-action` change, never a size.
   */
  _syncNoDrag() {
    if (this._mode.id !== MODE.VALUE && !this._timerSwitchLike()) return;
    this._refs.root.classList.toggle("nodrag", !this._mode.isDraggable(this._config, this._stateObj()));
  }

  // --- interaction --------------------------------------------------------

  /** Thin the scale labels again when the card changes its size (only cards whose labels can be thinned). */
  _watchLabels() {
    this._labelObserver?.disconnect();
    this._labelObserver = null;
    if (!this.isConnected || !this._refs?.optionalLabels?.length || typeof ResizeObserver === "undefined") return;
    this._labelObserver = new ResizeObserver(() => thinLabels(this._refs, this._config));
    this._labelObserver.observe(this._refs.bar);
  }

  _teardown() {
    this._traverse?.destroy();
    this._traverse = null;
    this._labelObserver?.disconnect();
    for (const interaction of [...this._interactions, ...this._pointInteractions]) interaction.destroy();
    this._interactions = [];
    this._pointInteractions = [];
    this._clearPending();
    this._stopTick();
    this._dragPos = null;
    this._blocked = false;
    this._pulse.reset();
    this._runningTimerAction = false;
    this._endRanFor = null;
    this._noticed.clear();
  }

  /**
   * Own action of the active stickshift point, else of the handle zone the handle sits in, else the card action,
   * else the mode default.
   */
  _actionFor(kind) {
    const zone = this._config.handle_zones[zoneOf(this._view().pos)];
    return this._activeEntry()?.[kind] ?? zone?.[kind] ?? this._config[kind]
      ?? this._mode.defaultActions(this._config, this._stateObj())[kind];
  }

  /**
   * Run the action for `kind`; an action of a zone with its own entity acts on that entity (like a switch). An
   * action of a point carries its own `entity` and never takes the zone's.
   */
  _runTrigger(kind) {
    const zone = this._config.handle_zones[zoneOf(this._view().pos)];
    const zoneOwn = !this._activeEntry()?.[kind] && zone?.[kind];
    this._runAction(this._actionFor(kind), zoneOwn ? (zone.entity ?? undefined) : undefined);
  }

  _bind() {
    const { handle, rail, switches } = this._refs;
    const config = this._config;
    const horizontal = config.orientation === "horizontal";
    const common = { horizontal, reversed: config.direction === "rtl" };
    if (config.double) {
      this._bindDouble(common);
      return;
    }

    // Without a handle shape the bar itself takes the taps (a handle that is no control cannot).
    this._interactions.push(createInteraction({
      ...common,
      handle: config.handle_shape === HANDLE_NONE ? this._refs.bar : handle,
      // The switches and the touch target of the handle text sit inside the bar: their taps and keys are theirs alone.
      ignore: (event) => Boolean(event.target?.closest?.(".sw, .h-hit")),
      rail,
      handleLength: handleDimensions(config).along,
      isDraggable: () => !this._blocked && this._mode.isDraggable(config, this._stateObj()),
      hasDoubleTap: () => !this._blocked && hasAction(this._actionFor("double_tap_action")),
      hasHold: () => !this._blocked && hasAction(this._actionFor("hold_action")),
      onTap: () => this._handleTap(),
      onDoubleTap: () => {
        if (!this._blocked) this._runTrigger("double_tap_action");
      },
      onHold: () => {
        if (!this._blocked) this._runTrigger("hold_action");
      },
      onDragStart: () => {
        // The logical position of the mode (lock: locked or not), not the measured bar value.
        this._dragStartPos = this._view().modeFillPos;
        this._refs.root.classList.add("dragging");
      },
      onDrag: (frac) => {
        this._dragPos = frac;
        this._update();
      },
      onDragEnd: (frac) => this._endDrag(frac),
      onDragCancel: () => this._endDrag(null),
      onStep: (step) => this._step(step),
    }));

    for (const [slot, button] of Object.entries(switches)) {
      const sw = config.switches[slot];
      const run = (action) => action && this._runAction(action, sw.entity ?? config.entity);
      this._interactions.push(createInteraction({
        ...common,
        handle: button,
        hasDoubleTap: () => hasAction(sw.double_tap_action),
        hasHold: () => hasAction(sw.hold_action),
        onTap: () => run(sw.tap_action ?? (sw.entity ? { action: ACTION.TOGGLE } : null)),
        onDoubleTap: () => run(sw.double_tap_action),
        onHold: () => run(sw.hold_action),
      }));
    }

    if (this._refs.textHit) this._interactions.push(this._bindText(this._refs.textHit, common));
  }

  /** `double:` card: each side has a touch target over its half of the bar (and one beside the bar for its text) with its own tap, double tap and hold action. */
  _bindDouble(common) {
    const { hits, texts, labels } = this._refs.double;
    const outside = this._config.double.text_position === "outside";
    for (const [key, hit] of Object.entries(hits)) {
      const side = this._config.double[key];
      const run = (action) => this._runAction(action ?? { action: ACTION.MORE_INFO }, side.entity);
      // The text beside the bar (`text_position: outside`) and the label (`label_text`, always beside the bar) have a touch target that
      // runs the actions of their side too.
      for (const handle of [hit, outside ? texts[key] : null, labels?.[key]].filter(Boolean)) {
        this._interactions.push(createInteraction({
          ...common,
          handle,
          hasDoubleTap: () => hasAction(side.double_tap_action),
          hasHold: () => hasAction(side.hold_action),
          onTap: () => run(side.tap_action),
          onDoubleTap: () => run(side.double_tap_action),
          onHold: () => run(side.hold_action),
        }));
      }
    }
  }

  /**
   * The handle text outside the bar as a control of its own (its touch target): tap, double tap and hold run the actions of
   * `handle_text_*_action`. No drag and no arrow keys; a card or zone action never runs from here.
   */
  _bindText(hit, common) {
    const actions = this._config.handle_text_actions;
    return createInteraction({
      ...common,
      handle: hit,
      hasDoubleTap: () => !this._blocked && hasAction(actions.double_tap),
      hasHold: () => !this._blocked && hasAction(actions.hold),
      onTap: () => this._runTextAction("tap"),
      onDoubleTap: () => this._runTextAction("double_tap"),
      onHold: () => this._runTextAction("hold"),
    });
  }

  /** Run the action of the handle text for the gesture `kind` (`tap`, `double_tap`, `hold`); locked like the handle's actions. */
  _runTextAction(kind) {
    const action = this._config.handle_text_actions?.[kind];
    if (this._blocked || !hasAction(action)) return;
    this._runAction(action);
  }

  /**
   * Tap on the handle. A locked unavailable card only opens more-info (read-only, cannot misfire).
   * A single tap delayed for double-tap detection that fires after the entity became unavailable
   * ends up here too, so it opens more-info instead of the tap action (harmless).
   */
  _handleTap() {
    if (this._blocked) {
      if (this._config.entity) this._runAction({ action: ACTION.MORE_INFO });
      return;
    }
    if (!this._dismissExpired()) this._runTrigger("tap_action");
  }

  _endDrag(frac) {
    this._refs.root.classList.remove("dragging");
    this._dragPos = null;
    // The entity may have become unavailable during the drag.
    if (frac != null && !this._blocked) this._release(frac, this._dragStartPos);
    this._update();
  }

  /** Apply the mode's release result (drag end or keyboard step). */
  _release(frac, startPos) {
    const result = this._mode.onRelease?.({
      frac,
      startPos,
      config: this._config,
      stateObj: this._stateObj(),
      pending: this._pendingValue() ?? undefined,
    });
    if (!result) return;
    if (result.point !== undefined) {
      this._runActionPoint(result.action, this._refs.points?.[result.point]);
    } else {
      this._runAction(result.action);
    }
    // A result without a pending value leaves the display to the entity.
    if (result.pending === undefined) return;
    this._setPending(result.pending);
    this._runArrivalAction(result.pending);
  }

  /** Arrow keys. Lock mode ignores them on purpose: one stray key press must not (un)lock. */
  _step(direction) {
    if (this._blocked) return;
    if (this._mode.id === MODE.STATE) this._cycle(direction);
    else if (this._mode.id === MODE.VALUE) this._stepValue(direction);
  }

  /** Value mode: one step up or down (only for settable entities, see `valueMode.isDraggable`). */
  _stepValue(direction) {
    const result = valueMode.stepRelease({
      direction,
      config: this._config,
      stateObj: this._stateObj(),
      pending: this._pendingValue() ?? undefined,
    });
    if (!result) return;
    this._runAction(result.action);
    this._setPending(result.pending);
    this._update();
  }

  _cycle(step) {
    if (this._mode.id !== MODE.STATE || this._blocked) return;
    const result = stateMode.cycleAction(this._config, this._stateObj(), step, this._pendingValue() ?? undefined);
    if (!result) return;
    this._runAction(result.action);
    this._setPending(result.value);
    this._runArrivalAction(result.value);
    this._update();
  }

  // --- actions ------------------------------------------------------------

  _runAction(action, entity = this._config.entity) {
    switch (action.action) {
      case ACTION.CYCLE:
        this._cycle(1);
        break;
      case ACTION.CYCLE_BACK:
        this._cycle(-1);
        break;
      case ACTION.TOGGLE: {
        const target = action.entity ?? entity;
        // A switch without its own entity would act on the locked main entity.
        if (this._blocked && target === this._config.entity) break;
        this._call("homeassistant", "toggle", { entity_id: target });
        break;
      }
      case ACTION.PERFORM: {
        const [domain, service] = action.perform_action.split(".");
        const edge = this._timerEdge(action);
        if (edge === timerMode.EDGE.START) this._runTimerAction(this._config.timer.start_action);
        const endRan = edge === timerMode.EDGE.CANCEL && this._markEndRan();
        this._call(domain, service, action.data ?? {}, action.target);
        if (edge === timerMode.EDGE.CANCEL && !endRan) this._runTimerAction(this._config.timer.end_action);
        break;
      }
      case ACTION.MORE_INFO:
        this.dispatchEvent(new CustomEvent("hass-more-info", {
          detail: { entityId: action.entity ?? entity }, bubbles: true, composed: true,
        }));
        break;
      case ACTION.NAVIGATE:
        window.history.pushState(null, "", action.navigation_path);
        window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
        break;
      case ACTION.URL: {
        const url = safeUrl(action.url_path);
        if (url) window.open(url, "_blank", "noopener,noreferrer");
        break;
      }
      default:
        break;
    }
  }

  /** Service call; identical calls within MIN_CALL_INTERVAL_MS are dropped. */
  _call(domain, service, data, target) {
    if (!this._hass) return;
    const key = JSON.stringify([domain, service, data, target]);
    const now = Date.now();
    if (key === this._lastCall.key && now - this._lastCall.at < MIN_CALL_INTERVAL_MS) return;
    this._lastCall = { key, at: now };
    Promise.resolve(this._hass.callService(domain, service, data, target)).catch((error) => {
      console.error(`slabton-card: ${domain}.${service} failed`, error);
    });
  }
}

if (!customElements.get(CARD_TAG)) customElements.define(CARD_TAG, SlabtonCard);
if (!customElements.get(EDITOR_TAG)) customElements.define(EDITOR_TAG, SlabtonCardEditor);

window.customCards = window.customCards || [];
if (!window.customCards.some((card) => card.type === CARD_TAG)) {
  window.customCards.push({
    type: CARD_TAG,
    name: "slABton Card",
    description: "Slider button bar: multi-state switch, swipe to lock/unlock and value display.",
    preview: true,
    documentationURL: "https://github.com/arboeh/slABton",
  });
}

console.info(`%c slabton-card %c v${VERSION} `, "color:#fff;background:#03a9f4;font-weight:700", "color:#03a9f4;background:#fff");
