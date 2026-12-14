/**
 * Paywall UI module
 * Handles paywall modal UI interactions
 * Extracted from editor_scheda.html inline script (paywall functions)
 */

import { WORKER_URL } from '../utils/constants.js';
import { LS_KEYS } from '../utils/constants.js';
import { showToast } from '../ui/toast.js';
import { uiAlert } from '../ui/dialog.js';
import { checkTrainerKeyCredits, downloadWithTrainerKey, downloadTrainerHtmlFallback, openSinglePayment, confirmSinglePayment, closePaywall, useTrainerKey, setPendingDownload, getPendingHtml, getPendingFilename, clearPendingDownload } from './api.js';

// Re-export paywall API functions
export {
  checkTrainerKeyCredits,
  downloadWithTrainerKey,
  downloadTrainerHtmlFallback,
  openSinglePayment,
  confirmSinglePayment,
  closePaywall,
  useTrainerKey,
  setPendingDownload,
  getPendingHtml,
  getPendingFilename,
  clearPendingDownload
};

/**
 * Initialize paywall event listeners
 * Should be called on app startup
 */
export function initPaywall() {
  // Close paywall on overlay click
  const overlay = document.getElementById('paywall-overlay');
  if (overlay) {
    overlay.onclick = (e) => {
      if (e.target === overlay) closePaywall();
    };
  }

  // Trainer key input enter key handler
  const keyInput = document.getElementById('trainer-key-input');
  if (keyInput) {
    keyInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') useTrainerKey();
    });
  }

  // Email input enter key handler
  const emailInput = document.getElementById('customer-email');
  if (emailInput) {
    emailInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') confirmSinglePayment();
    });
  }
}

/**
 * Show paywall with pre-generated HTML
 * @param {string} html - HTML content
 * @param {string} filename - Filename
 */
export function showPaywall(html, filename) {
  setPendingDownload(html, filename);

  const savedKey = localStorage.getItem(LS_KEYS.TRAINER_KEY);
  if (savedKey) {
    const keyInput = document.getElementById('trainer-key-input');
    if (keyInput) keyInput.value = savedKey;
    checkTrainerKeyCredits(savedKey);
  }

  const overlay = document.getElementById('paywall-overlay');
  if (overlay) overlay.classList.add('open');
}

/**
 * Request download (triggers HTML generation and shows paywall)
 * This is the main entry point from the editor
 * @param {Function} getGeneratedHtmlFn - Function to generate HTML
 * @returns {Promise<void>}
 */
export async function requestDownload(getGeneratedHtmlFn) {
  const result = await getGeneratedHtmlFn();
  if (!result) return;

  showPaywall(result.html, result.filename);
}