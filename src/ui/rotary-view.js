// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Rotaryshift and rotiferashift: what is only markup and numbers, so that `rotary.js` keeps the behaviour. Which arm is the long one, the
 * custom properties of the card, the card size, the start of the fill, the marks of the dial face and the HTML of the card. No state, no
 * listeners.
 */

import { CARD_CHROME_PX, MODE } from "../core/constants.js";
import { dialAngle, gridOptionsForWidth, rotaryHeight, rotaryWidth } from "../core/rotary.js";
import { planumHeight, planumPad, planumWidth } from "../core/planum.js";
import { CROSS_AXIS, rotiferaBarHeight, rotiferaBarWidth, rotiferaHeight, rotiferaPad } from "../core/rotifera.js";
import { planumCss, planumRingHtml } from "./planum.js";
import { headerHtml } from "./render.js";
import { crossPathsHtml, crossPiecesHtml, ringHtml, rotiferaCss, rotiferaGridOptions } from "./rotifera.js";
import { knobClass, traverseVars } from "./traverse.js";

/** Height of the header line in px, for the card size. */
const HEADER_HEIGHT_PX = 36;
/** Place of the marks on the dial face, as parts of the handle size: centre of a label, its longest text, its usual text size. */
const LABEL_RADIUS = 0.305;
/** Icons are small and stand further out than texts (which run along the radius and would touch the rim). */
const ICON_RADIUS = 0.32;
export const LABEL_EXTENT = 0.34;
export const LABEL_FONT = 0.13;
/** Smallest text size on the dial in px, and the width of an average letter in em (letters are set tight, see the style). */
export const MIN_LABEL_FONT_PX = 9;
const LETTER_EM = 0.5;
/** Direction of each arm seen from the middle of the handle, in degrees clockwise from the top: where the active option is turned to. */
export const ARM_ANGLE = Object.freeze({ up: 0, right: 90, down: 180, left: -90 });
/** The two directions of an orientation: the one that steps back, the one that steps on. */
export const AXIS = Object.freeze({ horizontal: { start: "left", end: "right" }, vertical: { start: "up", end: "down" } });

const hasHeader = (config) => config.header_position !== "none" && Boolean(config.name || config.icon);

/**
 * The arm the dial turns towards (long, with the label) and the one back (short), by the direction of the dial: `right` is clockwise, so
 * the long arm lies to the right (horizontal) or up (vertical); `left` to the left or down.
 */
export function armsOf(config) {
  const axis = AXIS[config.orientation];
  const horizontal = config.orientation === "horizontal";
  const forward = (config.rotary.direction === "right") === horizontal ? axis.end : axis.start;
  return { forward, back: forward === axis.end ? axis.start : axis.end };
}

/** Angle at which the active option stands: that of the long arm, so its label reads on in line with the arm. */
export const anchorOf = (config) => ARM_ANGLE[armsOf(config).forward];

/** Masonry units for `getCardSize` (a rotiferashift is higher: the cross arms, and the room its ring needs round the bar). */
export function rotaryCardSize(config, unitPx) {
  let height = config.levels ? rotiferaHeight(config) : rotaryHeight(config);
  if (config.mode === MODE.PLANUM) height = planumHeight(config);
  return Math.ceil((height + CARD_CHROME_PX + (hasHeader(config) ? HEADER_HEIGHT_PX : 0)) / unitPx);
}

/** Sections grid: columns wide enough for the dial, at least the default. */
export function rotaryGridOptions(config) {
  if (config.mode === MODE.PLANUM) return gridOptionsForWidth(planumWidth(config));
  return config.levels ? rotiferaGridOptions(config) : gridOptionsForWidth(rotaryWidth(config));
}

/**
 * Where the fill of the long arm starts, seen from the middle of the handle, in px.
 * At rest it is where the arm meets the circle of the handle: the arm is as thick as `thickness`, so it is a bit before the rim at its corners.
 * A handle moved `sideways` off the arm (a level step) meets it sooner; and the further it has moved, the less of the arm it still covers, so the
 * start slides over to the corner of the cross (half a thickness from the middle) and the arm is filled right up to the crossing, without a
 * gap and with a straight end, not the round one of the arm. The slide is smooth: it is complete once the handle is half a thickness off the bar.
 */
export function fillFrom(config, sideways) {
  const radius = config.handle_size / 2;
  const half = config.thickness / 2;
  const away = Math.abs(sideways);
  const circle = Math.max(0, Math.floor(Math.sqrt(Math.max(0, radius ** 2 - (away + half) ** 2))) - 1);
  const corner = Math.ceil(half);
  const blend = Math.min(1, away / Math.max(1, half));
  // Off the arm the fill never starts before the corner: further in it would show the round end of the arm and run into the cross.
  return `${Math.round(away > 0 ? Math.max(corner, circle + (corner - circle) * blend) : circle)}px`;
}

/** CSS custom properties: those of the cross (same names, so its styles apply), sized to the strip; the length of both arms. */
export function rotaryVars(config) {
  const vars = traverseVars({ ...config, styles: {} });
  const forwardIsEnd = armsOf(config).forward === AXIS[config.orientation].end;
  vars["--rt-start"] = `${forwardIsEnd ? config.back_arm_length : config.arm_length}px`;
  vars["--rt-end"] = `${forwardIsEnd ? config.arm_length : config.back_arm_length}px`;
  // The way the axis can go while the handle slides: from the end of the short reach to the end of the long one, through the middle.
  const reach = { before: forwardIsEnd ? config.back_arm_length : config.arm_length, after: forwardIsEnd ? config.arm_length : config.back_arm_length };
  vars["--rt-path-before"] = `${reach.before}px`;
  vars["--rt-path-len"] = `${reach.before + reach.after}px`;
  // The fill starts where the arm meets the round handle at rest.
  vars["--rt-fill-from"] = fillFrom(config, 0);
  const radius = config.handle_size / 2;
  vars["--rt-text-in"] = `${Math.max(0, config.arm_length - radius) + 6}px`;
  if (config.rotary.sign_color) vars["--rt-sign-color"] = config.rotary.sign_color;
  if (config.rotary.arm_font_size) vars["--rt-arm-font"] = `${config.rotary.arm_font_size}px`;
  // A rotiferashift (it has `levels`) adds a cross arm on each side of the bar: the handle sits `--rt-cross` in from the edge across it.
  // The room its ring needs beyond that is a padding round the bar (`rotaryMarkup`), so these are the sizes of the bar itself.
  const hasCross = config.mode === MODE.ROTIFERA;
  vars["--tr-cross-w"] = `${hasCross ? rotiferaBarWidth(config) : rotaryWidth(config)}px`;
  vars["--tr-cross-h"] = `${hasCross ? rotiferaBarHeight(config) : rotaryHeight(config)}px`;
  if (hasCross) vars["--rt-cross"] = `${config.level_arm_length}px`;
  return { ...vars, ...config.styles };
}

/**
 * One mark of the dial face (a span): its text or icon along its radius, and the sign that takes its place while it is the active one.
 * `parts` is what the option shows as (`{ icon, text }`), `spin` the way the options stand round the dial (1 or -1).
 */
export function dialMark(doc, config, { option, index, count, parts, spin }) {
  const size = config.handle_size;
  const { sign: signKind, dial_font_size: dialFont } = config.rotary;
  const horizontal = config.orientation === "horizontal";
  const axis = AXIS[config.orientation];
  const angle = -spin * dialAngle(index, count);
  const rad = (angle * Math.PI) / 180;
  const item = doc.createElement("span");
  item.className = "k-opt";
  item.dataset.option = option;
  const { text } = parts;
  // A long text is set smaller to fit its place on the radius.
  const base = dialFont ?? LABEL_FONT * size;
  const fit = (LABEL_EXTENT * size) / (Math.max(1, [...text].length) * LETTER_EM);
  // A name that does not fit even at the smallest size gives way to the icon of its level.
  const icon = parts.icon ?? (fit < MIN_LABEL_FONT_PX ? (parts.fallbackIcon ?? null) : null);
  if (icon) {
    const el = doc.createElement("ha-icon");
    el.className = "o-i";
    el.setAttribute("icon", icon);
    item.append(el);
  } else {
    const el = doc.createElement("span");
    el.className = "o-t";
    el.textContent = text;
    const floor = parts.level ? 0 : MIN_LABEL_FONT_PX;
    if (dialFont || fit < base) el.style.fontSize = `${Math.min(base, Math.max(floor, fit)).toFixed(1)}px`;
    item.append(el);
  }
  if (signKind === "arrow") {
    const el = doc.createElement("ha-icon");
    el.className = "o-s arrow";
    el.setAttribute("icon", "mdi:arrow-right");
    item.append(el);
  } else {
    const el = doc.createElement("i");
    el.className = "o-s led";
    item.append(el);
  }
  // The levels of a planumshift can carry a badge (a dot, see `paintBadges` of the dial): it is built hidden, the card shows it.
  if (config.mode === MODE.PLANUM) {
    const badge = doc.createElement("i");
    badge.className = "o-b";
    badge.hidden = true;
    item.append(badge);
  }
  // The text runs along the radius, outwards; with the long arm to the left (or below when vertical) it runs inwards, so it reads upright.
  // Vertical text always reads upwards (bottom to top), so it runs inwards when the long arm is below.
  const inwards = armsOf(config).forward === (horizontal ? axis.start : axis.end);
  item.classList.toggle("flip", inwards);
  const radius = icon ? ICON_RADIUS : LABEL_RADIUS;
  const x = (radius * size * Math.sin(rad)).toFixed(1);
  const y = (-radius * size * Math.cos(rad)).toFixed(1);
  const markRot = angle - 90 + (inwards ? 180 : 0);
  item.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) rotate(${angle - 90}deg)${inwards ? " rotate(180deg)" : ""}`;
  // The icon turns back by the angle of its mark (and, in CSS, by the turn of the face), so it always stands upright.
  item.style.setProperty("--mark-rot", `${markRot}deg`);
  return item;
}

/** CSS padding of the bar of a rotiferashift: the room the ring needs round it (`rotiferaPad`). */
function padStyle(config) {
  const { top, right, bottom, left } = config.mode === MODE.PLANUM ? planumPad(config) : rotiferaPad(config);
  return `padding: ${top}px ${right}px ${bottom}px ${left}px`;
}

/** The arm buttons along the bar: the long one that shows the option (`pc-on`) and the short one back. */
const armHtml = (direction, forward) => (
  `<button type="button" class="pc pc-${direction}${direction === forward ? " pc-on" : " pc-back"}" data-dir="${direction}"><span class="pc-c"><ha-icon class="pc-i"></ha-icon><span class="pc-t" hidden></span></span></button>`
);

/**
 * The whole card as HTML, styles included: the bar with its arms, the cross of a rotiferashift, the ring
 * round the handle (the levels of a rotiferashift, the items of a planumshift) and the handle.
 */
export function rotaryMarkup(config, rotaryCss) {
  const axis = AXIS[config.orientation];
  const horizontal = config.orientation === "horizontal";
  const { forward } = armsOf(config);
  const planum = config.mode === MODE.PLANUM;
  // A plain rotaryshift has neither a cross nor a ring, a rotiferashift has both, a planumshift only the ring.
  const levels = planum ? null : (config.levels ?? null);
  const cross = levels ? CROSS_AXIS[config.orientation] : null;
  let extraCss = levels ? rotiferaCss() : "";
  let ring = levels ? ringHtml(config) : "";
  if (planum) {
    extraCss = planumCss();
    ring = planumRingHtml(config);
  }
  const padded = levels || planum;
  // bar_length full (horizontal only; a vertical one stays auto in the config): the long arm takes the width of the card.
  const full = horizontal && config.bar_length === "full";
  return `
    <style>${rotaryCss}${extraCss}</style>
    <ha-card${config.card_frame === false ? ' class="no-frame"' : ""}>
      <div class="root">
        ${headerHtml(config)}
        ${padded ? `<div class="tr-pad" style="${padStyle(config)}">` : ""}
        <div class="tr ${horizontal ? "tr-h" : "tr-v"}${levels ? " tr-x" : ""}${planum ? " tr-p" : ""}${full ? ` tr-full tr-full-${forward === axis.end ? "right" : "left"}` : ""}">
          <div class="tr-bg"><i class="${horizontal ? "h" : "v"}"></i>${levels ? `<i class="${horizontal ? "v" : "h"}"></i>` : ""}</div>
          ${[axis.start, axis.end].map((direction) => armHtml(direction, forward)).join("")}
          ${cross ? crossPiecesHtml(cross) : ""}
          <i class="tr-edge ${horizontal ? "h" : "v"}"></i>${levels ? `<i class="tr-edge ${horizontal ? "v" : "h"}"></i>` : ""}
          <div class="k-path"></div>${cross ? crossPathsHtml(cross) : ""}
          ${ring}
          <div class="${knobClass(config)}" role="status"><div class="k-dial" aria-hidden="true"></div><ha-icon class="k-icon k-sign" hidden></ha-icon><i class="k-axis"></i><span class="k-sr"></span></div>
        </div>
        ${padded ? "</div>" : ""}
      </div>
    </ha-card>`;
}
