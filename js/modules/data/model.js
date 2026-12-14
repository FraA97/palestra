/**
 * Data model module
 * Central state for sections, programs, and counters
 * Extracted from editor_scheda.html inline script (global variables + CRUD helpers)
 */

// Section and exercise data
let sections = [];
let sectionCounter = 0;
let exerciseCounter = 0;

// Program labels and colors
let progLabels = ['A'];
const ACCENT_COLORS = [
  '#16a34a', '#2563eb', '#ea580c', '#9333ea',
  '#dc2626', '#0891b2', '#ca8a04', '#db2777'
];

/**
 * Get all sections
 * @returns {Array} Sections array
 */
export function getSections() {
  return sections;
}

/**
 * Set sections (for loading drafts)
 * @param {Array} newSections - New sections array
 */
export function setSections(newSections) {
  sections = newSections || [];
  // Update counters
  sectionCounter = Math.max(0, ...sections.map(s => s.id || 0));
  exerciseCounter = Math.max(0, ...sections.flatMap(s => s.exercises || []).map(e => e.id || 0));
}

/**
 * Get current section counter
 * @returns {number}
 */
export function getSectionCounter() {
  return sectionCounter;
}

/**
 * Get current exercise counter
 * @returns {number}
 */
export function getExerciseCounter() {
  return exerciseCounter;
}

/**
 * Get program labels
 * @returns {Array} Program labels array
 */
export function getProgLabels() {
  return progLabels;
}

/**
 * Set program labels (for loading drafts)
 * @param {Array} labels - New program labels
 */
export function setProgLabels(labels) {
  progLabels = labels || ['A'];
}

/**
 * Add a new section
 * @param {string} name - Section name
 * @returns {object} Created section
 */
export function addSection(name) {
  const id = ++sectionCounter;
  const section = { id, name: name || 'Nuova sezione', open: true, exercises: [] };
  sections.push(section);
  return section;
}

/**
 * Remove a section
 * @param {number} id - Section ID
 * @returns {boolean} True if removed
 */
export function removeSection(id) {
  const idx = sections.findIndex(s => s.id === id);
  if (idx === -1) return false;
  sections.splice(idx, 1);
  return true;
}

/**
 * Update section name
 * @param {number} id - Section ID
 * @param {string} name - New name
 * @returns {boolean} True if updated
 */
export function updateSectionName(id, name) {
  const sec = sections.find(s => s.id === id);
  if (sec) {
    sec.name = name;
    return true;
  }
  return false;
}

/**
 * Toggle section open/closed
 * @param {number} id - Section ID
 * @returns {boolean} New open state
 */
export function toggleSection(id) {
  const sec = sections.find(s => s.id === id);
  if (sec) {
    sec.open = !sec.open;
    return sec.open;
  }
  return false;
}

/**
 * Get section by ID
 * @param {number} id - Section ID
 * @returns {object|null} Section or null
 */
export function getSection(id) {
  return sections.find(s => s.id === id) || null;
}

/**
 * Add exercise to section
 * @param {number} secId - Section ID
 * @returns {object|null} Created exercise or null
 */
export function addExercise(secId) {
  const sec = sections.find(s => s.id === secId);
  if (!sec) return null;

  const id = ++exerciseCounter;
  const exercise = { id, name: '', progs: progLabels.map(() => ''), link: '' };
  sec.exercises.push(exercise);
  return exercise;
}

/**
 * Remove exercise from section
 * @param {number} secId - Section ID
 * @param {number} exId - Exercise ID
 * @returns {boolean} True if removed
 */
export function removeExercise(secId, exId) {
  const sec = sections.find(s => s.id === secId);
  if (!sec) return false;

  const idx = sec.exercises.findIndex(e => e.id === exId);
  if (idx === -1) return false;

  sec.exercises.splice(idx, 1);
  return true;
}

/**
 * Update exercise field
 * @param {number} secId - Section ID
 * @param {number} exId - Exercise ID
 * @param {string} field - Field name (name, link, or prog-{index})
 * @param {string} value - New value
 * @returns {boolean} True if updated
 */
export function updateExField(secId, exId, field, value) {
  const sec = sections.find(s => s.id === secId);
  if (!sec) return false;

  const ex = sec.exercises.find(e => e.id === exId);
  if (!ex) return false;

  if (field === 'name' || field === 'link') {
    ex[field] = value;
  } else if (field.startsWith('prog-')) {
    const idx = parseInt(field.slice(5), 10);
    if (!Array.isArray(ex.progs)) ex.progs = [];
    ex.progs[idx] = value;
  }
  return true;
}

/**
 * Get exercise by IDs
 * @param {number} secId - Section ID
 * @param {number} exId - Exercise ID
 * @returns {object|null} Exercise or null
 */
export function getExercise(secId, exId) {
  const sec = sections.find(s => s.id === secId);
  if (!sec) return null;
  return sec.exercises.find(e => e.id === exId) || null;
}

/**
 * Add a new program
 * @returns {string} New program label
 */
export function addProgram() {
  const label = nextProgramLabel();
  progLabels.push(label);

  // Extend all exercises with new program slot
  for (const sec of sections) {
    for (const ex of sec.exercises) {
      if (!Array.isArray(ex.progs)) ex.progs = [];
      ex.progs.push('');
    }
  }
  return label;
}

/**
 * Remove a program
 * @param {number} idx - Program index
 * @returns {string|null} Removed label or null
 */
export function removeProgram(idx) {
  if (!Number.isInteger(idx) || idx < 0 || idx >= progLabels.length) return null;
  if (progLabels.length <= 1) return null;

  const label = progLabels[idx];
  progLabels.splice(idx, 1);

  // Remove program slot from all exercises
  for (const sec of sections) {
    for (const ex of sec.exercises) {
      if (!Array.isArray(ex.progs)) ex.progs = [];
      ex.progs.splice(idx, 1);
    }
  }
  return label;
}

/**
 * Rename a program
 * @param {number} idx - Program index
 * @param {string} newLabel - New label
 * @returns {boolean} True if renamed
 */
export function renameProgram(idx, newLabel) {
  if (!Number.isInteger(idx) || idx < 0 || idx >= progLabels.length) return false;

  const normalized = String(newLabel || '').trim();
  if (!normalized) return false;

  const duplicate = progLabels.some((label, i) => i !== idx && String(label).trim().toLowerCase() === normalized.toLowerCase());
  if (duplicate) return false;

  progLabels[idx] = normalized;
  return true;
}

/**
 * Get next available program label
 * @returns {string} Next label
 */
export function nextProgramLabel() {
  const used = new Set(progLabels.map(label => String(label).trim().toUpperCase()));
  for (let i = 0; i < 26; i++) {
    const candidate = String.fromCharCode(65 + i);
    if (!used.has(candidate)) return candidate;
  }
  let n = 1;
  while (used.has('PROGRAMMA ' + n)) n++;
  return 'Programma ' + n;
}

/**
 * Get accent color for program index
 * @param {number} idx - Program index
 * @returns {string} Color hex
 */
export function getAccentColor(idx) {
  return ACCENT_COLORS[idx % ACCENT_COLORS.length];
}

/**
 * Reset all data (for new sheet)
 */
export function resetData() {
  sections = [];
  sectionCounter = 0;
  exerciseCounter = 0;
  progLabels = ['A'];
}

/**
 * Get complete state for serialization
 * @returns {object} Complete state
 */
export function getState() {
  return {
    sections: [...sections],
    sectionCounter,
    exerciseCounter,
    progLabels: [...progLabels]
  };
}

/**
 * Set complete state (for deserialization)
 * @param {object} state - State object
 */
export function setState(state) {
  sections = state.sections || [];
  sectionCounter = state.sectionCounter || 0;
  exerciseCounter = state.exerciseCounter || 0;
  progLabels = state.progLabels || ['A'];
}