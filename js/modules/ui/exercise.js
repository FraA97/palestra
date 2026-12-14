/**
 * Exercise management module
 * Handles exercise CRUD operations in editor
 */

import { getSections, addExercise as addExerciseModel, removeExercise as removeExerciseModel, updateExField as updateExFieldModel } from '../data/model.js';
import { renderExercisesInSection, updateSectionHead } from './render.js';
import { autosaveDraft } from '../storage/draft.js';
import { renderSmartSuggestions } from '../parser/suggestions.js';

/**
 * Add a new exercise to a section
 * @param {number} secId - Section ID
 * @returns {void}
 */
export function addExercise(secId) {
  const added = addExerciseModel(secId);
  if (!added) return;

  renderExercisesInSection(secId);
  updateSectionHead(secId);
  autosaveDraft();

  // Focus the name field
  const nameInput = document.getElementById(`ex-name-${added.id}`);
  if (nameInput) {
    nameInput.focus();
  }
}

/**
 * Remove an exercise from a section
 * @param {number} secId - Section ID
 * @param {number} exId - Exercise ID
 * @returns {void}
 */
export function removeExercise(secId, exId) {
  const removed = removeExerciseModel(secId, exId);
  if (!removed) return;

  renderExercisesInSection(secId);
  updateSectionHead(secId);
  autosaveDraft();
}

/**
 * Update an exercise field
 * @param {number} secId - Section ID
 * @param {number} exId - Exercise ID
 * @param {string} field - Field name ('name', 'link', or 'prog-{index}')
 * @param {string} value - New value
 * @returns {boolean} True if updated
 */
export function updateExField(secId, exId, field, value) {
  const updated = updateExFieldModel(secId, exId, field, value);
  if (!updated) return false;

  if (field.startsWith('prog-')) {
    const idx = field.slice(5);
    const suggestEl = document.getElementById(`suggest-${exId}-${idx}`);
    if (suggestEl) {
      suggestEl.innerHTML = renderSmartSuggestions(secId, exId, idx, value);
    }
  }

  autosaveDraft();
  return true;
}
