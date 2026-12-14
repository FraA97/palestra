/**
 * Program management module
 * Handles program CRUD operations in editor
 */

import { addProgram as addProgramModel, removeProgram as removeProgramModel, renameProgram as renameProgramModel, getProgLabels } from '../data/model.js';
import { renderProgTags, renderSections } from './render.js';
import { autosaveDraft } from '../storage/draft.js';
import { uiConfirm, uiAlert } from './dialog.js';
import { showToast } from './toast.js';

/**
 * Add a new program
 * @returns {string} New program label
 */
export function addProgram() {
  const label = addProgramModel();
  renderProgTags();
  renderSections();
  autosaveDraft();
  return label;
}

/**
 * Remove a program
 * @param {number} idx - Program index
 * @returns {Promise<void>}
 */
export async function removeProgram(idx) {
  if (!Number.isInteger(idx) || idx < 0) return;

  const progLabels = getProgLabels();
  if (idx >= progLabels.length) return;

  if (progLabels.length <= 1) {
    await uiAlert('Deve rimanere almeno un programma.', 'Programma obbligatorio');
    renderProgTags();
    return;
  }

  const label = progLabels[idx];
  const confirmed = await uiConfirm(
    `Rimuovere il programma "${label}"? I dati inseriti per questo programma andranno persi.`,
    'Rimuovi programma',
    'danger'
  );

  if (!confirmed) return;

  removeProgramModel(idx);
  renderProgTags();
  renderSections();
  autosaveDraft();
  showToast(`Programma "${label}" eliminato`);
}

/**
 * Rename a program
 * @param {number} idx - Program index
 * @param {string} newLabel - New label
 * @returns {Promise<void>}
 */
export async function renameProgram(idx, newLabel) {
  if (!Number.isInteger(idx) || idx < 0) return;

  const progLabels = getProgLabels();
  if (idx >= progLabels.length) return;

  const normalized = String(newLabel || '').trim();
  if (!normalized) {
    await uiAlert('Il nome del programma non può essere vuoto.', 'Nome non valido');
    renderProgTags();
    return;
  }

  const duplicate = progLabels.some((label, i) =>
    i !== idx && String(label).trim().toLowerCase() === normalized.toLowerCase()
  );

  if (duplicate) {
    await uiAlert('Esiste già un programma con questo nome.', 'Nome duplicato');
    renderProgTags();
    return;
  }

  renameProgramModel(idx, normalized);

  // Update program labels in exercise fields
  document.querySelectorAll(`.prog-field-label-${idx}`).forEach(el => {
    el.textContent = 'Prog. ' + normalized;
  });

  autosaveDraft();
  showToast(`Programma rinominato in "${normalized}"`);
}