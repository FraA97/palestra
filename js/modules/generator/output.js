/**
 * Output module
 * Handles HTML generation, validation, and download for the generated workout app
 * Extracted from editor_scheda.html (lines 1959-2167)
 */

import { SECTION_COLORS, TAB_COLORS, ACCENT_COLORS, PREVIEW_FREE } from '../utils/constants.js';
import { escHtml, slugify, ytIdFromUrl, parseRestSecs } from '../utils/helpers.js';
import { buildPrograms } from '../generator/builder.js';
import { generateHtml } from '../generator/html.js';
import { resolveSeriesRepsAmbiguities } from '../parser/ambiguity.js';
import { uiAlert } from '../ui/dialog.js';
import { showToast } from '../ui/toast.js';
import { getSections } from '../data/model.js';
import { renderSections } from '../ui/render.js';

/**
 * Validate all required fields before generating HTML
 * Checks: title, exercise names, program descriptions
 * @returns {boolean} true if all fields valid
 */
export function validateRequiredFields() {
  const titleInput = document.getElementById('meta-title');
  if (!titleInput.value.trim()) {
    titleInput.focus();
    showToast('❌ Inserisci il nome cliente / titolo');
    return false;
  }
  const sections = getSections();
  for (const sec of sections) {
    for (const ex of sec.exercises) {
      const nameInput = document.getElementById(`ex-name-${ex.id}`);
      if (!String(ex.name || '').trim()) {
        if (!sec.open) { sec.open = true; renderSections(); }
        document.getElementById(`ex-name-${ex.id}`)?.focus();
        showToast('❌ Inserisci il nome dell\'esercizio');
        return false;
      }
      if (!Array.isArray(ex.progs) || !ex.progs.some(value => String(value || '').trim())) {
        if (!sec.open) { sec.open = true; renderSections(); }
        document.getElementById(`prog-input-${ex.id}-0`)?.focus();
        showToast('❌ Compila almeno una descrizione programma per ogni esercizio');
        return false;
      }
    }
  }
  return true;
}

/**
 * Generate complete HTML for the workout app
 * @param {boolean} isPreview - Whether this is preview mode
 * @returns {{ html: string, filename: string }} HTML and filename
 */
export async function getGeneratedHtml(isPreview = false) {
  if (!validateRequiredFields()) return null;

  const titleInput = document.getElementById('meta-title');
  const weeksInput = document.getElementById('meta-weeks');

  const title = titleInput.value.trim();
  const weeks = weeksInput.value.trim();

  const { programs, progKeys, progLabelsCopy } = buildPrograms();
  await resolveSeriesRepsAmbiguities(programs);

  const totalEx = Object.values(programs).flat().reduce((s, sec) => s + sec.exercises.length, 0);
  if (!totalEx) {
    showToast('❌ Nessun esercizio con parametri compilati');
    return null;
  }

  const storageKey = 'palestra_' + slugify(title);
  return {
    html: generateHtml({ title, weeks }, programs, progKeys, progLabelsCopy, storageKey, isPreview),
    filename: slugify(title) + '.html'
  };
}

/**
 * Open preview of generated HTML in new tab
 */
export async function previewHtml() {
  const result = await getGeneratedHtml(true);
  if (!result) return;
  const blob = new Blob([result.html], { type: 'text/html' });
  window.open(URL.createObjectURL(blob), '_blank');
}

/**
 * Download the generated HTML app
 */
export async function downloadHtml() {
  const result = await getGeneratedHtml();
  if (!result) return;

  if (window.GymSheetPWA?.storeGenerated) {
    // Worker path: save to KV + download + email
    window.GymSheetPWA.storeGenerated(result.html, result.filename, 'editor', true);
  } else {
    // Fallback: direct download
    const blob = new Blob([result.html], { type: 'text/html' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = result.filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1500);
  }
  showToast('✅ App salvata e scaricata: ' + result.filename);
}

/**
 * Request download (shows paywall if trainer key required)
 * Stores pending HTML for later download after trainer key verification
 */
export async function requestDownload() {
  // Genera subito l'HTML — se mancano esercizi, mostra il toast e non aprire il paywall
  const result = await getGeneratedHtml();
  if (!result) return;

  _pendingHtml = result.html;
  _pendingFilename = result.filename;

  const savedKey = localStorage.getItem('palestra_trainer_key');
  if (savedKey) {
    document.getElementById('trainer-key-input').value = savedKey;
    checkTrainerKeyCredits(savedKey);
  }
  document.getElementById('paywall-overlay').classList.add('open');
}

/**
 * Pending HTML state (set by requestDownload)
 * @type {string|null}
 */
export let _pendingHtml = null;
/**
 * Pending filename state (set by requestDownload)
 * @type {string|null}
 */
export let _pendingFilename = null;