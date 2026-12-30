// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/*
 * Hover texts for the places that show an icon and no text: the one function every part of the card uses. The native tooltip of the
 * browser (the attribute `title`, in SVG a `<title>` child), so there is nothing to style and a touch screen shows nothing. The text goes
 * in as text, never as markup.
 */

const SVG_NS = "http://www.w3.org/2000/svg";

/** The `<title>` child of an SVG element, or undefined. */
const svgTitle = (el) => [...el.children].find((child) => child.localName === "title");

/**
 * Give `el` the hover text `text`, or take it away (null, undefined or an empty text).
 * @param {Element | null} el - an HTML or SVG element
 * @param {string | null | undefined} text
 */
export function setHint(el, text) {
  if (!el) return;
  const shown = typeof text === "string" && text.trim() !== "" ? text : null;
  if (el.namespaceURI !== SVG_NS) {
    if (shown) el.setAttribute("title", shown);
    else el.removeAttribute("title");
    return;
  }
  let title = svgTitle(el);
  if (!shown) {
    title?.remove();
    return;
  }
  if (!title) {
    title = el.ownerDocument.createElementNS(SVG_NS, "title");
    el.prepend(title);
  }
  title.textContent = shown;
}

/** The hover text of a place with a state: "Name: state" (just the name without a state). */
export const hintText = (name, state) => (state ? `${name}: ${state}` : name);
