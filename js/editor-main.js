/**
 * Editor Main Bootstrap
 * Entry point for the modular editor
 * Imports all modules and initializes the application
 */

// Data model
import { getState, setState, resetData, getSections, getProgLabels } from './modules/data/model.js';

// Utils
import { autosaveDraft, loadDraft, normalizeLoadedDraft, hasDraft, clearDraft, getDraftMetadata } from './modules/storage/draft.js';
import { handleExcelImport } from './modules/storage/import.js';
import { downloadHtml as downloadHtmlExport } from './modules/generator/output.js';

// UI components
import { renderSections, renderProgTags, updateSectionHead, renderExercisesInSection, setupExerciseCarousel, moveExerciseCarousel } from './modules/ui/render.js';
import { addSection, removeSection, toggleSection, updateSectionName, addCustomSection, toggleSectionPicker } from './modules/ui/section.js';
import { addExercise, removeExercise, updateExField } from './modules/ui/exercise.js';
import { addProgram, removeProgram, renameProgram } from './modules/ui/program.js';
import { showToast, resetStaleToast } from './modules/ui/toast.js';
import { uiDialog, uiAlert, uiConfirm, uiPrompt, resetStaleDialogOverlay } from './modules/ui/dialog.js';

// Generator
import { validateRequiredFields, getGeneratedHtml, previewHtml, downloadHtml, requestDownload } from './modules/generator/output.js';

// Paywall
import { initPaywall, showPaywall, requestDownload as requestPaywallDownload, closePaywall, useTrainerKey, openSinglePayment, confirmSinglePayment } from './modules/paywall/ui.js';

// Parser
import { parsePrescription, openSyntaxGuide, openTemplatePicker, applyExerciseTemplate, applySuggestedPattern } from './modules/parser/prescription.js';
import { resolveSeriesRepsAmbiguities } from './modules/parser/ambiguity.js';

// PWA sync not needed in editor (only in generated app)

// Constants
import { WORKER_URL, DRAFT_KEY, LS_KEYS } from './modules/utils/constants.js';
import { slugify, sectionType, makeId, escHtml, ytIdFromUrl, parseRestSecs, deepClone, debounce, formatDateIT, formatTimeIT } from './modules/utils/helpers.js';

// Make core functions globally available for inline event handlers (temporary bridge)
// TODO: Remove once all event handlers are converted to use module imports
window.GymSheetEditor = {
  // State accessors
  getState,
  setState,
  resetData,
  getSections,
  getProgLabels,

  // Draft
  autosaveDraft,
  loadDraft,
  hasDraft,
  clearDraft,
  getDraftMetadata,

  // Import/Export
  downloadHtml: downloadHtmlExport,
  handleExcelImport,

  // Rendering
  renderSections,
  renderProgTags,
  updateSectionHead,
  renderExercisesInSection,
  setupExerciseCarousel,
  moveExerciseCarousel,

  // Sections
  addSection,
  removeSection,
  toggleSection,
  updateSectionName,
  addCustomSection,
  toggleSectionPicker,

  // Exercises
  addExercise,
  removeExercise,
  updateExField,

  // Programs
  addProgram,
  removeProgram,
  renameProgram,

  // UI
  showToast,
  resetStaleToast,
  uiDialog,
  uiAlert,
  uiConfirm,
  uiPrompt,
  resetStaleDialogOverlay,

  // Generator
  validateRequiredFields,
  getGeneratedHtml,
  previewHtml,
  requestDownload,

  // Paywall
  initPaywall,
  showPaywall,
  requestPaywallDownload,

  // Parser
  parsePrescription,
  resolveSeriesRepsAmbiguities,
  openSyntaxGuide,
  openTemplatePicker,

  // Utils
  slugify,
  sectionType,
  makeId,
  escHtml,
  ytIdFromUrl,
  parseRestSecs,
  deepClone,
  debounce,
  formatDateIT,
  formatTimeIT,

  // Constants
  WORKER_URL,
  DRAFT_KEY,
  LS_KEYS
};

// Expose key functions globally for inline event handlers (used in editor_scheda.html)
window.addSection = addSection;
window.removeSection = removeSection;
window.toggleSection = toggleSection;
window.updateSectionName = updateSectionName;
window.addCustomSection = addCustomSection;
window.toggleSectionPicker = toggleSectionPicker;
window.addExercise = addExercise;
window.removeExercise = removeExercise;
window.updateExField = updateExField;
window.addProgram = addProgram;
window.removeProgram = removeProgram;
window.renameProgram = renameProgram;
window.previewHtml = previewHtml;
window.requestDownload = requestDownload;
window.showToast = showToast;
window.loadDraft = loadDraft;
window.closePaywall = closePaywall;
window.useTrainerKey = useTrainerKey;
window.openSinglePayment = openSinglePayment;
window.confirmSinglePayment = confirmSinglePayment;
window.autosaveDraft = autosaveDraft;
window.openSyntaxGuide = openSyntaxGuide;
window.openTemplatePicker = openTemplatePicker;
window.parsePrescription = parsePrescription;
window.applyExerciseTemplate = applyExerciseTemplate;
window.applySuggestedPattern = applySuggestedPattern;

// Initialize on DOM ready
document.addEventListener('DOMContentLoaded', async () => {
  // Reset stale UI state
  resetStaleToast();
  resetStaleDialogOverlay();

  // Initialize paywall
  initPaywall();

  // Initialize editor (load draft or new)
  await initializeEditor();
});

// Export for module consumers
export {
  getState,
  setState,
  resetData,
  getSections,
  getProgLabels,
  autosaveDraft,
  loadDraft,
  hasDraft,
  clearDraft,
  getDraftMetadata,
  handleExcelImport,
  downloadHtmlExport,
  renderSections,
  renderProgTags,
  updateSectionHead,
  renderExercisesInSection,
  setupExerciseCarousel,
  moveExerciseCarousel,
  addSection,
  removeSection,
  toggleSection,
  updateSectionName,
  addCustomSection,
  toggleSectionPicker,
  addExercise,
  removeExercise,
  updateExField,
  addProgram,
  removeProgram,
  renameProgram,
  showToast,
  resetStaleToast,
  uiDialog,
  uiAlert,
  uiConfirm,
  uiPrompt,
  resetStaleDialogOverlay,
  validateRequiredFields,
  getGeneratedHtml,
  previewHtml,
  requestDownload,
  initPaywall,
  showPaywall,
  requestPaywallDownload,
  parsePrescription,
  resolveSeriesRepsAmbiguities,
  openSyntaxGuide,
  openTemplatePicker,
  slugify,
  sectionType,
  makeId,
  escHtml,
  ytIdFromUrl,
  parseRestSecs,
  deepClone,
  debounce,
  formatDateIT,
  formatTimeIT,
  WORKER_URL,
  DRAFT_KEY,
  LS_KEYS
};

// initializeEditor function (needs to be defined after imports)
async function initializeEditor() {
  const params = new URLSearchParams(window.location.search);
  const newMode = params.get('mode') === 'new';

  if (newMode) {
    resetData();
    document.getElementById('meta-title').value = '';
    document.getElementById('meta-weeks').value = '';
    renderProgTags();
    renderSections();
    showToast('Nuova scheda vuota');
    return;
  }

  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (raw) {
      const draft = JSON.parse(raw);
      document.getElementById('meta-title').value = draft.title || '';
      document.getElementById('meta-weeks').value = draft.weeks || '';
      // Normalizza via helper (gestisce anche _sc/_ec dei converter)
      if (typeof normalizeLoadedDraft === 'function') {
        const normalized = normalizeLoadedDraft(draft);
        document.getElementById('meta-title').value = normalized.title || '';
        document.getElementById('meta-weeks').value = normalized.weeks || '';
        setState(normalized);
      } else {
        setState({
          sections: draft.sections || [],
          sectionCounter: draft.sectionCounter || draft._sc || 0,
          exerciseCounter: draft.exerciseCounter || draft._ec || 0,
          progLabels: draft.progLabels || ['A']
        });
      }
    }
  } catch (error) {
    console.error('Errore caricamento bozza', error);
    resetData();
  }

  renderProgTags();
  renderSections();

  // Show import notice if applicable
  showImportedDraftNotice();
}

function showImportedDraftNotice() {
  const params = new URLSearchParams(window.location.search);
  const source = params.get('source');
  if (source === 'deterministic') {
    showToast('✅ Conversione pronta: controlla e correggi la scheda prima di generare l\'app', 4200);
  } else if (source === 'ai') {
    showToast('✅ Conversione AI pronta: controlla la scheda prima di generare l\'app', 4200);
  }
}