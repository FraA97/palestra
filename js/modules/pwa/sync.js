/**
 * PWA Sync module
 * Handles PWA synchronization, backup, and offline functionality
 * Extracted from editor_scheda.html inline script (lines 1653-1794)
 */

import { WORKER_URL } from '../utils/constants.js';
import { showToast } from '../ui/toast.js';
import { uiConfirm } from '../ui/dialog.js';

// PWA state
let pwaSyncTimer = null;
const PWA_SYNC_INTERVAL = 7000; // 7 seconds

/**
 * Check if we're in PWA mode
 * @returns {boolean}
 */
export function isPWA() {
  return window.isSecureContext && 'serviceWorker' in navigator;
}

/**
 * Sync current HTML with PWA storage
 * @param {string} html - HTML content to sync
 * @returns {Promise<boolean>} True if successful
 */
export async function syncPwaCopy(html) {
  if (!isPWA()) return false;

  try {
    const id = pwaSheetId();
    if (!id) return false;

    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open('GymAppDB', 3);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });

    return new Promise((resolve, reject) => {
      try {
        const tx = db.transaction('schede', 'readwrite');
        const store = tx.objectStore('schede');
        const get = store.get(id);

        get.onsuccess = () => {
          const old = get.result || { id, createdAt: Date.now(), metaData: { filename: document.title + '.html', title: document.title, source: 'pwa' } };
          const updated = { ...old, htmlString: html, updatedAt: Date.now() };
          store.put(updated);
          resolve(true);
        };

      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    });
  } catch (error) {
    console.warn('PWA sync failed', error);
    return false;
  }
}

/**
 * Schedule periodic PWA sync
 */
export function schedulePwaSync() {
  if (pwaSyncTimer) clearTimeout(pwaSyncTimer);
  pwaSyncTimer = setTimeout(async () => {
    await syncPwaCopy().catch(console.warn);
    await writeGlobalBackup().catch(console.warn);
    schedulePwaSync();
  }, PWA_SYNC_INTERVAL);
}

/**
 * Write global backup to IndexedDB
 * @returns {Promise<boolean>}
 */
export async function writeGlobalBackup() {
  if (!isPWA()) return false;

  try {
    const settings = await getBackupSettings();
    const dir = settings?.directoryHandle;
    if (!dir) return false;

    const granted = await dir.queryPermission({ mode: 'readwrite' });
    if (granted !== 'granted') return false;

    const file = await dir.getFileHandle(safeFilename(), { create: true });
    const out = await file.createWritable();
    await out.write(html);
    await out.close();
    await saveBackupSettings({ ...settings, lastSuccessAt: Date.now(), lastFilename: safeFilename() });
    return true;
  } catch (error) {
    console.warn('Backup cartella non riuscito', error);
    return false;
  }
}

/**
 * Safe filename generation
 * @param {string} value - Original value
 * @returns {string} Sanitized filename
 */
export function safeFilename(value) {
  const name = String(value || 'scheda.html').replace(/[^a-z0-9._-]/gi, '_');
  return name.toLowerCase().endsWith('.html') ? name : `${name}.html`;
}

/**
 * PWA sheet ID extraction
 * @returns {string|null} PWA sheet ID
 */
export function pwaSheetId() {
  const match = location.pathname.match(/\/schede\/([^/]+)\.html$/);
  return match ? decodeURIComponent(match[1]) : null;
}

/**
 * Initialize PWA sync (call on app startup)
 */
export function initPwaSync() {
  if (isPWA()) {
    schedulePwaSync();
    // Also sync immediately on load
    syncPwaCopy(currentHtmlWithData()).catch(console.warn);
  }
}