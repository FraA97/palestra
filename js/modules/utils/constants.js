/**
 * Constants used throughout the editor
 * Extracted from editor_scheda.html inline script
 */

// Section header colors (CSS custom properties or fallback)
export const SECTION_COLORS = [
  '#16a34a', // green
  '#2563eb', // blue
  '#ea580c', // orange
  '#9333ea', // purple
  '#dc2626', // red
  '#0891b2', // cyan
  '#ca8a04', // yellow
  '#db2777', // pink
];

// Program tab colors
export const TAB_COLORS = {
  A: '#16a34a',
  B: '#2563eb',
  C: '#ea580c',
  D: '#9333ea',
  E: '#dc2626',
  F: '#0891b2',
};

// Accent colors for exercise badges
export const ACCENT_COLORS = [
  '#16a34a',
  '#2563eb',
  '#ea580c',
  '#9333ea',
  '#dc2626',
  '#0891b2',
  '#ca8a04',
  '#db2777',
];

// Number of free exercises shown in preview mode per program
export const PREVIEW_FREE = 3;

// Default program labels
export const DEFAULT_PROG_LABELS = ['A'];

// Draft storage key prefix
export const DRAFT_KEY = 'palestra_draft';

// LocalStorage keys for generated app
export const LS_KEYS = {
  NOTES: 'notes',
  HISTORY: 'history',
  SETS: 'sets',
  WORKOUT_NOTE: 'workout_note',
  ACTIVE_TAB: 'active_tab',
  BACKUP_PROMPT: 'backup_prompt',
  TRAINER_KEY: 'gymsheet_trainer_key',
  PENDING_EMAIL: 'gymsheet_pending_email',
};

// IndexedDB constants
export const IDB_NAME = 'GymAppDB';
export const IDB_VERSION = 3;
export const IDB_STORES = {
  SCHEDE: 'schede',
  FILE_HANDLES: 'fileHandles',
  BACKUP_SETTINGS: 'backupSettings',
};

// Worker API endpoint
// Priorità: 1) process.env (Node/test runner)  2) window.__WORKER_URL__ (injected by test runner)  3) localStorage (dev manuale)  4) default produzione
function resolveWorkerUrl() {
  if (typeof process !== 'undefined' && process.env?.WORKER_URL) return process.env.WORKER_URL;
  if (typeof window !== 'undefined' && window.__WORKER_URL__) return window.__WORKER_URL__;
  if (typeof localStorage !== 'undefined' && localStorage.getItem('WORKER_URL_OVERRIDE')) return localStorage.getItem('WORKER_URL_OVERRIDE');
  return 'https://gymsheet-worker.francescoartibani.workers.dev';
}
export const WORKER_URL = resolveWorkerUrl();