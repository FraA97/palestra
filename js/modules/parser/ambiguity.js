/**
 * Series/Reps ambiguity resolution module
 * Handles cases where "4x10" could mean 4 sets x 10 reps or 10 sets x 4 reps
 * Extracted from editor_scheda.html inline script (lines 473-512)
 */

import { uiDialog, uiEscape } from '../ui/dialog.js';

/**
 * Global map of user overrides for ambiguous series/reps
 * Key format: "contextKey::value" (e.g., "ex-123::4x10")
 * Value: { sets, reps }
 */
export const SERIES_REPS_OVERRIDES = new Map();

/**
 * Build a unique key for series/reps override tracking
 * @param {string} value - The prescription value
 * @param {string} contextKey - Context identifier (e.g., exercise ID)
 * @returns {string} Normalized key
 */
export function seriesRepsKey(value, contextKey = '') {
  return String(contextKey || '') + '::' + String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/**
 * Infer series/reps from two numbers using heuristics
 * @param {number} first - First number
 * @param {number} second - Second number
 * @param {string} source - Original prescription string
 * @param {string} contextKey - Context identifier
 * @returns {object} Parsed result with ambiguity info
 */
export function inferSeriesReps(first, second, source, contextKey = '') {
  const a = Number(first);
  const b = Number(second);
  const key = seriesRepsKey(source, contextKey);
  const override = SERIES_REPS_OVERRIDES.get(key);

  if (override) return { ...override, ambiguous: false, confidence: 'confirmed' };
  if (a === b) return { sets: a, reps: b, ambiguous: false, confidence: 'equal' };

  const low = Math.min(a, b);
  const high = Math.max(a, b);

  // Euristica conservativa: il valore piccolo è quasi certamente il numero di serie
  // solo quando rientra nella fascia tipica 1-5 e l'altro valore è almeno 6.
  if (low <= 5 && high >= 6) {
    return { sets: low, reps: high, ambiguous: false, confidence: 'high' };
  }

  // Nei casi non nettamente distinguibili non si forza una decisione silenziosa.
  return {
    sets: a,
    reps: b,
    ambiguous: true,
    confidence: 'uncertain',
    contextKey,
    candidateA: { sets: a, reps: b },
    candidateB: { sets: b, reps: a },
    source: String(source || '')
  };
}

/**
 * Collect all series/reps ambiguities from all programs
 * @param {object} programs - Programs object from buildPrograms()
 * @returns {Array} Array of ambiguity objects
 */
export function collectSeriesRepsAmbiguities(programs) {
  const ambiguities = [];
  for (const sections of Object.values(programs || {})) {
    for (const section of sections || []) {
      for (const ex of section.exercises || []) {
        const parsed = parsePrescription(ex.params, ex.id);
        const ambiguity = parsed.meta && parsed.meta.seriesRepsAmbiguity;
        if (ambiguity && !SERIES_REPS_OVERRIDES.has(seriesRepsKey(ex.params, ex.id))) {
          ambiguities.push(ambiguity);
        }
      }
    }
  }
  return ambiguities;
}

/**
 * Resolve all series/reps ambiguities by prompting the user
 * @param {object} programs - Programs object from buildPrograms()
 * @returns {Promise<boolean>} True if all resolved
 */
export async function resolveSeriesRepsAmbiguities(programs) {
  const ambiguities = collectSeriesRepsAmbiguities(programs);

  for (const item of ambiguities) {
    const a = item.candidateA;
    const b = item.candidateB;

    const first = await uiDialog({
      title: 'Conferma serie e ripetizioni',
      html: `<p>La prescrizione <strong>${uiEscape(item.source)}</strong> può essere interpretata in due modi.</p>
             <p style="margin-top:10px">Seleziona il risultato corretto:</p>`,
      cancelText: `${b.sets} serie × ${b.reps} rip`,
      confirmText: `${a.sets} serie × ${a.reps} rip`,
      tone: 'primary'
    });

    SERIES_REPS_OVERRIDES.set(
      seriesRepsKey(item.source, item.contextKey),
      first ? { sets: a.sets, reps: a.reps } : { sets: b.sets, reps: b.reps }
    );
  }
  return true;
}