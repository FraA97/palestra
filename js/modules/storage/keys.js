/**
 * Centralized storage key builders
 * Ensures consistent key naming across localStorage, IndexedDB, and KV
 */

import { slugify } from '../utils/helpers.js';
import { DRAFT_KEY } from '../utils/constants.js';

/**
 * Build a storage key for a given slug and suffix
 * @param {string} slug - The sheet slug (e.g., client name)
 * @param {string} suffix - The key suffix (notes, history, sets, etc.)
 * @returns {string} - Formatted storage key
 */
export function buildStorageKey(slug, suffix) {
  const cleanSlug = slugify(slug);
  return `palestra_${cleanSlug}_${suffix}`;
}

/**
 * Build all storage keys for a given slug
 * @param {string} slug - The sheet slug
 * @returns {object} - Object with all key names
 */
export function buildAllKeys(slug) {
  const base = `palestra_${slugify(slug)}`;
  return {
    notes: `${base}_notes`,
    history: `${base}_history`,
    sets: `${base}_sets`,
    workoutNote: `${base}_workout_note`,
    activeTab: `${base}_active_tab`,
    backupPrompt: `${base}_backup_prompt`,
    trainerKey: 'gymsheet_trainer_key', // Global, not per-sheet
    pendingEmail: 'gymsheet_pending_email', // Global
    draft: DRAFT_KEY, // Global draft key
  };
}

/**
 * Parse a storage key to extract slug and suffix
 * @param {string} key - Full storage key
 * @returns {{slug: string, suffix: string} | null}
 */
export function parseStorageKey(key) {
  const match = key.match(/^palestra_(.+)_(notes|history|sets|workout_note|active_tab|backup_prompt)$/);
  if (match) {
    return { slug: match[1], suffix: match[2] };
  }
  return null;
}

/**
 * Get the draft storage key (global)
 * @returns {string}
 */
export function getDraftKey() {
  return DRAFT_KEY;
}

/**
 * Check if a key belongs to a specific slug
 * @param {string} key - Storage key
 * @param {string} slug - Slug to check
 * @returns {boolean}
 */
export function keyBelongsToSlug(key, slug) {
  const expectedPrefix = `palestra_${slugify(slug)}_`;
  return key.startsWith(expectedPrefix);
}