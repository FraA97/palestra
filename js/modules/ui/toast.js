/**
 * Shared toast system (showToast)
 * Extracted from editor_scheda.html inline script
 * Also used by generated app runtime
 */

let toastHideTimer = null;

/**
 * Show a toast notification
 * @param {string} message - Toast message text
 * @param {number} duration - Display duration in ms (default: 2200)
 */
export function showToast(message, duration = 2200) {
  const t = document.getElementById('toast');
  if (!t) return;

  t.textContent = message;
  t.style.display = 'block';

  clearTimeout(toastHideTimer);
  toastHideTimer = setTimeout(() => {
    t.style.display = 'none';
  }, duration);
}

/**
 * Reset stale toast overlay state (e.g., after bfcache restore)
 */
export function resetStaleToast() {
  const t = document.getElementById('toast');
  if (!t) return;
  t.style.display = 'none';
}