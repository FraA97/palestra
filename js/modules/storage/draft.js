/**
 * Draft management module
 * Handles autosaving, loading, and normalizing drafts
 * Extracted from editor_scheda.html inline script (draft functions)
 */

import { DRAFT_KEY } from '../utils/constants.js';
import { getState, setState } from '../data/model.js';

/**
 * Autosave draft to localStorage (debounced)
 * @param {number} delay - Debounce delay in ms (default: 500)
 * @returns {Promise<void>}
 */
let autosaveTimer = null;
export function autosaveDraft(delay = 500) {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => saveDraft(), delay);
}

/**
 * Save draft to localStorage immediately
 * @returns {Promise<void>}
 */
export async function saveDraft() {
  try {
    const state = getState();
    const draft = {
      sections: state.sections,
      sectionCounter: state.sectionCounter,
      exerciseCounter: state.exerciseCounter,
      progLabels: state.progLabels,
      savedAt: Date.now(),
      version: 1
    };
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch (error) {
    console.error('Failed to save draft:', error);
  }
}

/**
 * Load draft from localStorage
 * @returns {Promise<boolean>} True if loaded successfully
 */
export async function loadDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return false;

    const draft = JSON.parse(raw);
    const normalized = normalizeLoadedDraft(draft);
    setState(normalized);
    return true;
  } catch (error) {
    console.error('Failed to load draft:', error);
    return false;
  }
}

/**
 * Normalize loaded draft for backward compatibility
 * @param {object} draft - Raw draft from localStorage
 * @returns {object} Normalized draft state
 */
export function normalizeLoadedDraft(draft) {
  if (!draft || typeof draft !== 'object') {
    return {
      sections: [],
      sectionCounter: 0,
      exerciseCounter: 0,
      progLabels: ['A'],
      title: '',
      weeks: '',
      _source: 'deterministic',
      _schemaVersion: '1.0'
    };
  }

  const sections = Array.isArray(draft.sections) ? draft.sections : [];
  const normalizedSections = sections.map(sec => ({
    id: Number(sec.id) || 0,
    name: String(sec.name || 'Sezione'),
    open: sec.open !== false,
    exercises: (sec.exercises || []).map(ex => ({
      id: Number(ex.id) || 0,
      name: String(ex.name || ''),
      progs: Array.isArray(ex.progs) ? ex.progs.map(p => String(p || '')) : [],
      link: String(ex.link || '')
    }))
  }));

  return {
    sections: normalizedSections,
    sectionCounter: Number(draft.sectionCounter) || Number(draft._sc) || Math.max(0, ...normalizedSections.map(s => s.id)),
    exerciseCounter: Number(draft.exerciseCounter) || Number(draft._ec) || Math.max(0, ...normalizedSections.flatMap(s => s.exercises.map(e => e.id))),
    progLabels: Array.isArray(draft.progLabels) && draft.progLabels.length > 0
      ? draft.progLabels.map(l => String(l || 'A'))
      : ['A'],
    title: String(draft.title || '').replace(/\.[^.]+$/, ''),
    weeks: String(draft.weeks || ''),
    _source: String(draft._source || 'deterministic'),
    _schemaVersion: String(draft._schemaVersion || '1.0')
  };
}

/**
 * Check if draft exists
 * @returns {boolean} True if draft exists
 */
export function hasDraft() {
  try {
    return !!localStorage.getItem(DRAFT_KEY);
  } catch {
    return false;
  }
}

/**
 * Clear draft from localStorage
 * @returns {void}
 */
export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch (error) {
    console.error('Failed to clear draft:', error);
  }
}

/**
 * Get draft metadata (without loading full data)
 * @returns {object|null} Metadata or null
 */
export function getDraftMetadata() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;

    const draft = JSON.parse(raw);
    return {
      savedAt: draft.savedAt || 0,
      sectionCount: (draft.sections || []).length,
      exerciseCount: (draft.sections || []).reduce((sum, sec) => sum + (sec.exercises || []).length, 0),
      programCount: (draft.progLabels || []).length,
      version: draft.version || 1
    };
  } catch {
    return null;
  }
}