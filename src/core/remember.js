// SPDX-License-Identifier: AGPL-3.0-only
// Copyright (C) 2026 arboeh
/**
 * `remember_level` (planumshift and rotiferashift): the level chosen last is kept in the browser. HA gives a card no id, so the key is made
 * of the mode and the names of the levels: cards set up alike share it, other names start over. Without a usable storage nothing is kept.
 */
const PREFIX = "slabton:level:";

const keyOf = (config) => `${PREFIX}${config.mode}:${JSON.stringify(config.levels.map((level) => level.name))}`;

export function saveLevel(config, index) {
  if (!config.remember_level) return;
  try {
    localStorage.setItem(keyOf(config), String(index));
  } catch {
    // Storage blocked or full: the level is then not kept, which is all there is to do.
  }
}

/** The stored level, or null: nothing stored, nothing usable, or no storage. */
function storedLevel(config) {
  try {
    const value = localStorage.getItem(keyOf(config));
    const index = /^\d+$/.test(value ?? "") ? Number(value) : null;
    return index != null && index < config.levels.length ? index : null;
  } catch {
    return null;
  }
}

/** The config the card mounts with: `start_level` is the remembered level, if there is one. */
export function withRememberedLevel(config) {
  const index = config.remember_level ? storedLevel(config) : null;
  return index == null ? config : { ...config, start_level: index };
}
