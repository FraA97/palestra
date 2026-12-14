/**
 * Shared dialog system (uiDialog, uiAlert, uiConfirm, uiPrompt)
 * Used by both editor and generated app runtime
 * Extracted from editor_scheda.html (both inline scripts)
 */

let dialogHideTimer = null;

/**
 * Escape HTML for safe insertion
 * @param {string} value
 * @returns {string}
 */
export function uiEscape(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Main dialog function - returns a Promise
 * @param {object} options
 * @param {string} options.title - Dialog title
 * @param {string} options.message - Dialog message (plain text)
 * @param {string} options.html - Dialog message (HTML, takes precedence over message)
 * @param {boolean} options.input - Show text input
 * @param {string} options.inputType - Input type (text, email, etc.)
 * @param {string} options.inputValue - Default input value
 * @param {string} options.inputPlaceholder - Input placeholder
 * @param {string} options.cancelText - Cancel button text (if set, shows cancel button)
 * @param {string} options.confirmText - Confirm button text
 * @param {string} options.tone - Button tone (primary, success, danger, secondary)
 * @returns {Promise<string|boolean|null>} - Resolved value
 */
export function uiDialog(options = {}) {
  const overlay = document.getElementById('ui-dialog-overlay');
  if (!overlay) return Promise.resolve(options.cancelText ? false : true);

  const title = document.getElementById('ui-dialog-title');
  const message = document.getElementById('ui-dialog-message');
  const input = document.getElementById('ui-dialog-input');
  const actions = document.getElementById('ui-dialog-actions');
  const close = overlay.querySelector('.ui-dialog-close');

  title.textContent = options.title || 'GymSheet';
  message.innerHTML = options.html || uiEscape(options.message || '');
  actions.innerHTML = '';

  input.style.display = options.input ? 'block' : 'none';
  input.type = options.inputType || 'text';
  input.value = options.inputValue || '';
  input.placeholder = options.inputPlaceholder || '';

  return new Promise((resolve) => {
    let done = false;

    const finish = (value) => {
      if (done) return;
      done = true;
      overlay.classList.remove('open');
      overlay.style.pointerEvents = 'none';
      overlay.setAttribute('aria-hidden', 'true');
      document.removeEventListener('keydown', onKey);
      clearTimeout(dialogHideTimer);
      dialogHideTimer = setTimeout(() => {
        if (!overlay.classList.contains('open')) overlay.style.display = 'none';
      }, 170);
      resolve(value);
    };

    const onKey = (e) => {
      if (e.key === 'Escape') finish(options.input ? null : false);
      if (e.key === 'Enter' && options.input) finish(input.value.trim());
    };
    document.addEventListener('keydown', onKey);

    const add = (label, value, cls) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ui-dialog-btn ' + cls;
      b.textContent = label;
      b.onclick = () => finish(value === '__input__' ? input.value.trim() : value);
      actions.appendChild(b);
    };

    if (options.cancelText) add(options.cancelText, false, 'secondary');
    add(options.confirmText || 'OK', options.input ? '__input__' : true, options.tone || 'primary');

    close.onclick = () => finish(options.input ? null : false);
    overlay.onclick = (e) => {
      if (e.target === overlay) finish(options.input ? null : false);
    };

    clearTimeout(dialogHideTimer);
    dialogHideTimer = null;
    overlay.style.display = 'flex';
    overlay.style.pointerEvents = 'auto';
    overlay.setAttribute('aria-hidden', 'false');
    requestAnimationFrame(() => overlay.classList.add('open'));
    setTimeout(() => {
      (options.input ? input : actions.querySelector('.primary,.success,.danger,.ui-dialog-btn'))?.focus();
    }, 30);
  });
}

/**
 * Reset stale dialog overlay state (e.g., after bfcache restore)
 */
export function resetStaleDialogOverlay() {
  const overlay = document.getElementById('ui-dialog-overlay');
  if (!overlay) return;
  overlay.classList.remove('open');
  overlay.style.display = 'none';
  overlay.style.pointerEvents = 'none';
  overlay.setAttribute('aria-hidden', 'true');
}

/**
 * Simple alert dialog
 * @param {string} message
 * @param {string} title
 * @returns {Promise<void>}
 */
export function uiAlert(message, title = 'GymSheet') {
  return uiDialog({ title, message, confirmText: 'Chiudi' });
}

/**
 * Confirm dialog with cancel/confirm
 * @param {string} message
 * @param {string} title
 * @param {string} tone - 'primary' | 'danger' | 'success'
 * @returns {Promise<boolean>}
 */
export function uiConfirm(message, title = 'Conferma', tone = 'primary') {
  return uiDialog({ title, message, cancelText: 'Annulla', confirmText: 'Continua', tone });
}

/**
 * Prompt dialog with text input
 * @param {string} message
 * @param {string} title
 * @param {string} placeholder
 * @returns {Promise<string|null>}
 */
export function uiPrompt(message, title = 'GymSheet', placeholder = '') {
  return uiDialog({
    title,
    message,
    input: true,
    inputPlaceholder: placeholder,
    cancelText: 'Annulla',
    confirmText: 'Continua',
  });
}