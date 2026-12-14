/**
 * Section management module
 * Handles section CRUD operations
 * Extracted from editor_scheda.html inline script (section functions)
 */

import { addSection as addSectionModel, removeSection as removeSectionModel, updateSectionName as updateSectionNameModel, toggleSection as toggleSectionModel, getSections, getSection } from '../data/model.js';
import { renderSections, updateSectionHead } from './render.js';
import { autosaveDraft } from '../storage/draft.js';
import { uiConfirm, uiAlert } from './dialog.js';
import { showToast } from './toast.js';

/**
 * Toggle the section picker dropdown
 * @returns {void}
 */
export function toggleSectionPicker() {
  const picker = document.getElementById('section-picker');
  if (!picker) return;

  picker.style.display = picker.style.display === 'none' ? 'block' : 'none';
  if (picker.style.display === 'block') {
    const customName = document.getElementById('custom-section-name');
    if (customName) customName.focus();
  }
}

/**
 * Add a new section
 * @param {string} name - Section name
 * @returns {object} Created section
 */
export function addSection(name) {
  const section = addSectionModel(name);
  const picker = document.getElementById('section-picker');
  if (picker) picker.style.display = 'none';

  renderSections();
  autosaveDraft();

  // Auto-open and focus the name field
  const nameInput = document.getElementById(`sec-name-${section.id}`);
  if (nameInput) {
    nameInput.focus();
    nameInput.select();
  }

  return section;
}

/**
 * Add a custom section from the input field
 * @returns {void}
 */
export function addCustomSection() {
  const input = document.getElementById('custom-section-name');
  if (!input) return;

  const name = input.value.trim() || 'Nuova sezione';
  input.value = '';
  addSection(name);
}

/**
 * Remove a section
 * @param {number} id - Section ID
 * @returns {Promise<void>}
 */
export async function removeSection(id) {
  const section = getSection(id);
  if (!section) return;

  const confirmed = await uiConfirm(
    `Eliminare la sezione "${section.name}" e tutti i suoi esercizi?`,
    'Elimina sezione',
    'danger'
  );

  if (!confirmed) return;

  removeSectionModel(id);
  renderSections();
  autosaveDraft();
  showToast(`Sezione "${section.name}" eliminata`);
}

/**
 * Update section name
 * @param {number} id - Section ID
 * @param {string} name - New name
 * @returns {void}
 */
export function updateSectionName(id, name) {
  const updated = updateSectionNameModel(id, name);
  if (updated) {
    updateSectionHead(id);
    autosaveDraft();
  }
}

/**
 * Toggle section open/closed state
 * @param {number} id - Section ID
 * @returns {void}
 */
export function toggleSection(id) {
  const newOpen = toggleSectionModel(id);
  const body = document.getElementById(`sec-body-${id}`);
  const chev = document.getElementById(`sec-chev-${id}`);

  if (body) body.classList.toggle('open', newOpen);
  if (chev) chev.classList.toggle('open', newOpen);
}