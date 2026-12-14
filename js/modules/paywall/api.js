/**
 * Paywall API module
 * Handles trainer key verification, payments, and downloads
 * Extracted from editor_scheda.html inline script (lines 2145-2330)
 */

import { WORKER_URL } from '../utils/constants.js';
import { LS_KEYS } from '../utils/constants.js';
import { showToast } from '../ui/toast.js';
import { uiAlert } from '../ui/dialog.js';

// State variables for pending download
let _pendingHtml = null;
let _pendingFilename = null;

/**
 * Set pending HTML for download
 * @param {string} html - HTML content
 * @param {string} filename - Filename
 */
export function setPendingDownload(html, filename) {
  _pendingHtml = html;
  _pendingFilename = filename;
}

/**
 * Get pending HTML for download
 * @returns {string|null}
 */
export function getPendingHtml() {
  return _pendingHtml;
}

/**
 * Get pending filename for download
 * @returns {string|null}
 */
export function getPendingFilename() {
  return _pendingFilename;
}

/**
 * Clear pending download state
 */
export function clearPendingDownload() {
  _pendingHtml = null;
  _pendingFilename = null;
}

/**
 * Check trainer key credits
 * @param {string} key - Trainer key
 * @param {boolean} doDownload - Whether to proceed with download
 * @returns {Promise<object|null>} Response data or null
 */
export async function checkTrainerKeyCredits(key, doDownload = false) {
  const info = document.getElementById('key-credits-info');
  if (!info) return null;

  info.style.display = 'block';
  info.style.color = '#6b7280';
  info.textContent = 'Verifica chiave…';
  let data;

  try {
    const res = await fetch(`${WORKER_URL}/trainer/credits?key=${encodeURIComponent(key)}`, { cache: 'no-store' });
    const body = await res.text();
    try { data = body ? JSON.parse(body) : {}; }
    catch { throw new Error(`Risposta non valida dal servizio (${res.status})`); }
    if (!res.ok) {
      info.style.color = '#dc2626';
      info.textContent = '❌ ' + (data.error || 'Chiave non valida');
      return null;
    }
  } catch (error) {
    console.error('Verifica chiave trainer fallita', error);
    info.style.color = '#dc2626';
    info.textContent = '❌ Impossibile verificare la chiave: ' + (error.message || 'errore di rete');
    return null;
  }

  info.style.color = '#16a34a';
  info.textContent = `✅ Chiave valida · ${data.credits} crediti rimanenti`;
  localStorage.setItem(LS_KEYS.TRAINER_KEY, key);

  if (!doDownload) return data;
  if (data.credits <= 0) {
    info.style.color = '#dc2626';
    info.textContent = '❌ Crediti esauriti';
    return null;
  }

  const result = await downloadWithTrainerKey(key);
  if (!result.ok) {
    info.style.color = '#dc2626';
    info.textContent = '❌ ' + result.error;
    return null;
  }
  if (result.warning) {
    info.style.color = '#92400e';
    info.textContent = '⚠️ ' + result.warning;
  }
  return data;
}

/**
 * Download with trainer key
 * @param {string} key - Trainer key
 * @returns {Promise<{ok: boolean, error?: string, warning?: string}>}
 */
export async function downloadWithTrainerKey(key) {
  if (!_pendingHtml) return { ok: false, error: 'Nessuna scheda pronta. Chiudi e riapri Genera App.' };
  const btn = document.querySelector('.btn-key-use');
  if (btn) {
    btn.textContent = 'Generazione…';
    btn.disabled = true;
  }

  try {
    const res = await fetch(`${WORKER_URL}/trainer/download`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key, html: _pendingHtml, filename: _pendingFilename })
    });

    if (!res.ok) {
      const body = await res.text();
      let message = `Errore del servizio (${res.status})`;
      try { message = JSON.parse(body).error || message; }
      catch { if (body) message += ': ' + body.slice(0, 160); }
      return { ok: false, error: message };
    }

    const html = await res.text();
    if (!html || !html.includes('<html')) {
      return { ok: false, error: 'Il servizio non ha restituito un file HTML valido.' };
    }

    // Il credito è già stato consumato dal Worker. Un eventuale errore locale
    // non deve essere presentato come errore di connessione né richiedere un secondo credito.
    try {
      if (window.GymSheetPWA?.storeGenerated) {
        await window.GymSheetPWA.storeGenerated(html, _pendingFilename, 'trainer', true, true);
      } else {
        downloadTrainerHtmlFallback(html, _pendingFilename);
      }
    } catch (localError) {
      console.error('Salvataggio PWA fallito; uso download diretto', localError);
      downloadTrainerHtmlFallback(html, _pendingFilename);
      showToast('⚠️ File scaricato. Salvataggio in Le Mie Schede non riuscito.');
      return { ok: true, warning: 'File scaricato, ma non salvato in Le Mie Schede: ' + (localError.message || 'errore locale') };
    }

    showToast('✅ App generata: ' + _pendingFilename);
    closePaywall();
    return { ok: true };
  } catch (error) {
    console.error('Download con chiave trainer fallito', error);
    return { ok: false, error: 'Generazione non completata: ' + (error.message || 'errore di rete') };
  } finally {
    if (btn) {
      btn.textContent = 'Usa chiave';
      btn.disabled = false;
    }
  }
}

/**
 * Fallback download for trainer HTML
 * @param {string} html - HTML content
 * @param {string} filename - Filename
 */
export function downloadTrainerHtmlFallback(html, filename) {
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename || 'scheda.html';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/**
 * Open single payment form
 */
export function openSinglePayment() {
  const emailForm = document.getElementById('email-form');
  const customerEmail = document.getElementById('customer-email');
  if (emailForm) emailForm.style.display = 'block';
  if (customerEmail) customerEmail.focus();
}

/**
 * Confirm single payment via Stripe Checkout
 * @returns {Promise<void>}
 */
export async function confirmSinglePayment() {
  const emailInput = document.getElementById('customer-email');
  const btn = document.querySelector('#email-form button');
  if (!emailInput || !btn) return;

  const email = emailInput.value.trim();
  if (!email || !email.includes('@')) return uiAlert("Inserisci un'email valida");
  if (!_pendingHtml) return uiAlert('❌ Nessuna app pronta. Chiudi il paywall e riprova.');

  btn.textContent = '…';
  btn.disabled = true;

  try {
    const res = await fetch(`${WORKER_URL}/create-session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ html: _pendingHtml, filename: _pendingFilename, email })
    });
    const data = await res.json();
    if (data.url) {
      localStorage.setItem('gymsheet_pending_email', email);
      window.location.href = data.url;
    } else {
      uiAlert('❌ Errore: ' + (data.error || 'sconosciuto'));
    }
  } catch (error) {
    uiAlert('❌ Errore di connessione');
  } finally {
    btn.textContent = 'Paga →';
    btn.disabled = false;
  }
}

/**
 * Close paywall modal
 */
export function closePaywall() {
  const overlay = document.getElementById('paywall-overlay');
  const emailForm = document.getElementById('email-form');
  if (overlay) overlay.classList.remove('open');
  if (emailForm) emailForm.style.display = 'none';
}

/**
 * Use trainer key from input
 * @returns {Promise<void>}
 */
export async function useTrainerKey() {
  const keyInput = document.getElementById('trainer-key-input');
  if (!keyInput) return;
  const key = keyInput.value.trim();
  if (!key) return uiAlert('Inserisci la chiave trainer');
  await checkTrainerKeyCredits(key, true);
}