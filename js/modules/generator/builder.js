/**
 * Programs builder module
 * Builds programs structure from sections
 * Extracted from editor_scheda.html inline script (buildPrograms function)
 */

import { getSections, getProgLabels } from '../data/model.js';
import { slugify, sectionType } from '../utils/helpers.js';

/**
 * Build programs structure from sections
 * @returns {object} { programs, progKeys, progLabelsCopy }
 */
export function buildPrograms() {
  const KEYS = 'abcdefghijklmnopqrstuvwxyz';
  const progLabels = getProgLabels();
  const progKeys = progLabels.map((_, i) => KEYS[i] || String(i));
  const programs = Object.fromEntries(progKeys.map(k => [k, []]));
  const idCounter = {};

  /**
   * Generate unique exercise ID
   * @param {string} prog - Program key
   * @param {string} name - Exercise name
   * @returns {string} Unique ID
   */
  function makeId(prog, name) {
    const slug = prog + '-' + slugify(name).slice(0, 30);
    idCounter[slug] = (idCounter[slug] || 0) + 1;
    return idCounter[slug] > 1 ? slug + '-' + idCounter[slug] : slug;
  }

  const sections = getSections();
  for (const sec of sections) {
    const stype = sectionType(sec.name);
    progKeys.forEach((progKey, i) => {
      const exercises = sec.exercises
        .filter(ex => ex.name.trim() && (ex.progs[i] || '').trim())
        .map(ex => ({
          id: makeId(progKey, ex.name),
          name: ex.name.trim(),
          params: (ex.progs[i] || '').trim(),
          link: /^https?:\/\//.test(ex.link) ? ex.link.trim() : ''
        }));

      if (exercises.length) {
        programs[progKey].push({ section: sec.name, stype, exercises });
      }
    });
  }

  return { programs, progKeys, progLabelsCopy: [...progLabels] };
}