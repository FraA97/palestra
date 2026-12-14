/**
 * HTML Generator module
 * Generates the complete HTML for the workout app (preview and full versions)
 * Extracted from editor_scheda.html inline script (lines 1056-1335)
 */

import { SECTION_COLORS, TAB_COLORS, ACCENT_COLORS, PREVIEW_FREE } from '../utils/constants.js';
import { escHtml, slugify, ytIdFromUrl, parseRestSecs } from '../utils/helpers.js';
import { parsePrescription } from '../parser/prescription.js';

/**
 * Render a single exercise card
 * @param {object} ex - Exercise object with id, name, params, link
 * @param {string} stype - Section type (warmup, main, core, cardio, cooldown)
 * @param {boolean} locked - Whether the card is locked (preview mode)
 * @param {string} sectionName - Section name for data attribute
 * @returns {string} HTML string for the exercise card
 */
export function renderExerciseCard(ex, stype, locked = false, sectionName = 'Generale') {
  const ytId = ytIdFromUrl(ex.link);
  const ytVideoId = ytId ? escHtml(ytId) : '';
  const encodedId = encodeURIComponent(ex.id);
  const parsed = parsePrescription(ex.params, ex.id);
  const badges = parsed.badges.map(([t, txt, data], badgeIndex) => {
    if (t === 'rest') {
      const secs = Number(parsed.meta.restSeconds || parseRestSecs(txt));
      return secs > 0 ? `<button class="badge rest" onclick="runTimer(${secs})">${escHtml(txt)}</button>` : `<span class="badge rest">${escHtml(txt)}</span>`;
    }
    if (t === 'series' && data && data.sets && data.reps && !locked) {
      const rest = Number(data.restSeconds || parsed.meta.restSeconds || 0);
      const trackerId = ex.id + '__' + badgeIndex;
      return `<button class="badge series series-track-btn" data-series-id="${escHtml(trackerId)}" data-total="${data.sets}" onclick="openSeriesTracker(decodeURIComponent('${encodeURIComponent(trackerId)}'),${data.sets},${data.reps},${rest},decodeURIComponent('${encodedId}'))">${escHtml(txt)} <span class="series-progress" data-progress-id="${escHtml(trackerId)}">0/${data.sets}</span></button>`;
    }
    return `<span class="badge ${t}">${escHtml(txt)}</span>`;
  }).join('');
  const warnings = parsed.warnings.map(txt => `<span class="badge warning">${escHtml(txt)}</span>`).join('');
  const badgesHtml = (badges || warnings) ? `<div class="badges" data-parse-status="${parsed.status}" data-original="${escHtml(parsed.original)}">${badges}${warnings}</div>` : '';
  const noteArea = locked ? '' : `
    <div class="note-head"><div class="note-label">📝 Note / Peso usato</div></div>
    <textarea class="note-input" data-note-id="${ex.id}" rows="1" placeholder="es. peso, note…" oninput="saveNote('${ex.id}',this.value,this)"></textarea>`;

  const actionBtns = !locked ? `
    <div style="display:flex;gap:8px;flex-shrink:0">
      <button type="button" class="detail-action-btn history" onclick="showProg('${ex.id}')" style="background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;border-radius:8px;padding:8px 12px;font-size:.8rem;font-weight:600;cursor:pointer">📊 Storico</button>
      ${ytVideoId ? `<button type="button" class="detail-action-btn video" onclick="openVideoModal('${ytVideoId}')" style="background:#fff0f0;color:#dc2626;border:1px solid #fecaca;border-radius:8px;padding:8px 12px;font-size:.8rem;font-weight:600;cursor:pointer">▶️ Video</button>` : ''}
    </div>` : '';

  return `  <div class="card ${stype}${locked ? ' card-locked' : ''}" id="${ex.id}" data-section="${escHtml(sectionName || 'Generale')}" data-yt-id="${ytVideoId}">
    <div class="card-top"><span class="exercise-name">${escHtml(ex.name)}</span>${actionBtns}</div>
    ${badgesHtml}${noteArea}
  </div>`;
}

/**
 * Render a program panel with its sections and exercises
 * @param {string} progKey - Program key (A, B, C, etc.)
 * @param {Array} sections - Array of section objects for this program
 * @param {boolean} isPreview - Whether this is preview mode
 * @returns {string} HTML string for the panel
 */
export function renderPanel(progKey, sections, isPreview = false) {
  let html = `\n<div class="panel" id="panel-${progKey}">\n`;
  let count = 0;
  let gateOpened = false;

  const visibleSections = (sections || []).filter(sec => Array.isArray(sec.exercises) && sec.exercises.length > 0);
  for (const sec of visibleSections) {
    const sectionName = (sec.section || 'Generale').trim() || 'Generale';
    const color = SECTION_COLORS[sec.stype] || '#6b7280';
    html += `
  <div class="section-header" data-section-header="${escHtml(sectionName)}">
    <div class="section-dot" style="background:${color}"></div>
    <h2>${escHtml(sectionName)}</h2>
  </div>\n`;
    for (const ex of sec.exercises) {
      const locked = isPreview && count >= PREVIEW_FREE;
      if (locked && !gateOpened) {
        html += `<div class="preview-gate"><div class="preview-fade"></div>\n`;
        gateOpened = true;
      }
      html += renderExerciseCard(ex, sec.stype, locked, sectionName) + '\n';
      count++;
    }
  }

  if (isPreview && gateOpened) {
    const hidden = count - PREVIEW_FREE;
    html += `  <div class="gate-card">
    <div style="font-size:2rem;margin-bottom:8px">🔒</div>
    <h3>${hidden} esercizi nascosti</h3>
    <p>Stai vedendo l'anteprima gratuita. Acquista la scheda completa per sbloccare tutti gli esercizi e usarla sul tuo smartphone.</p>
    <button class="gate-btn" onclick="buyFull()">🛒 Acquista la scheda — €3</button>
  </div>\n</div>\n`;
  }

  html += `</div><!-- /panel-${progKey} -->\n`;
  return html;
}

/**
 * Generate complete HTML for the workout app
 * @param {object} meta - Metadata object with title and weeks
 * @param {object} programs - Programs object keyed by progKey
 * @param {Array} progKeys - Array of program keys
 * @param {Array} progLabelsList - Array of program labels
 * @param {string} storageKey - Storage key prefix
 * @param {boolean} isPreview - Whether this is preview mode
 * @returns {string} Complete HTML document
 */
export function generateHtml(meta, programs, progKeys, progLabelsList, storageKey, isPreview = false) {
  const exNames = {};
  const exSections = {};
  for (const secs of Object.values(programs))
    for (const sec of secs)
      for (const ex of sec.exercises) {
        exNames[ex.id] = ex.name;
        exSections[ex.id] = sec.section || 'Generale';
      }

  const dynTabCss = progKeys.map((k, i) =>
    `.tab-btn.active-${k}{color:white;border-color:${TAB_COLORS[k] || ACCENT_COLORS[i % ACCENT_COLORS.length]}}`
  ).join('') + (isPreview ? '' : `.tab-btn.active-storico{color:white;border-color:#f59e0b}`);

  const dynBadgeCss = progKeys.map((k, i) =>
    `.prog-badge.${k}{background:${ACCENT_COLORS[i % ACCENT_COLORS.length]}}`
  ).join('');

  const tabButtonsHtml = isPreview
    ? progKeys.map((k, i) => `<button class="tab-btn" id="tab-${k}" onclick="showTab('${k}')">Prog. ${escHtml(progLabelsList[i])}</button>`).join('\n    ')
    : [
        ...progKeys.map((k, i) => `<button class="tab-btn" id="tab-${k}" onclick="showTab('${k}')">Prog. ${escHtml(progLabelsList[i])}</button>`),
        `<button class="tab-btn" id="tab-storico" onclick="showTab('storico')">📊 Storico</button>`
      ].join('\n    ');

  const panelsHtml = progKeys.map(k => renderPanel(k, programs[k] || [], isPreview)).join('');

  const allTabsJson = isPreview ? JSON.stringify(progKeys) : JSON.stringify([...progKeys, 'storico']);
  const firstKey = progKeys[0] || 'a';

  const title       = escHtml(meta.title);
  const subtitle    = escHtml(meta.weeks || 'Scheda di allenamento');
  const exNamesJson = JSON.stringify(exNames);
  const exSectionsJson = JSON.stringify(exSections);
  const NK = storageKey + '_notes';
  const HK = storageKey + '_history';
  const TK = storageKey + '_sets';

  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
<title>${title}</title>
<style>
  :root{--bg:#f5f5f5;--card:#fff;--primary:#1e3a5f;--text:#1a1a1a;--muted:#6b7280;--border:#e5e7eb;--warmup:#f59e0b;--lower:#3b82f6;--upper:#8b5cf6;--misc:#10b981;}
  *{box-sizing:border-box;margin:0;padding:0}
  body{font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:var(--bg);color:var(--text);min-height:100vh}
  header{background:var(--primary);color:white;padding:16px 16px 0;position:sticky;top:0;z-index:100;box-shadow:0 2px 8px rgba(0,0,0,.2)}
  header h1{font-size:1.1rem;font-weight:700;letter-spacing:.5px}
  header p{font-size:.8rem;opacity:.75;margin-top:2px}
  .app-header-row{display:flex;justify-content:space-between;align-items:center;min-height:4px}.back-to-app{border:1px solid rgba(255,255,255,.4);background:rgba(255,255,255,.12);color:#fff;border-radius:8px;padding:6px 9px;font-size:.75rem;font-weight:700;cursor:pointer;margin-bottom:8px}.file-sync-state{font-size:.68rem;color:#64748b;line-height:1.25;max-width:145px}.file-sync-state.ok{color:#166534}.file-sync-state.warn{color:#92400e}
  .tabs{display:flex;margin-top:12px;gap:4px;overflow-x:auto}
  .tab-btn{flex:1;min-width:60px;padding:10px 6px;background:transparent;border:none;color:rgba(255,255,255,.65);font-size:.82rem;font-weight:600;cursor:pointer;border-bottom:3px solid transparent;transition:all .2s}
  ${dynTabCss}
  .panel{display:none;padding:12px 12px 80px}.panel.active{display:block}
  .section-header{display:flex;align-items:center;gap:8px;margin:18px 0 10px;min-height:20px}.panel>.section-header:first-child{margin-top:8px}
  .section-dot{width:10px;height:10px;border-radius:50%;flex-shrink:0}
  .section-header h2{font-size:.85rem;text-transform:uppercase;letter-spacing:.8px;font-weight:700;color:var(--muted)}
  .card{background:var(--card);border-radius:12px;padding:14px;margin-bottom:10px;box-shadow:0 1px 4px rgba(0,0,0,.07);border-left:4px solid var(--border)}
  .card.warmup{border-left-color:var(--warmup)}.card.lower{border-left-color:var(--lower)}.card.upper{border-left-color:var(--upper)}.card.misc{border-left-color:var(--misc)}
  .card-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
  .exercise-name{font-size:.95rem;font-weight:600;line-height:1.3;flex:1}
  .yt-btn{background:#f00;color:white;border:none;border-radius:6px;padding:5px 8px;font-size:.75rem;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;gap:3px;flex-shrink:0;font-weight:600}
  .badges{display:flex;flex-wrap:wrap;gap:5px;margin:8px 0}
  .badge{background:#f3f4f6;border-radius:6px;padding:3px 8px;font-size:.75rem;font-weight:500;border:1px solid var(--border)}
  .badge.series{background:#eff6ff;border-color:#bfdbfe;color:#1d4ed8}.badge.rest{background:#fef3c7;border-color:#fde68a;color:#92400e}.badge.load{background:#f0fdf4;border-color:#bbf7d0;color:#15803d}.badge.raw{background:#f8fafc;border-color:#cbd5e1;color:#475569;font-weight:500}.badge.method{background:#f5f3ff;border-color:#c4b5fd;color:#6d28d9}.badge.warning{background:#fff7ed;border-color:#fed7aa;color:#9a3412;font-weight:500}
  .note-label{font-size:.72rem;color:var(--muted);margin-top:10px;margin-bottom:4px;font-weight:500}
  .note-input{width:100%;border:1px solid var(--border);border-radius:8px;padding:8px 10px;font-size:.85rem;background:#fafafa;color:var(--text);resize:none;font-family:inherit;transition:border-color .2s;min-height:38px}
  .note-input:focus{outline:none;border-color:#93c5fd;background:white}
  .note-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:10px}
  .note-head .note-label{margin:0}
  .history-note-btn{border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;border-radius:7px;padding:4px 8px;font-size:.7rem;font-weight:700;cursor:pointer}
  .history-note-btn:active{background:#dbeafe}
  .tracker-note-wrap{margin:0 0 14px;padding-bottom:12px;border-bottom:1px solid #e5e7eb}
  .tracker-note-wrap label{display:block;font-size:.75rem;font-weight:700;color:#475569;margin-bottom:5px}
  .tracker-note{width:100%;min-height:54px;border:1px solid #cbd5e1;border-radius:9px;padding:9px 10px;font:inherit;resize:vertical}
  .tracker-note:focus{outline:none;border-color:#60a5fa;box-shadow:0 0 0 3px #dbeafe}
  .tracker-timer-wrap{margin-top:14px;padding-top:12px;border-top:1px solid #e5e7eb}
  .tracker-timer-wrap label{display:block;font-size:.75rem;font-weight:700;color:#475569;margin-bottom:5px}
  .tracker-timer-btn{width:100%;border:0;background:#fef3c7;color:#92400e;border:1px solid #fde68a;border-radius:10px;padding:12px;font-weight:800;cursor:pointer;font-size:.95rem}
  .tracker-timer-btn:active{filter:brightness(.95)}
  .workout-note-btn{background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;border-radius:8px;padding:7px 9px;font-size:.76rem;font-weight:700;cursor:pointer;white-space:nowrap;flex:0 0 auto}
  .workout-note-btn.has-note{background:#f0fdf4;border-color:#86efac;color:#166534}
  .session-general-note{margin:8px 0 4px;padding:9px 10px;border-radius:8px;background:#fffbeb;border:1px solid #fde68a;color:#78350f;font-size:.8rem;line-height:1.45}
  .session-card.just-saved{animation:newSessionPulse 2.4s ease;border:2px solid #22c55e}
  @keyframes newSessionPulse{0%,35%{box-shadow:0 0 0 6px rgba(34,197,94,.22);transform:translateY(-2px)}100%{box-shadow:0 1px 4px rgba(0,0,0,.07);transform:none}}

  /* GYMSHEET_FIX_V3 */
  .note-input:placeholder-shown{border:2px solid #ef4444;background:#fff1f2}
  .note-input:not(:placeholder-shown){border-color:#86efac;background:#f0fdf4}
  .footer-bar{position:fixed;bottom:0;left:0;right:0;background:white;border-top:1px solid var(--border);padding:10px 16px;display:flex;justify-content:space-between;align-items:center;z-index:99;gap:8px}
  .footer-bar.data-menu-open{z-index:4900}
  .footer-bar.data-menu-open .data-menu{z-index:4901}
  .footer-bar small{font-size:.7rem;color:var(--muted);flex:1}
  .save-btn{background:#16a34a;color:white;border:none;border-radius:8px;padding:8px 14px;font-size:.82rem;font-weight:700;cursor:pointer}.save-btn:active{background:#15803d}
  .reset-btn{background:transparent;border:1px solid #fca5a5;color:#dc2626;padding:6px 12px;border-radius:8px;font-size:.78rem;cursor:pointer;font-weight:500}.reset-btn:active{background:#fee2e2}
  .saved-dot{width:7px;height:7px;border-radius:50%;background:#d1d5db;transition:background .4s;display:inline-block;margin-left:6px}.saved-dot.saved{background:#22c55e}
  #panel-storico{padding:12px 12px 80px}
  .storico-empty{text-align:center;color:var(--muted);padding:60px 20px;font-size:.9rem}
  .session-card{background:var(--card);border-radius:12px;margin-bottom:10px;box-shadow:0 1px 4px rgba(0,0,0,.07);overflow:hidden}
  .session-header{display:flex;align-items:center;justify-content:space-between;padding:12px 14px;cursor:pointer;user-select:none;gap:8px}.session-header:active{background:#f9fafb}
  .session-meta{flex:1}.session-date{font-size:.9rem;font-weight:700}.session-sub{font-size:.75rem;color:var(--muted);margin-top:2px}
  .prog-badge{border-radius:6px;padding:3px 10px;font-size:.78rem;font-weight:700;color:white}${dynBadgeCss}
  .chevron{font-size:.8rem;color:var(--muted);transition:transform .2s}.chevron.open{transform:rotate(180deg)}
  .session-body{display:none;border-top:1px solid var(--border);padding:10px 14px 14px}.session-body.open{display:block}
  .session-ex{padding:7px 0;border-bottom:1px solid #f3f4f6;cursor:pointer}.session-ex:last-child{border-bottom:none}
  .session-ex-name{font-size:.82rem;font-weight:600}.session-ex-section{font-size:.68rem;color:#64748b;margin-top:2px;font-weight:600;text-transform:uppercase;letter-spacing:.35px}.session-ex-note{font-size:.8rem;color:var(--muted);margin-top:3px}
  .prog-modal-section{display:inline-block;font-size:.68rem;color:#475569;background:#f1f5f9;border-radius:5px;padding:2px 6px;margin-top:4px;font-weight:600}
  .del-session-btn{background:transparent;border:none;font-size:1rem;cursor:pointer;padding:2px 4px;color:#9ca3af}
  .modal-overlay{display:none;position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:4800;align-items:flex-end}.modal-overlay.open{display:flex}
  .modal-sheet{background:white;border-radius:18px 18px 0 0;width:100%;max-height:80vh;overflow-y:auto;padding:20px 16px 40px}
  .modal-sheet.history-sheet{min-height:280px;padding-bottom:48px}
  .modal-title{font-size:1rem;font-weight:700;margin-bottom:4px}.modal-close{float:right;background:#f3f4f6;border:none;border-radius:50%;width:28px;height:28px;font-size:1rem;cursor:pointer;line-height:28px;text-align:center}
  .prog-row{display:flex;align-items:flex-start;gap:10px;padding:10px 0;border-bottom:1px solid #f3f4f6}.prog-row:last-child{border-bottom:none}
  .prog-row-date{font-size:.75rem;color:var(--muted);white-space:nowrap;padding-top:2px;min-width:80px}.prog-row-note{font-size:.85rem;font-weight:500}
  /* ── Timer widget ── */
  .badge.rest{cursor:pointer;}.badge.rest:active{filter:brightness(.92)}
  .timer-widget{display:none;position:fixed;z-index:4700;background:white;border-radius:20px;box-shadow:0 8px 32px rgba(0,0,0,.22);padding:16px 20px 14px;min-width:220px;text-align:center;border:2px solid var(--border);cursor:grab;touch-action:none}
  .timer-widget.active{display:block}
  .timer-widget.dragging{cursor:grabbing;z-index:10000;transition:none}
  .timer-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;cursor:grab}
  .timer-header:active{cursor:grabbing}
  .timer-title{font-size:.85rem;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.5px}
  .timer-close{background:none;border:none;font-size:1rem;cursor:pointer;color:var(--muted);line-height:1;padding:4px}
  .timer-display{font-size:2.6rem;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:.02em;color:var(--primary);line-height:1;margin:4px 0 10px}
  .timer-display.running{color:#16a34a}.timer-display.done{color:#dc2626}
  .timer-progress{width:100%;height:4px;background:#f3f4f6;border-radius:4px;margin-bottom:12px;overflow:hidden}
  .timer-bar{height:100%;background:#16a34a;border-radius:4px;transition:width .9s linear}
  .timer-bar.done{background:#dc2626}
  .timer-btns{display:flex;gap:8px;justify-content:center}
  .timer-btn{border:none;border-radius:10px;padding:8px 16px;font-size:.85rem;font-weight:700;cursor:pointer}
  .timer-btn.play{background:#16a34a;color:white}.timer-btn.play:active{background:#15803d}
  .timer-btn.reset{background:#f3f4f6;color:var(--text)}.timer-btn.reset:active{background:#e5e7eb}
  /* ── Video modal ── */
  .video-overlay{display:none;position:fixed;inset:0;background:rgba(0,0,0,.8);z-index:5000;align-items:center;justify-content:center}.video-overlay.open{display:flex}
  .video-sheet{background:white;border-radius:16px;width:90%;max-width:800px;max-height:90vh;overflow:hidden;box-shadow:0 24px 80px rgba(0,0,0,.3)}
  .video-header{display:flex;justify-content:space-between;align-items:center;padding:16px 20px;border-bottom:1px solid #e5e7eb}
  .video-title{font-size:1.1rem;font-weight:700;color:var(--text);margin:0}
  .video-close{background:#f3f4f6;border:none;border-radius:50%;width:40px;height:40px;font-size:1.2rem;cursor:pointer;line-height:40px;text-align:center;flex-shrink:0}
  .video-close:active{background:#e5e7eb}
  .video-container{position:relative;width:100%;aspect-ratio:16/9;background:#000}
  .video-container iframe{position:absolute;top:0;left:0;width:100%;height:100%;border:0;border-radius:0}
  @media(max-width:540px){.video-sheet{width:100%;max-width:100%;border-radius:0;height:100vh;max-height:100vh}.video-container{aspect-ratio:16/9}}
  /* ── Data menu ── */
  .data-menu-wrap{position:relative}
  .data-menu-btn{background:transparent;border:1px solid var(--border);color:var(--muted);padding:6px 10px;border-radius:8px;font-size:.84rem;cursor:pointer}
  .data-menu-btn:active{background:#f3f4f6}
  .data-menu{display:none;position:absolute;bottom:calc(100% + 6px);right:0;background:white;border:1px solid var(--border);border-radius:12px;box-shadow:0 4px 16px rgba(0,0,0,.12);flex-direction:column;min-width:170px;overflow:hidden;z-index:4901}
  .data-menu button{background:transparent;border:none;padding:11px 16px;font-size:.84rem;cursor:pointer;text-align:left;font-weight:500;border-bottom:1px solid #f3f4f6}
  .data-menu button:last-child{border-bottom:none}
  .data-menu button:hover{background:#f9fafb}
  /* ── Preview paywall ── */
  .card-locked{filter:blur(5px);user-select:none;pointer-events:none;opacity:.7}
  .preview-gate{position:relative}
  .preview-fade{position:absolute;top:0;left:0;right:0;height:60px;background:linear-gradient(transparent,var(--bg));z-index:5;pointer-events:none}
  .gate-card{background:white;border-radius:16px;margin:16px 12px;padding:24px 20px;text-align:center;box-shadow:0 4px 20px rgba(0,0,0,.12);position:relative;z-index:10}
  .gate-card h3{font-size:1.1rem;font-weight:700;margin-bottom:8px}
  .gate-card p{font-size:.85rem;color:var(--muted);margin-bottom:18px;line-height:1.5}
  .gate-btn{background:#2563eb;color:white;border:none;border-radius:12px;padding:14px 28px;font-size:1rem;font-weight:700;cursor:pointer;width:100%;max-width:320px}
  .gate-btn:active{background:#1d4ed8}
  .preview-banner{position:fixed;bottom:0;left:0;right:0;z-index:200;background:#1e3a5f;color:white;padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;box-shadow:0 -2px 12px rgba(0,0,0,.2)}
  .preview-banner-text{font-size:.82rem;line-height:1.4;flex:1}
  .preview-banner-text strong{display:block;font-size:.9rem}
  .preview-banner-btn{background:#f59e0b;color:#1a1a1a;border:none;border-radius:10px;padding:10px 18px;font-size:.85rem;font-weight:700;cursor:pointer;white-space:nowrap}
  .preview-banner-btn:active{background:#d97706}

  .series-track-btn{cursor:pointer;display:inline-flex;align-items:center;gap:5px}.series-progress{background:#1d4ed8;color:#fff;border-radius:999px;padding:1px 6px;font-size:.65rem}
  .quick-timer-btn{position:fixed;right:14px;bottom:76px;z-index:260;width:52px;height:52px;border:0;border-radius:50%;background:#f59e0b;color:#1f2937;font-size:1.35rem;box-shadow:0 8px 24px rgba(15,23,42,.25);cursor:pointer}
  .workout-overlay{display:none;position:fixed;inset:0;background:rgba(15,23,42,.65);z-index:4500;align-items:flex-end;justify-content:center;padding:0}.workout-overlay.open{display:flex}.workout-sheet{background:#fff;width:min(520px,100%);max-height:88vh;overflow:auto;border-radius:20px 20px 0 0;padding:20px 16px 26px;box-shadow:0 -14px 40px rgba(0,0,0,.25)}.workout-sheet-head{display:flex;justify-content:space-between;align-items:center;gap:10px;margin-bottom:12px}.workout-sheet-head h2{font-size:1.05rem;color:var(--primary);margin:0}.workout-close{border:0;background:#f1f5f9;border-radius:50%;width:32px;height:32px;cursor:pointer}.quick-times{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.quick-time{border:1px solid #bfdbfe;background:#eff6ff;color:#1d4ed8;border-radius:10px;padding:13px 8px;font-weight:800;cursor:pointer}.custom-time{display:flex;gap:8px;margin-top:12px}.custom-time input,.custom-time select{min-width:0;border:1px solid #cbd5e1;border-radius:9px;padding:10px;font:inherit}.custom-time input{flex:1}.custom-time button,.tracker-rest-btn{border:0;background:#16a34a;color:#fff;border-radius:9px;padding:10px 13px;font-weight:800;cursor:pointer}.series-list{display:grid;gap:8px}.series-check{display:flex;width:100%;align-items:center;justify-content:space-between;border:1px solid #cbd5e1;background:#fff;border-radius:11px;padding:13px 14px;font-weight:750;cursor:pointer}.series-check.done{background:#f0fdf4;border-color:#86efac;color:#166534}.tracker-summary{font-size:.82rem;color:#64748b;margin-bottom:12px}.tracker-rest-wrap{display:none;margin-top:12px;padding-top:12px;border-top:1px solid #e5e7eb}.tracker-rest-wrap.show{display:block}.tracker-rest-btn{width:100%;font-size:.95rem}

  /* ── Dialog GymSheet nelle app generate ── */
  .ui-dialog-overlay{position:fixed;inset:0;background:rgba(15,23,42,.62);backdrop-filter:blur(4px);z-index:5000;display:none;align-items:center;justify-content:center;padding:16px;opacity:0;transition:opacity .16s ease}
  .ui-dialog-overlay.open{display:flex;opacity:1}
  .ui-dialog{width:min(500px,100%);max-height:min(86vh,760px);overflow:auto;background:#fff;border-radius:18px;box-shadow:0 24px 80px rgba(0,0,0,.3);padding:22px;color:var(--text);transform:translateY(10px) scale(.98);animation:uiDialogIn .18s ease forwards}
  .ui-dialog h2{font-size:1.08rem;color:var(--primary);margin:0 36px 8px 0}
  .ui-dialog-message{font-size:.88rem;line-height:1.55;color:#475569;white-space:pre-line}
  .ui-dialog-input{width:100%;margin-top:14px;padding:11px 12px;border:1.5px solid #d1d5db;border-radius:9px;font:inherit}
  .ui-dialog-input:focus{outline:none;border-color:#2563eb;box-shadow:0 0 0 3px #dbeafe}
  .ui-dialog-actions{display:flex;justify-content:flex-end;gap:9px;margin-top:20px;flex-wrap:wrap}
  .ui-dialog-btn{border:0;border-radius:9px;padding:10px 15px;font-weight:750;cursor:pointer;font-size:.85rem}
  .ui-dialog-btn.secondary{background:#f1f5f9;color:#334155}
  .ui-dialog-btn.primary{background:#2563eb;color:#fff}
  .ui-dialog-btn.danger{background:#dc2626;color:#fff}
  .ui-dialog-btn.success{background:#16a34a;color:#fff}
  .ui-dialog-close{float:right;border:0;background:#f1f5f9;border-radius:50%;width:30px;height:30px;cursor:pointer;color:#475569}
  @keyframes uiDialogIn{to{transform:translateY(0) scale(1)}}
  @media(max-width:540px){.ui-dialog-overlay{align-items:flex-end;padding:0}.ui-dialog{width:100%;border-radius:18px 18px 0 0;padding:20px 16px 28px;max-height:90vh}.ui-dialog-actions{display:grid;grid-template-columns:1fr}.ui-dialog-btn{width:100%}}
</style>
</head>
<body>
<header>
  <div class="app-header-row"><button id="back-to-gym-app" class="back-to-app" type="button" hidden onclick="location.href='../mie_schede.html'">‹ Le Mie Schede</button><span></span></div>
  <h1>🏋️ ${title}</h1>
  <p>${subtitle}</p>
  <div class="tabs">
    ${tabButtonsHtml}
  </div>
</header>

${panelsHtml}

${isPreview ? '' : `<div class="panel" id="panel-storico">
  <div id="storico-content">
    <div class="storico-empty"><div style="font-size:2.5rem;margin-bottom:12px">📋</div><strong>Nessun allenamento salvato</strong><br><span style="font-size:.8rem">Premi "Salva allenamento" al termine</span></div>
  </div>
</div>`}

<div class="modal-overlay" id="prog-modal" onclick="if(event.target===this)this.classList.remove('open')">
  <div class="modal-sheet history-sheet">
    <button class="modal-close" onclick="this.closest('.modal-overlay').classList.remove('open')" aria-label="Chiudi">✕</button>
    <div class="modal-title" id="prog-modal-title"></div>
    <div id="prog-modal-sub" style="font-size:.8rem;color:var(--muted);margin-bottom:8px"></div>
    <div id="prog-modal-body"></div>
  </div>
</div>

<!-- Timer widget (draggable) -->
<div class="timer-widget" id="timer-widget">
  <div class="timer-header">
    <span class="timer-title">⏱ Recupero</span>
    <span style="font-size:.65rem;color:var(--muted)">⠿ trascina</span>
    <button class="timer-close" onclick="closeTimer()" aria-label="Chiudi timer">✕</button>
  </div>
  <div class="timer-display" id="timer-display">0:00</div>
  <div class="timer-progress"><div class="timer-bar" id="timer-bar"></div></div>
  <div class="timer-btns">
    <button class="timer-btn play" id="timer-play-btn" onclick="toggleTimer()">▶ Start</button>
    <button class="timer-btn reset" onclick="resetTimer()">↺ Reset</button>
  </div>
</div>

<!-- Series tracker -->
<div class="workout-overlay" id="series-tracker" onclick="if(event.target===this)closeWorkoutOverlay('series-tracker')">
  <div class="workout-sheet">
    <div class="workout-sheet-head"><h2 id="series-tracker-title"></h2><button class="workout-close" onclick="closeWorkoutOverlay('series-tracker')" aria-label="Chiudi">✕</button></div>
    <p class="tracker-summary" id="series-tracker-summary"></p>
    <div class="tracker-note-wrap"><label>📝 Note / Peso usato</label><textarea class="tracker-note" id="series-tracker-note" placeholder="es. peso, note…" oninput="saveNoteFromTracker(this.value)"></textarea></div>
    <div class="series-list" id="series-tracker-list"></div>
    <div id="series-tracker-actions"></div>
    <div class="tracker-rest-wrap" id="tracker-rest-wrap"><button class="tracker-rest-btn" id="tracker-rest-btn" onclick="startTrackerRest()">▶ Avvia recupero</button></div>
  </div>
</div>

<!-- Quick timer picker -->
<div class="workout-overlay" id="timer-picker" onclick="if(event.target===this)closeWorkoutOverlay('timer-picker')">
  <div class="workout-sheet">
    <div class="workout-sheet-head"><h2>⏱ Timer rapido</h2><button class="workout-close" onclick="closeWorkoutOverlay('timer-picker')" aria-label="Chiudi">✕</button></div>
    <div class="quick-times">
      <button class="quick-time" onclick="startQuickTimer(30)">30s</button>
      <button class="quick-time" onclick="startQuickTimer(60)">1 min</button>
      <button class="quick-time" onclick="startQuickTimer(90)">90s</button>
      <button class="quick-time" onclick="startQuickTimer(120)">2 min</button>
      <button class="quick-time" onclick="startQuickTimer(180)">3 min</button>
      <button class="quick-time" onclick="startQuickTimer(300)">5 min</button>
    </div>
    <div class="custom-time">
      <input id="custom-timer-value" type="number" min="1" placeholder="Valore">
      <select id="custom-timer-unit"><option value="1">secondi</option><option value="60" selected>minuti</option></select>
      <button onclick="startCustomTimer()">Avvia</button>
    </div>
  </div>
</div>
<button class="quick-timer-btn" onclick="openTimerPicker()" aria-label="Timer rapido">⏱</button>

${isPreview ? '' : `<div class="footer-bar" id="footer-bar">
  <small>Segna i pesi usati nelle note, poi salva l'allenamento.</small>
  <span class="saved-dot" id="saved-dot"></span>
  <button class="reset-btn" onclick="resetNotes()">Azzera note</button>
  <button class="save-btn" onclick="saveWorkout()">💾 Salva allenamento</button>
</div>`}

<!-- Video Modal -->
<div class="video-overlay" id="video-overlay" onclick="if(event.target===this)closeVideoModal()">
  <div class="video-sheet">
    <div class="video-header">
      <h3 class="video-title" id="video-title">Video Esercizio</h3>
      <button class="video-close" onclick="closeVideoModal()" aria-label="Chiudi video">✕</button>
    </div>
    <div class="video-container">
      <iframe id="video-iframe" src="" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
    </div>
  </div>
</div>

<script>
  // ==== Runtime for generated app ====
  const NOTES_KEY   = '${NK}';
  const HISTORY_KEY = '${HK}';
  const SETS_KEY    = '${TK}';

  let notes = {};
  let currentTab = '${firstKey}';
  let setProgress = {};
  let trackerCurrent = null;

  // Timer state
  let _tmTotal = 0, _tmLeft = 0, _tmInterval = null, _tmRunning = false;

  // Drag state for timer widget
  let _drag = { active: false, startX: 0, startY: 0, startLeft: 0, startTop: 0 };

  // Exercise name map (id → display name)
  const EX_NAMES = ${exNamesJson};
  const EX_SECTIONS = ${exSectionsJson};

  // ── Notes (scratch pad) ──
  function loadNotes() {
    try { notes = JSON.parse(localStorage.getItem(NOTES_KEY) || '{}'); }
    catch(e) { notes = {}; }
    document.querySelectorAll('.note-input').forEach(el => {
      const id = el.closest('.card')?.id;
      if (id && notes[id]) el.value = notes[id];
    });
  }

  let saveTimer = null;
  function saveNote(id, value, el) {
    if (value.trim() === '') delete notes[id]; else notes[id] = value;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
      const dot = document.getElementById('saved-dot');
      if (dot) { dot.classList.add('saved'); setTimeout(() => dot.classList.remove('saved'), 1500); }
    }, 500);
  }

  async function resetNotes() {
    if (!await uiConfirm('Azzera le note del workout corrente?','Azzera note','danger')) return;
    notes = {};
    localStorage.removeItem(NOTES_KEY);
    setProgress = {}; localStorage.removeItem(SETS_KEY); refreshSeriesProgress();
    document.querySelectorAll('.note-input').forEach(el => el.value = '');
  }

  // ── Timer widget ──
  function startTimer(secs) {
    clearInterval(_tmInterval);
    _tmRunning = false;
    _tmTotal = secs;
    _tmLeft = secs;
    _updateTimerUI();
    document.getElementById('timer-widget').classList.add('active');
    // Restore saved position (or default centered-bottom)
    const w = document.getElementById('timer-widget');
    const saved = localStorage.getItem('palestra_timer_pos');
    if (saved) {
      const pos = JSON.parse(saved);
      w.style.left = pos.left + 'px';
      w.style.top = pos.top + 'px';
      w.style.bottom = 'auto';
      w.style.transform = 'none';
    } else {
      w.style.left = '50%';
      w.style.top = 'calc(100vh - 60px - 200px)'; // approximate height, center-bottom
      w.style.bottom = 'auto';
      w.style.transform = 'translateX(-50%)';
    }
  }

  function _updateTimerUI() {
    const m = Math.floor(_tmLeft / 60), sec = _tmLeft % 60;
    const disp = document.getElementById('timer-display');
    const bar = document.getElementById('timer-bar');
    const btn = document.getElementById('timer-play-btn');
    disp.textContent = m + ':' + (sec < 10 ? '0' : '') + sec;
    disp.className = 'timer-display' + (_tmLeft <= 0 ? ' done' : '');
    bar.style.width = (_tmTotal ? (_tmLeft / _tmTotal) * 100 : 0) + '%';
    bar.className = 'timer-bar' + (_tmLeft <= 0 ? ' done' : '');
    if (!_tmRunning && _tmLeft > 0) btn.textContent = '▶ ' + (_tmLeft < _tmTotal ? 'Riprendi' : 'Start');
  }

  function toggleTimer() {
    if (_tmLeft <= 0) { _tmLeft = _tmTotal; _tmRunning = false; }
    _tmRunning = !_tmRunning;
    if (_tmRunning) {
      _tmInterval = setInterval(() => {
        _tmLeft--;
        _updateTimerUI();
        if (_tmLeft <= 0) {
          clearInterval(_tmInterval);
          _tmRunning = false;
          try { navigator.vibrate?.([300, 100, 300]); } catch (e) {}
        }
      }, 1000);
    } else {
      clearInterval(_tmInterval);
    }
    document.getElementById('timer-play-btn').textContent = _tmRunning ? '⏸ Pausa' : '▶ Riprendi';
  }

  function resetTimer() {
    // If timer was opened from series tracker, complete a series first
    if (window.trackerCurrent) {
      const state = progressFor(window.trackerCurrent.id, window.trackerCurrent.sets);
      const nextIncomplete = state.findIndex(d => !d);
      if (nextIncomplete !== -1) {
        state[nextIncomplete] = true;
        saveSetProgress();
        openSeriesTracker(window.trackerCurrent.id, window.trackerCurrent.sets, window.trackerCurrent.reps, window.trackerCurrent.restSeconds, window.trackerCurrent.exDomId);
      }
    }
    clearInterval(_tmInterval);
    _tmRunning = false;
    _tmLeft = _tmTotal;
    _updateTimerUI();
    toggleTimer();
  }

  function closeTimer() {
    clearInterval(_tmInterval);
    _tmRunning = false;
    document.getElementById('timer-widget').classList.remove('active');
  }

  function runTimer(seconds) {
    startTimer(seconds);
    toggleTimer();
  }

  // ── Timer widget drag ──
  function initTimerDrag() {
    const widget = document.getElementById('timer-widget');
    const handle = widget?.querySelector('.timer-header');
    if (!widget || !handle) return;

    const onMove = (e) => {
      if (!_drag.active) return;
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      const left = _drag.startLeft + (clientX - _drag.startX);
      const top = _drag.startTop + (clientY - _drag.startY);
      // Constrain to viewport
      const maxX = window.innerWidth - widget.offsetWidth;
      const maxY = window.innerHeight - widget.offsetHeight;
      widget.style.left = Math.max(0, Math.min(left, maxX)) + 'px';
      widget.style.top = Math.max(0, Math.min(top, maxY)) + 'px';
      widget.style.bottom = 'auto';
      widget.style.transform = 'none';
    };

    const onUp = () => {
      if (!_drag.active) return;
      _drag.active = false;
      widget.classList.remove('dragging');
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove, { passive: false });
      document.removeEventListener('touchend', onUp);
      // Save position
      const rect = widget.getBoundingClientRect();
      localStorage.setItem('palestra_timer_pos', JSON.stringify({ left: rect.left, top: rect.top }));
    };

    handle.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      _drag.active = true;
      _drag.startX = e.clientX;
      _drag.startY = e.clientY;
      const rect = widget.getBoundingClientRect();
      _drag.startLeft = rect.left;
      _drag.startTop = rect.top;
      widget.classList.add('dragging');
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
      e.preventDefault();
    });

    handle.addEventListener('touchstart', (e) => {
      _drag.active = true;
      _drag.startX = e.touches[0].clientX;
      _drag.startY = e.touches[0].clientY;
      const rect = widget.getBoundingClientRect();
      _drag.startLeft = rect.left;
      _drag.startTop = rect.top;
      widget.classList.add('dragging');
      document.addEventListener('touchmove', onMove, { passive: false });
      document.addEventListener('touchend', onUp);
    }, { passive: false });
  }

  // ── Quick timer picker ──
  function closeWorkoutOverlay(id) {
    document.getElementById(id)?.classList.remove('open');
    if (id === 'series-tracker') {
      window.trackerCurrent = null;
    }
  }

  function openTimerPicker() {
    document.getElementById('timer-picker').classList.add('open');
    setTimeout(() => document.querySelector('#timer-picker .quick-time')?.focus(), 20);
  }

  function startQuickTimer(seconds) {
    closeWorkoutOverlay('timer-picker');
    runTimer(seconds);
  }

  function startCustomTimer() {
    const value = Number(document.getElementById('custom-timer-value').value);
    const unit = Number(document.getElementById('custom-timer-unit').value);
    if (!value || value <= 0) return;
    startQuickTimer(Math.round(value * unit));
  }

  // ── Series tracker ──
  function saveSetProgress() {
    localStorage.setItem(SETS_KEY, JSON.stringify(setProgress));
    refreshSeriesProgress();
  }

  function progressFor(id, total) {
    const current = Array.isArray(setProgress[id]) ? setProgress[id] : [];
    while (current.length < total) current.push(false);
    if (current.length > total) current.length = total;
    setProgress[id] = current;
    return current;
  }

  function refreshSeriesProgress() {
    document.querySelectorAll('[data-progress-id]').forEach(el => {
      const id = el.dataset.progressId;
      const total = Number(el.closest('[data-total]')?.dataset.total || 0);
      const done = progressFor(id, total).filter(Boolean).length;
      el.textContent = done + '/' + total;
    });
  }

  function openSeriesTracker(id, sets, reps, restSeconds, exDomId) {
    trackerCurrent = { id, sets, reps, restSeconds, exDomId: exDomId || id };
    window.trackerCurrent = trackerCurrent;
    const state = progressFor(id, sets);
    const card = document.getElementById(trackerCurrent.exDomId) || document.getElementById(id);
    const name = card?.querySelector('.exercise-name')?.textContent || 'Esercizio';

    document.getElementById('series-tracker-title').textContent = name;
    document.getElementById('series-tracker-summary').textContent = sets + ' serie × ' + reps + ' ripetizioni · ' + state.filter(Boolean).length + ' completate';

    // Sync note field in popup with card textarea
    const noteEl = document.getElementById('series-tracker-note');
    if (noteEl) noteEl.value = card?.querySelector('.note-input')?.value || '';

    // Build actions dynamically (identical style to card) - string concat to avoid nested backticks in generated code
    const actionsContainer = document.getElementById('series-tracker-actions');
    if (actionsContainer && !card?.classList.contains('card-locked')) {
      const ytId = card?.dataset?.ytId || '';
      const exId = trackerCurrent.exDomId;
      var html = '<div style="display:flex;gap:8px;margin-top:12px;padding-top:12px;border-top:1px solid #e5e7eb">';
      // In generated JS code: strings use single quotes, so onclick attr needs escaped single quotes \'
      // In generator template literal: \\' produces \' in generated code
      html += '<button type="button" class="detail-action-btn history" onclick=\\'showProg("' + exId + '")\\' style="flex:1;background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe;border-radius:8px;padding:8px 12px;font-size:.8rem;font-weight:600;cursor:pointer">📊 Storico</button>';
      if (ytId) {
        html += '<button type="button" class="detail-action-btn video" onclick=\\'openVideoModal("' + ytId + '")\\' style="flex:1;background:#fff0f0;color:#dc2626;border:1px solid #fecaca;border-radius:8px;padding:8px 12px;font-size:.8rem;font-weight:600;cursor:pointer">▶️ Video</button>';
      }
      html += '</div>';
      actionsContainer.innerHTML = html;
      actionsContainer.style.display = 'block';
    } else if (actionsContainer) {
      actionsContainer.innerHTML = '';
      actionsContainer.style.display = 'none';
    }

    document.getElementById('series-tracker-list').innerHTML = state.map((done, i) =>
      '<button class="series-check ' + (done ? 'done' : '') + '" aria-pressed="' + done + '" onclick="toggleTrackedSet(' + i + ')"><span>Serie ' + (i+1) + '</span><span>' + (done ? '✓ Completata' : 'Da fare') + '</span></button>'
    ).join('');

    document.getElementById('tracker-rest-wrap').classList.toggle('show', restSeconds > 0);
    document.getElementById('tracker-rest-btn').textContent = restSeconds > 0 ? '▶ Avvia recupero ' + restSeconds + 's' : '▶ Avvia recupero';
    document.getElementById('series-tracker').classList.add('open');
  }

  function saveNoteFromTracker(value) {
    if (!trackerCurrent) return;
    const exId = trackerCurrent.exDomId;
    const card = document.getElementById(exId);
    const input = card?.querySelector('.note-input');
    if (input) input.value = value;
    saveNote(exId, value, input);
  }

  function toggleTrackedSet(index) {
    if (!trackerCurrent) return;
    const state = progressFor(trackerCurrent.id, trackerCurrent.sets);
    state[index] = !state[index];
    saveSetProgress();
    openSeriesTracker(trackerCurrent.id, trackerCurrent.sets, trackerCurrent.reps, trackerCurrent.restSeconds, trackerCurrent.exDomId);
    if (state[index] && trackerCurrent.restSeconds) document.getElementById('tracker-rest-btn').focus();
  }

  function startTrackerRest() {
    if (!trackerCurrent) return;
    // Auto-complete the first incomplete set
    const state = progressFor(trackerCurrent.id, trackerCurrent.sets);
    const nextIncomplete = state.findIndex(d => !d);
    if (nextIncomplete !== -1) {
      state[nextIncomplete] = true;
      saveSetProgress();
      // Refresh the tracker UI to show updated progress
      openSeriesTracker(trackerCurrent.id, trackerCurrent.sets, trackerCurrent.reps, trackerCurrent.restSeconds, trackerCurrent.exDomId);
    }
    const seconds = trackerCurrent.restSeconds || 60;
    runTimer(seconds);
  }

  // ── Video modal ──
  function openVideoModal(videoId) {
    const iframe = document.getElementById('video-iframe');
    const overlay = document.getElementById('video-overlay');
    if (iframe && overlay) {
      iframe.src = 'https://www.youtube.com/embed/' + videoId + '?autoplay=1&rel=0';
      overlay.classList.add('open');
      document.body.style.overflow = 'hidden';
    }
  }

  function closeVideoModal() {
    const iframe = document.getElementById('video-iframe');
    const overlay = document.getElementById('video-overlay');
    if (iframe && overlay) {
      overlay.classList.remove('open');
      iframe.src = ''; // stop playback
      document.body.style.overflow = '';
    }
  }

  // ── History / Progression ──
  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]'); }
    catch(e) { return []; }
  }

  function showProg(exId) {
    const history = loadHistory();
    const entries = history
      .filter(s => s.notes[exId] && s.notes[exId].trim() !== '')
      .map(s => ({ date: s.date + ' ' + s.time, prog: s.program, note: s.notes[exId] }));

    document.getElementById('prog-modal-title').textContent = EX_NAMES[exId] || exId;
    document.getElementById('prog-modal-sub').textContent = entries.length + ' allenament' + (entries.length === 1 ? 'o' : 'i') + ' registrat' + (entries.length === 1 ? 'o' : 'i');

    if (entries.length === 0) {
      document.getElementById('prog-modal-body').innerHTML = '<p style="color:var(--muted);font-size:0.85rem">Nessun dato storico per questo esercizio.</p>';
    } else {
      document.getElementById('prog-modal-body').innerHTML = entries.map(e =>
        '<div class="prog-row"><div class="prog-row-date">' + e.date + '<br><span class="prog-badge ' + e.prog.toLowerCase() + '" style="font-size:0.65rem;padding:1px 6px">Prog. ' + e.prog + '</span></div><div class="prog-row-note">' + escHtml(e.note) + '</div></div>'
      ).join('');
    }

    document.getElementById('prog-modal').classList.add('open');
  }

  function closeProgModal(e) {
    if (e.target === document.getElementById('prog-modal'))
      document.getElementById('prog-modal').classList.remove('open');
  }

  // ── Save workout to history ──
  function saveWorkout() {
    const hasNotes = Object.values(notes).some(v => v.trim() !== '');
    if (!hasNotes) { uiAlert('Nessuna nota da salvare. Aggiungi prima i pesi usati!'); return; }

    const prog = currentTab.toUpperCase();
    const now = new Date();
    const dateStr = now.toLocaleDateString('it-IT', { weekday:'short', day:'2-digit', month:'short', year:'numeric' });
    const timeStr = now.toLocaleTimeString('it-IT', { hour:'2-digit', minute:'2-digit' });

    const session = {
      id:      now.getTime(),
      date:    dateStr,
      time:    timeStr,
      program: prog,
      notes:   { ...notes }
    };

    let history = loadHistory();
    history.unshift(session);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));

    // Clear scratch notes
    notes = {};
    localStorage.removeItem(NOTES_KEY);
    setProgress = {}; localStorage.removeItem(SETS_KEY); refreshSeriesProgress();
    document.querySelectorAll('.note-input').forEach(el => el.value = '');

    uiAlert('✅ Allenamento Programma ' + prog + ' salvato!\\n' + dateStr + ' alle ' + timeStr);
    renderHistoryPanel();
  }

  // ── Render storico panel ──
  function renderHistoryPanel() {
    const history = loadHistory();
    const container = document.getElementById('storico-content');

    if (history.length === 0) {
      container.innerHTML = '<div class="storico-empty"><div style="font-size:2.5rem;margin-bottom:12px">📋</div><strong>Nessun allenamento salvato</strong><br><span style="font-size:0.8rem">Completa un allenamento e premi "Salva allenamento"</span></div>';
      return;
    }

    container.innerHTML = history.map((s, idx) => {
      const exercisesWithNotes = Object.entries(s.notes).filter(([,v]) => v.trim() !== '');
      const rows = exercisesWithNotes.map(([id, val]) =>
        '<div class="session-ex" onclick=\\'showProg("' + id + '")\\' style="cursor:pointer"><div style="display:flex;justify-content:space-between;align-items:center"><span class="session-ex-name">' + (EX_NAMES[id] || id) + '</span><span style="font-size:0.7rem;color:#93c5fd">progressione ▸</span></div><div class="session-ex-note">' + escHtml(val) + '</div></div>'
      ).join('');

      return '<div class="session-card"><div class="session-header" onclick=\\'toggleSession("sess-' + s.id + '")\\'><div class="session-meta"><div class="session-date">' + s.date + ' · ' + s.time + '</div><div class="session-sub">' + exercisesWithNotes.length + ' esercizi annotati</div></div><span class="prog-badge ' + s.program.toLowerCase() + '">Prog. ' + s.program + '</span><span class="chevron" id="chev-' + s.id + '">▼</span><button class="del-session-btn" onclick="deleteSession(event, ' + s.id + ')">🗑</button></div><div class="session-body" id="sess-' + s.id + '">' + (rows || '<div style="color:var(--muted);font-size:0.8rem;padding:6px 0">Nessuna nota per questa sessione</div>') + '</div></div>';
    }).join('');
  }

  function toggleSession(bodyId) {
    const body = document.getElementById(bodyId);
    const sessId = bodyId.replace('sess-','');
    const chev = document.getElementById('chev-' + sessId);
    body.classList.toggle('open');
    if (chev) chev.classList.toggle('open');
  }

  async function deleteSession(e, id) {
    e.stopPropagation();
    if (!await uiConfirm('Eliminare questo allenamento dallo storico?','Elimina allenamento','danger')) return;
    let history = loadHistory().filter(s => s.id !== id);
    localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    renderHistoryPanel();
  }

  // ── Tab navigation ──
  function showTab(t) {
    const allTabs = ${allTabsJson};
    allTabs.forEach(x => {
      const panel = document.getElementById('panel-' + x);
      const btn   = document.getElementById('tab-' + x);
      if (panel) panel.classList.remove('active');
      if (btn)   btn.classList.remove('active-' + x);
    });
    document.getElementById('panel-' + t).classList.add('active');
    document.getElementById('tab-' + t).classList.add('active-' + t);
    currentTab = t;
    const footer = document.getElementById('footer-bar');
    if (footer) footer.style.display = (t === 'storico') ? 'none' : 'flex';
    if (t === 'storico') renderHistoryPanel();
  }

  // ── Escape HTML helper ──
  function escHtml(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // ── uiDialog system (shared with editor) ──
  let uiDialogHideTimer = null;
  function uiDialog(options = {}) {
    const overlay = document.getElementById('ui-dialog-overlay');
    if (!overlay) return Promise.resolve(options.cancelText ? false : true);

    const title = document.getElementById('ui-dialog-title');
    const message = document.getElementById('ui-dialog-message');
    const input = document.getElementById('ui-dialog-input');
    const actions = document.getElementById('ui-dialog-actions');
    const close = overlay.querySelector('.ui-dialog-close');

    title.textContent = options.title || 'GymSheet';
    message.innerHTML = options.html || escHtml(options.message || '');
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
        clearTimeout(uiDialogHideTimer);
        uiDialogHideTimer = setTimeout(() => {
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
      overlay.onclick = (e) => { if (e.target === overlay) finish(options.input ? null : false); };

      clearTimeout(uiDialogHideTimer);
      uiDialogHideTimer = null;
      overlay.style.display = 'flex';
      overlay.style.pointerEvents = 'auto';
      overlay.setAttribute('aria-hidden', 'false');
      requestAnimationFrame(() => overlay.classList.add('open'));
      setTimeout(() => { (options.input ? input : actions.querySelector('.primary,.success,.danger,.ui-dialog-btn'))?.focus(); }, 30);
    });
  }

  function uiAlert(message, title = 'GymSheet') { return uiDialog({ title, message, confirmText: 'Chiudi' }); }
  function uiConfirm(message, title = 'Conferma', tone = 'primary') { return uiDialog({ title, message, cancelText: 'Annulla', confirmText: 'Continua', tone }); }
  function uiPrompt(message, title = 'GymSheet', placeholder = '') { return uiDialog({ title, message, input: true, inputPlaceholder: placeholder, cancelText: 'Annulla', confirmText: 'Continua' }); }

  // ── Init ──
  loadNotes();
  try { setProgress = JSON.parse(localStorage.getItem(SETS_KEY) || '{}'); } catch(e) { setProgress = {}; }
  refreshSeriesProgress();
  initTimerDrag();
  showTab(currentTab);

  // Enhance existing series badges to be interactive — only for badges that are
  // NOT already track buttons (the generator emits tracked buttons directly).
  function enhanceExistingSeriesBadges() {
    document.querySelectorAll('.card .badge.series:not(.series-track-btn)').forEach((badge, index) => {
      const text = badge.textContent.trim();
      let m = text.match(/([0-9]+) *serie *[×x] *([0-9]+) *rip/i) || text.match(/([0-9]+) *[×x] *([0-9]+) *serie/i);
      if (!m) return;
      let sets, reps;
      if (/serie *[×x]/i.test(text)) { sets = +m[1]; reps = +m[2]; }
      else { reps = +m[1]; sets = +m[2]; }
      const card = badge.closest('.card');
      const id = card.id || 'exercise-' + index;
      const button = document.createElement('button');
      button.className = 'badge series series-track-btn';
      button.dataset.seriesId = id;
      button.dataset.total = sets;
      // Remove any existing progress spans from original badge HTML
      let inner = badge.innerHTML.split('<span class="series-progress"')[0];
      button.innerHTML = inner + ' <span class="series-progress" data-progress-id="' + id + '">0/' + sets + '</span>';
      button.onclick = () => openSeriesTracker(id, sets, reps, 0);
      badge.replaceWith(button);
    });
    refreshSeriesProgress();
  }
  enhanceExistingSeriesBadges();

  // buyFull is called from preview gate button — delegates to opener (editor)
  function buyFull() {
    if (window.opener && typeof window.opener.requestDownload === 'function') {
      window.opener.requestDownload();
    } else {
      alert("Impossibile aprire il paywall: apri l'anteprima dall'editor.");
    }
  }
</script>

<div class="ui-dialog-overlay" id="ui-dialog-overlay" role="presentation"><div class="ui-dialog" role="dialog" aria-modal="true" aria-labelledby="ui-dialog-title"><button class="ui-dialog-close" type="button" aria-label="Chiudi">✕</button><h2 id="ui-dialog-title"></h2><div class="ui-dialog-message" id="ui-dialog-message"></div><input class="ui-dialog-input" id="ui-dialog-input" style="display:none"><div class="ui-dialog-actions" id="ui-dialog-actions"></div></div></div>
</body>
</html>`;
}