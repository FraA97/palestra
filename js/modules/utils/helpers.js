/**
 * Utility helper functions
 * Extracted from editor_scheda.html inline script
 */

// Generate a URL-safe slug from a string
export function slugify(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'scheda';
}

// Generate a unique ID
export function makeId(prefix = '') {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}

// Determine section type from name (for color assignment)
export function sectionType(name) {
  const n = String(name || '').toLowerCase();
  if (n.includes('riscald') || n.includes('warm')) return 'warmup';
  if (n.includes('defatic') || n.includes('cool') || n.includes('stretch')) return 'cooldown';
  if (n.includes('core') || n.includes('addom')) return 'core';
  if (n.includes('cardio') || n.includes('hiit') || n.includes('condizion')) return 'cardio';
  return 'main';
}

// Escape HTML for safe insertion
export function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Extract YouTube video ID from various URL formats
export function ytIdFromUrl(url) {
  if (!url) return null;
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/, // Direct ID
  ];
  for (const pattern of patterns) {
    const match = String(url).match(pattern);
    if (match) return match[1];
  }
  return null;
}

// Parse rest seconds from string (e.g., "90s", "1:30", "2 min")
export function parseRestSecs(str) {
  if (!str) return 0;
  const s = String(str).trim().toLowerCase();
  // Match "90s" or "90 sec" or "90 seconds"
  const secMatch = s.match(/^(\d+(?:\.\d+)?)\s*(?:s|sec|secs|second|seconds)?$/);
  if (secMatch) return Math.round(Number(secMatch[1]));
  // Match "1:30" or "2:05"
  const minSecMatch = s.match(/^(\d+):(\d{2})$/);
  if (minSecMatch) return Math.round(Number(minSecMatch[1]) * 60 + Number(minSecMatch[2]));
  // Match "1 min" or "2 minutes"
  const minMatch = s.match(/^(\d+(?:\.\d+)?)\s*(?:m|min|minute|minutes)$/);
  if (minMatch) return Math.round(Number(minMatch[1]) * 60);
  return 0;
}

// Deep clone an object
export function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

// Debounce function
export function debounce(fn, delay) {
  let timeoutId;
  return (...args) => {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => fn(...args), delay);
  };
}

// Format date for Italian locale
export function formatDateIT(date = new Date()) {
  return date.toLocaleDateString('it-IT', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

// Format time for Italian locale
export function formatTimeIT(date = new Date()) {
  return date.toLocaleTimeString('it-IT', {
    hour: '2-digit',
    minute: '2-digit',
  });
}