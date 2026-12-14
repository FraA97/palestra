/**
 * Prescription parser module
 * Extracts structured data from natural language exercise descriptions
 * Extracted from editor_scheda.html inline script (lines 471-680)
 */

import { SERIES_REPS_OVERRIDES, seriesRepsKey, inferSeriesReps, collectSeriesRepsAmbiguities, resolveSeriesRepsAmbiguities } from './ambiguity.js';
import { escHtml } from '../utils/helpers.js';

/**
 * Parse a prescription string into structured badges and metadata
 * @param {string} value - The prescription text (e.g., "4x10 recupero 60s")
 * @param {string} contextKey - Context identifier for ambiguity tracking (e.g., exercise ID)
 * @returns {object} Parsed result with status, badges, warnings, meta
 */
export function parsePrescription(value, contextKey = '') {
  const original = String(value || '').trim();
  const empty = () => ({
    status: 'empty',
    original: '',
    badges: [],
    warnings: [],
    meta: { sets: null, reps: null, restSeconds: null, method: null }
  });
  if (!original) return empty();

  const badges = [];
  const warnings = [];
  const meta = { sets: null, reps: null, restSeconds: null, method: null };

  let remaining = original;

  const add = (type, text, data = null) => badges.push(data ? [type, text, data] : [type, text]);

  const consumeMatch = (match) => {
    if (!match || match.index == null) return;
    remaining = remaining.slice(0, match.index) + ' ' + remaining.slice(match.index + match[0].length);
  };

  const firstMatch = (re) => {
    re.lastIndex = 0;
    return re.exec(remaining);
  };

  const list = (value) => String(value || '').split(/\s*[\/·]\s*/).filter(Boolean).join(' / ');

  const secondsFrom = (amount, unit) => {
    const n = Number(String(amount).replace(',', '.'));
    return Math.max(1, Math.round(n * (/min/i.test(unit || '') ? 60 : 1)));
  };

  const restLabel = (seconds) => seconds >= 60 && seconds % 60 === 0 ? `⏱ ${seconds / 60} min` : `⏱ ${seconds}s`;

  const cleanResidual = (text) => String(text || '')
    .replace(/^[\s|,;:+\-–—]+|[\s|,;:+\-–—]+$/g, '')
    .replace(/^(?:con|e|più|poi)(?:\s+|$)/i, '')
    .replace(/\s{2,}/g, ' ').trim();

  let m;

  // Prescrizione a sfinimento: tollera anche lettere separate dall'estrazione PDF.
  m = original.match(/^\s*[xX×]\s*(\d+)\s*(?:a\s*)?s\s*f\s*i\s*n\s*i\s*m\s*e\s*n\s*t\s*o\s*$/i);
  if (m) {
    meta.sets = +m[1];
    meta.method = 'sfinimento';
    add('method', `${m[1]} serie a sfinimento`);
    return { status: 'exact', original, badges, warnings, meta };
  }

  if (/^x$/i.test(original)) return { status: 'exact', original, badges: [['series', '✓']], warnings, meta };

  // Superset naturale: "Superset: Panca 4x10 + Croci 4x12 recupero 60s"
  m = original.match(/^\s*(?:super\s*set|superset)\s*:?\s*(.+?)\s+(\d+)\s*(?:x|×|serie\s+da|set\s+da)\s*(\d+)\s*(?:rip(?:etizioni?)?|rep|r)?\s*\+\s*(.+?)\s+(\d+)\s*(?:x|×|serie\s+da|set\s+da)\s*(\d+)\s*(?:rip(?:etizioni?)?|rep|r)?(?:\s*(?:\||,|-)?\s*(?:r|rec\.?|recupero|pausa|pause)(?:\s+da|\s+di)?\s*(\d+(?:[.,]\d+)?)\s*(min(?:ut[oi])?|m|sec(?:ondi?)?|s|[”"]))?\s*$/i);
  if (m) {
    const rest = m[7] ? secondsFrom(m[7], m[8]) : null;
    meta.method = 'superset';
    meta.restSeconds = rest;
    add('method', 'Superset');
    add('series', `${m[1].trim()}: ${m[2]} serie × ${m[3]} rip`, { sets: +m[2], reps: +m[3], restSeconds: rest });
    add('series', `${m[4].trim()}: ${m[5]} serie × ${m[6]} rip`, { sets: +m[5], reps: +m[6], restSeconds: rest });
    if (rest) add('rest', restLabel(rest));
    return { status: 'exact', original, badges, warnings, meta };
  }

  // Circuito naturale: "4 giri di Push Up, Squat e Plank recupero 90s"
  m = original.match(/^\s*(?:circuito\s*:?\s*)?(\d+)\s*giri?(?:\s+di|\s*[:|-])\s*(.+?)(?:\s*(?:\||,|-)?\s*(?:r|rec\.?|recupero|pausa|pause)(?:\s+da|\s+di)?\s*(\d+(?:[.,]\d+)?)\s*(min(?:ut[oi])?|m|sec(?:ondi?)?|s|[”"]))?\s*$/i);
  if (m && /[,;+]|\se\s/i.test(m[2])) {
    const rest = m[3] ? secondsFrom(m[3], m[4]) : null;
    meta.method = 'circuito';
    meta.restSeconds = rest;
    add('method', `Circuito: ${m[1]} giri`);
    add('raw', `Esercizi: ${m[2].trim()}`);
    if (rest) add('rest', restLabel(rest));
    return { status: 'exact', original, badges, warnings, meta };
  }

  m = original.match(/^\s*(?:ladder|scala)\s*:?\s*(\d+(?:\s*[\/·-]\s*\d+)+)\s*(?:rip(?:etizioni?)?|rep)?\s*$/i);
  if (m) {
    meta.method = 'ladder';
    add('method', 'Ladder');
    add('series', 'Ripetizioni: ' + list(m[1].replace(/-/g, ' / ')));
    return { status: 'exact', original, badges, warnings, meta };
  }

  // EMOM e AMRAP, con eventuali dettagli mantenuti.
  m = original.match(/^\s*(EMOM|AMRAP)(?:\s+(\d+(?:[.,]\d+)?)\s*(min(?:ut[oi])?|m))?\s*:?\s*(.*)$/i);
  if (m) {
    const method = m[1].toUpperCase();
    meta.method = method.toLowerCase();
    add('method', method + (m[2] ? ` ${String(m[2]).replace(',', '.')} min` : ''));
    if (cleanResidual(m[4])) add('raw', 'Dettagli: ' + cleanResidual(m[4]));
    return { status: cleanResidual(m[4]) ? 'partial' : 'exact', original, badges, warnings, meta };
  }

  // Progressione completa di carico, serie e RIR.
  m = original.match(/^(?:(.+?)\s*[–—]\s*)?(.+?)\s*[xX×]\s*(\d+(?:\s*\/\s*\d+)+)\s*(?:set|sets|serie)\s*[xX×]\s*(\d+(?:\s*\/\s*\d+)+)\s*RIR\s*$/i);
  if (m && /(?:%|\bRM\b|\bRPE\b|\bRIR\b|\bBW\b|\bkg\b|\blbs?\b|peso\s+corporeo|max\.?)/i.test(m[2])) {
    if (m[1]) add('raw', 'Esercizio: ' + m[1].trim());
    add('load', 'Carico: ' + m[2].trim());
    add('series', 'Serie: ' + list(m[3]));
    add('load', 'RIR: ' + list(m[4]));
    warnings.push('Ripetizioni non specificate');
    return { status: 'exact', original, badges, warnings, meta };
  }

  // Serie/ripetizioni: prima gestisce ripetizioni composte/per lato,
  // poi usa le etichette esplicite e infine l'euristica.
  let seriesData = null;

  // A+B x C: C serie da A+B ripetizioni (destra + sinistra).
  m = firstMatch(/(\d+)\s*\+\s*(\d+)\s*(?:rip(?:etizioni?)?|reps?)?\s*(?:x|×)\s*(\d+)\s*(?:serie|series|set|sets|s\b)?/i);
  if (m) {
    seriesData = { sets: +m[3], reps: `${m[1]}+${m[2]}`, confidence: 'compound-reps', repsPerSide: true };
    consumeMatch(m);
  }

  // C x A+B: C serie da A+B ripetizioni.
  if (!seriesData) {
    m = firstMatch(/(\d+)\s*(?:serie|series|set|sets|s\b)?\s*(?:x|×)\s*(\d+)\s*\+\s*(\d+)\s*(?:rip(?:etizioni?)?|reps?)?/i);
    if (m) {
      seriesData = { sets: +m[1], reps: `${m[2]}+${m[3]}`, confidence: 'compound-reps', repsPerSide: true };
      consumeMatch(m);
    }
  }
  if (!seriesData) m = firstMatch(/(\d+)\s*(?:serie|series|set|sets)\s*(?:x|×|da|di|per)\s*(\d+)\s*(?:rip(?:etizioni?)?|reps?|r\b)?/i);
  if (!seriesData && m) { seriesData = { sets: +m[1], reps: +m[2], confidence: 'explicit' }; consumeMatch(m); }
  if (!seriesData) {
    m = firstMatch(/(\d+)\s*(?:rip(?:etizioni?)?|reps?|r)\s*(?:x|×|per)\s*(\d+)\s*(?:serie|series|set|sets|s)\b/i);
    if (m) { seriesData = { sets: +m[2], reps: +m[1], confidence: 'explicit' }; consumeMatch(m); }
  }
  if (!seriesData) {
    m = firstMatch(/(\d+)\s*s\s*(?:x|×)\s*(\d+)\s*r\b/i);
    if (m) { seriesData = { sets: +m[1], reps: +m[2], confidence: 'explicit' }; consumeMatch(m); }
  }
  if (!seriesData) {
    m = firstMatch(/(\d+)\s*r\s*(?:x|×)\s*(\d+)\s*s\b/i);
    if (m) { seriesData = { sets: +m[2], reps: +m[1], confidence: 'explicit' }; consumeMatch(m); }
  }
  if (!seriesData) {
    m = firstMatch(/(\d+)\s*(?:x|×)\s*(\d+)\s*(rip(?:etizioni?)?|reps?|r\b)?/i);
    if (m) {
      if (m[3]) seriesData = { sets: +m[1], reps: +m[2], confidence: 'explicit-reps' };
      else seriesData = inferSeriesReps(+m[1], +m[2], original, contextKey);
      consumeMatch(m);
      if (seriesData.ambiguous) {
        meta.seriesRepsAmbiguity = {
          source: original,
          contextKey,
          candidateA: seriesData.candidateA,
          candidateB: seriesData.candidateB
        };
        warnings.push('Conferma necessaria: ordine serie/ripetizioni ambiguo');
      }
    }
  }

  // Recupero: rec, recupero, pausa/e; secondi, virgolette o minuti.
  m = firstMatch(/(?:\bR\s*|\brec\.?\s*|\brecupero\s*|\bpausa(?:e)?\s*|\bpause\s*)(?:da\s+|di\s+)?(\d+(?:[.,]\d+)?)\s*(min(?:ut[oi])?|m|sec(?:ondi?)?|s|[”"])?/i);
  if (m) {
    meta.restSeconds = secondsFrom(m[1], m[2]);
    add('rest', restLabel(meta.restSeconds));
    consumeMatch(m);
  }

  // Recupero senza prefisso: 60", 60″, 60s, 60 sec.
  // L'unita' e' obbligatoria per non confondere carichi o ripetizioni con un timer.
  if (!meta.restSeconds) {
    m = firstMatch(/\b(\d+(?:[.,]\d+)?)\s*(sec(?:ond[oi])?|s\b|[”"″])(?=\s|$|[,;])/i);
    if (m) {
      meta.restSeconds = secondsFrom(m[1], m[2]);
      add('rest', restLabel(meta.restSeconds));
      consumeMatch(m);
    }
  }

  // Tempo sotto tensione.
  m = firstMatch(/(?:\btempo(?:\s+sotto\s+tensione)?|\bTUT)\s*:?\s*(\d+)\s*[-–—]\s*(\d+)\s*[-–—]\s*(\d+)(?:\s*[-–—]\s*(\d+))?/i);
  if (m) {
    meta.method = 'tempo';
    add('method', 'Tempo: ' + [m[1], m[2], m[3], m[4]].filter(Boolean).join('-'));
    consumeMatch(m);
  }

  // Carico e intensità, ovunque nel testo.
  m = firstMatch(/\b(\d+(?:[.,]\d+)?(?:\s*[-–—]\s*\d+(?:[.,]\d+)?)?)\s*%/i);
  if (m) {
    add('load', m[1].replace(/\s+/g, '').replace(/[–—]/g, '-').replace(',', '.') + ' %');
    consumeMatch(m);
  } else if ((m = firstMatch(/\b(\d+(?:[.,]\d+)?(?:\s*[-–—]\s*\d+(?:[.,]\d+)?)?)\s*(kg|kgs|lb|lbs)\b(?:\s*(o\s*\+|\+|o\s*più))?/i))) {
    const progression = m[3] ? ' ' + m[3].replace(/\s+/g, ' ').trim() : '';
    add('load', m[1].replace(',', '.') + ' ' + (/^kg/i.test(m[2]) ? 'kg' : 'lbs') + progression);
    consumeMatch(m);
  } else if ((m = firstMatch(/\b(RPE|RIR)\s*(\d+(?:[.,]\d+)?)\b/i))) {
    add('load', m[1].toUpperCase() + ' ' + m[2].replace(',', '.'));
    consumeMatch(m);
  } else if ((m = firstMatch(/\b(BW|peso\s+corporeo|bodyweight)\b/i))) {
    add('load', 'BW');
    consumeMatch(m);
  }

  if (seriesData) {
    meta.sets = seriesData.sets;
    meta.reps = seriesData.reps;
    add('series', `${seriesData.sets} serie × ${seriesData.reps} rip`, { sets: seriesData.sets, reps: seriesData.reps, restSeconds: meta.restSeconds });
  }

  // Recupero autonomo senza serie è comunque valido.
  const residual = cleanResidual(remaining.replace(/\s*[xX×]\s*/g, ' ').replace(/\s+/g, ' '));
  if (badges.length) {
    if (residual) add('raw', 'Note: ' + residual);
    return { status: residual ? 'partial' : 'exact', original, badges, warnings, meta };
  }
  return { status: 'raw', original, badges: [['raw', original]], warnings, meta };
}

/**
 * Parse params - returns only the badges (for backward compatibility)
 * @param {string} s - Prescription string
 * @returns {Array} Badges array
 */
export function parseParams(s) {
  return parsePrescription(s).badges;
}

/**
 * Render badge preview HTML for live preview in editor
 * @param {string} str - Prescription string
 * @returns {string} HTML string of badges
 */
export function renderBadgePreview(str) {
  if (!String(str || '').trim()) return '';
  const parsed = parsePrescription(str);
  return parsed.badges.map(([t, txt]) => `<span class="badge ${t}">${escHtml(txt)}</span>`).join('') +
    parsed.warnings.map(txt => `<span class="badge warning">${escHtml(txt)}</span>`).join('');
}

/**
 * Exercise templates catalog
 * @type {object}
 */
export const EXERCISE_TEMPLATES = {
  'sets-reps': {
    name: 'Serie e ripetizioni',
    description: 'Crea card per serie, ripetizioni e recupero, con tracking interattivo nell\'app.',
    example: '4x10 recupero 60s',
    preview: '4 serie · 10 rip · timer 60s'
  },
  'superset': {
    name: 'Superset',
    description: 'Collega due esercizi eseguiti consecutivamente e aggiunge il recupero finale.',
    example: 'Superset: Panca 4x10 + Croci 4x12 recupero 60s',
    preview: 'Panca 4×10 + Croci 4×12 · timer'
  },
  'circuit': {
    name: 'Circuito',
    description: 'Raggruppa più esercizi ripetuti per un numero definito di giri.',
    example: 'Circuito: 4 giri di Push Up, Squat e Plank recupero 90s',
    preview: '4 giri · elenco esercizi · timer'
  },
  'ladder': {
    name: 'Ladder',
    description: 'Mostra una progressione crescente o decrescente di ripetizioni.',
    example: 'Ladder: 2 / 4 / 6 / 8 / 10 rip',
    preview: 'Ladder · progressione ripetizioni'
  },
  'emom': {
    name: 'EMOM',
    description: 'All\'inizio di ogni minuto esegui il lavoro indicato.',
    example: 'EMOM 10 min: 8 squat',
    preview: 'EMOM 10 min · dettagli conservati'
  },
  'amrap': {
    name: 'AMRAP',
    description: 'Esegui il massimo numero di ripetizioni o giri nel tempo indicato.',
    example: 'AMRAP 12 min: burpees e plank',
    preview: 'AMRAP 12 min · dettagli conservati'
  },
  'tempo': {
    name: 'Tempo sotto tensione',
    description: 'Definisce le fasi eccentrica, pausa e concentrica, più il recupero.',
    example: '3x8 tempo 3-1-1 recupero 60s',
    preview: '3×8 · tempo 3-1-1 · timer'
  },
  'rest': {
    name: 'Recupero',
    description: 'Aggiunge un timer di recupero a una prescrizione standard.',
    example: '3x10 pausa 90s',
    preview: '3×10 · timer 90s'
  },
  'notes': {
    name: 'Nota strutturata',
    description: 'Mantiene integralmente un\'indicazione tecnica o di sicurezza.',
    example: 'Nota: movimento controllato, non arrivare a cedimento',
    preview: 'Nota sempre visibile'
  }
};

/**
 * Apply an exercise template to a program input field
 * @param {number} secId - Section ID
 * @param {number} exId - Exercise ID
 * @param {number} idx - Program index
 * @param {string} key - Template key
 */
export function applyExerciseTemplate(secId, exId, idx, key) {
  const item = EXERCISE_TEMPLATES[key];
  if (!item) return;
  const input = document.getElementById(`prog-input-${exId}-${idx}`);
  if (!input) return;
  input.value = item.example;
  updateExField(secId, exId, 'prog-' + idx, item.example);
  input.focus();
  input.setSelectionRange(item.example.length, item.example.length);
  document.querySelector('#ui-dialog-overlay .ui-dialog-close')?.click();
}

/**
 * Open template picker dialog
 * @param {number} secId - Section ID
 * @param {number} exId - Exercise ID
 * @param {number} idx - Program index
 * @returns {Promise}
 */
export async function openTemplatePicker(secId, exId, idx) {
  const { uiDialog } = await import('../ui/dialog.js');
  const cards = Object.entries(EXERCISE_TEMPLATES).map(([key, item]) => `
    <button type="button" class="template-card"
      onclick="applyExerciseTemplate(${secId},${exId},${idx},'${key}')">
      <strong>${escHtml(item.name)}</strong>
      <span>${escHtml(item.description)}</span>
      <code>${escHtml(item.example)}</code>
      <small>Anteprima: ${escHtml(item.preview)}</small>
    </button>
  `).join('');

  return uiDialog({
    title: 'Scegli un template',
    confirmText: 'Chiudi',
    html: `<p class="template-intro">I template usano un linguaggio naturale e producono card avanzate nell'app.</p>
      <div class="template-catalog">${cards}</div>`
  });
}

/**
 * Generate smart suggestions for a prescription value
 * @param {string} value - Prescription string
 * @returns {Array} Array of suggestion objects
 */
export function smartSuggestions(value) {
  const v = String(value || '').trim();
  const items = [];
  if (!v) return items;

  const parsed = parsePrescription(v);

  if (parsed.status === 'raw') {
    const nums = v.match(/(\d+)\D+(\d+)/);
    if (nums) items.push({
      title: 'Rendi interattive serie e ripetizioni',
      example: `${nums[1]}x${nums[2]} recupero 60s`,
      benefit: 'Abilita tracking delle serie e timer rapido'
    });
    if (/superset|super set/i.test(v)) items.push({
      title: 'Struttura il superset',
      example: 'Superset: Panca 4x10 + Croci 4x12 recupero 60s',
      benefit: 'Crea due card serie e un timer'
    });
    if (/circuit|giri/i.test(v)) items.push({
      title: 'Struttura il circuito',
      example: 'Circuito: 4 giri di Push Up, Squat e Plank recupero 90s',
      benefit: 'Evidenzia giri, esercizi e recupero'
    });
  } else if (parsed.meta.sets && parsed.meta.reps && !parsed.meta.restSeconds) {
    items.push({
      title: 'Aggiungi un recupero',
      example: v + ' recupero 60s',
      benefit: 'Abilita il pulsante Avvia recupero dopo ogni serie'
    });
  }
  return items.slice(0, 3);
}

/**
 * Render smart suggestions HTML
 * @param {number} secId - Section ID
 * @param {number} exId - Exercise ID
 * @param {number} idx - Program index
 * @param {string} value - Prescription value
 * @returns {string} HTML string
 */
export function renderSmartSuggestions(secId, exId, idx, value) {
  const v = String(value || '').trim();
  if (!v) return '';

  const parsed = parsePrescription(v);
  const ambiguity = parsed.meta && parsed.meta.seriesRepsAmbiguity;
  const advanced = parsed.badges.some(([t]) => ['series', 'rest', 'method', 'load'].includes(t));
  const preview = parsed.badges.map(([t, txt]) => `<span class="badge ${t}">${escHtml(txt)}</span>`).join('');

  const interpretation = ambiguity
    ? `<div class="recognition-preview raw">
        <strong>⚠️ Ordine serie/ripetizioni ambiguo</strong>
        <div style="margin-top:5px">Possibili risultati:
          <b>${ambiguity.candidateA.sets} serie × ${ambiguity.candidateA.reps} rip</b> oppure
          <b>${ambiguity.candidateB.sets} serie × ${ambiguity.candidateB.reps} rip</b>.
        </div>
        <small>Prima di generare l'app ti verrà chiesta conferma.</small>
      </div>`
    : `<div class="recognition-preview ${advanced ? 'advanced' : 'raw'}">
        <strong>${advanced ? '✅ Riconosciuto' : 'ℹ️ Testo mantenuto'}</strong>
        <div>${preview}</div>
        <small>${parsed.status === 'partial' ? 'La parte aggiuntiva resta visibile come nota.' : advanced ? 'Funzioni interattive attive.' : 'Testo mantenuto senza modifiche.'}</small>
      </div>`;

  const suggestions = smartSuggestions(v);
  if (!suggestions.length) return interpretation;

  return interpretation + '<div class="suggestions-title">💡 Migliora la struttura</div>' +
    suggestions.map(item => `
      <button type="button" class="suggestion-chip"
        onclick="applySuggestedPattern(${secId},${exId},${idx},decodeURIComponent('${encodeURIComponent(item.example)}'))">
        <span>
          <strong>${escHtml(item.title)}</strong>
          <code>${escHtml(item.example)}</code>
          <small>${escHtml(item.benefit)}</small>
        </span>
      </button>
    `).join('');
}

/**
 * Apply a suggested pattern to an input field
 * @param {number} secId - Section ID
 * @param {number} exId - Exercise ID
 * @param {number} idx - Program index
 * @param {string} value - Value to apply
 */
export function applySuggestedPattern(secId, exId, idx, value) {
  const input = document.getElementById(`prog-input-${exId}-${idx}`);
  if (!input) return;
  input.value = value;
  updateExField(secId, exId, 'prog-' + idx, value);
  input.focus();
}

/**
 * Open syntax guide dialog
 * @returns {Promise}
 */
export async function openSyntaxGuide() {
  const { uiDialog } = await import('../ui/dialog.js');
  return uiDialog({
    title: 'Come scrivere i parametri',
    confirmText: 'Ho capito',
    html: `<p>Scrivi naturalmente: GymSheet riconosce sinonimi, abbreviazioni, spazi e punteggiatura. Le parti comprese diventano card; il testo restante non viene mai perso.</p>
    <div class="syntax-grid">
      <div class="syntax-example"><code>4 serie da 10 recupero 1 minuto</code>Serie, ripetizioni, tracking e timer.</div>
      <div class="syntax-example"><code>4 set da 10 con pause da 60"</code>Stesso risultato con parole diverse.</div>
      <div class="syntax-example"><code>Superset: Panca 4x10 + Croci 4x12</code>Due card serie collegate.</div>
      <div class="syntax-example"><code>Circuito: 4 giri di Push Up, Squat e Plank</code>Giri e lista esercizi.</div>
      <div class="syntax-example"><code>3x8 tempo 3-1-1 recupero 60s</code>Tempo sotto tensione e recupero.</div>
      <div class="syntax-example"><code>AMRAP 12 min: burpees e plank</code>Metodo e dettagli sempre visibili.</div>
    </div>`
  });
}