/**
 * UI Rendering module
 * Handles rendering of sections, exercises, programs, and carousels
 * Extracted from editor_scheda.html inline script (rendering functions)
 */

import { getSections, getProgLabels } from '../data/model.js';
import { renderSmartSuggestions } from '../parser/suggestions.js';
import { escHtml, sectionType } from '../utils/helpers.js';
import { SECTION_COLORS, ACCENT_COLORS } from '../utils/constants.js';

/**
 * Render all sections in the editor
 * @returns {void}
 */
export function renderSections() {
  const container = document.getElementById('sections-container');
  if (!container) return;

  container.innerHTML = '';
  const sections = getSections();

  for (const sec of sections) {
    const stype = sectionType(sec.name);
    const color = SECTION_COLORS[stype] || '#6b7280';
    const div = document.createElement('div');
    div.className = 'section-block';
    div.id = `sec-block-${sec.id}`;
    div.innerHTML = `
      <div class="section-head" onclick="toggleSection(${sec.id})">
        <div class="section-dot" id="sec-dot-${sec.id}" style="background:${color}"></div>
        <span class="section-name-display" id="sec-name-disp-${sec.id}">${escHtml(sec.name)}</span>
        <span class="section-count" id="sec-count-${sec.id}">${sec.exercises.length} esercizi</span>
        <span class="section-chevron ${sec.open ? 'open' : ''}" id="sec-chev-${sec.id}">▼</span>
      </div>
      <div class="section-body ${sec.open ? 'open' : ''}" id="sec-body-${sec.id}">
        <div class="section-name-field">
          <input type="text" id="sec-name-${sec.id}" value="${escHtml(sec.name)}"
            placeholder="Nome sezione"
            oninput="updateSectionName(${sec.id}, this.value)"
            onclick="event.stopPropagation()" />
          <button type="button" class="del-section-btn" onclick="event.preventDefault();event.stopPropagation();removeSection(${sec.id})">🗑 Elimina</button>
        </div>
        <div id="ex-list-${sec.id}"></div>
        <button class="add-ex-btn" onclick="addExercise(${sec.id})">+ Aggiungi esercizio</button>
      </div>`;
    container.appendChild(div);
    renderExercisesInSection(sec.id);
  }
}

/**
 * Render exercises within a specific section
 * @param {number} secId - Section ID
 * @returns {void}
 */
export function renderExercisesInSection(secId) {
  const sections = getSections();
  const sec = sections.find(s => s.id === secId);
  if (!sec) return;

  const list = document.getElementById(`ex-list-${secId}`);
  if (!list) return;

  const progLabels = getProgLabels();
  list.innerHTML = '';

  for (const ex of sec.exercises) {
    const div = document.createElement('div');
    div.className = 'ex-row';
    div.id = `ex-row-${ex.id}`;

    const progFieldsHtml = progLabels.map((lbl, i) => `
      <div class="prog-field" style="border-left:3px solid ${ACCENT_COLORS[i % ACCENT_COLORS.length]}">
        <label class="prog-field-label-${i}">Prog. ${escHtml(lbl)}</label>
        <input type="text" id="prog-input-${ex.id}-${i}" value="${escHtml(ex.progs[i] || '')}"
          placeholder="es. 3x10 60%"
          oninput="updateExField(${secId}, ${ex.id}, 'prog-${i}', this.value)" />
        <div class="template-helper"><button type="button" class="template-picker-btn" onclick="openTemplatePicker(${secId},${ex.id},${i})">✨ Template</button></div>
        <div class="smart-suggestions" id="suggest-${ex.id}-${i}">${renderSmartSuggestions(secId, ex.id, i, ex.progs[i] || '')}</div>
      </div>`).join('');

    div.innerHTML = `
      <div class="ex-row-top">
        <div class="required-field-wrap">
          <label for="ex-name-${ex.id}">Nome esercizio <span class="required-mark" aria-hidden="true">*</span></label>
          <input class="required-input" type="text" id="ex-name-${ex.id}" value="${escHtml(ex.name)}"
            placeholder="es. Squat" required aria-required="true"
            oninput="updateExField(${secId}, ${ex.id}, 'name', this.value)" />
        </div>
        <button class="del-ex-btn" onclick="removeExercise(${secId}, ${ex.id})" title="Elimina">✕</button>
      </div>
      <div class="required-group-hint"><span class="required-mark" aria-hidden="true">*</span> Compila la descrizione per almeno un programma</div>
      <div class="prog-row">${progFieldsHtml}</div>
      <div class="link-field">
        <label>🎥 Link video YouTube (opzionale)</label>
        <input type="url" value="${escHtml(ex.link)}"
          placeholder="https://youtube.com/..."
          oninput="updateExField(${secId}, ${ex.id}, 'link', this.value)" />
      </div>`;
    list.appendChild(div);
  }

  setupExerciseCarousel(secId);
  updateSectionHead(secId);
}

/**
 * Render program tags/inputs in the header
 * @returns {void}
 */
export function renderProgTags() {
  const container = document.getElementById('prog-tags');
  if (!container) return;

  const progLabels = getProgLabels();
  container.innerHTML = progLabels.map((lbl, i) => `
    <div class="program-chip" style="background:${ACCENT_COLORS[i % ACCENT_COLORS.length]}">
      <input class="program-name-input" type="text" value="${escHtml(lbl)}"
        aria-label="Nome programma ${i + 1}" title="Modifica nome programma"
        onfocus="this.select()"
        onchange="renameProgram(${i}, this.value)"
        onkeydown="if(event.key==='Enter'){event.preventDefault();this.blur()}" />
      <button type="button" class="program-remove-btn"
        onclick="event.preventDefault();event.stopPropagation();removeProgram(${i})"
        aria-label="Rimuovi programma ${escHtml(lbl)}"
        title="${progLabels.length > 1 ? 'Rimuovi programma' : 'Deve rimanere almeno un programma'}"
        ${progLabels.length > 1 ? '' : 'disabled'}>✕</button>
    </div>`).join('');
}

/**
 * Update section header display (dot color, name, count)
 * @param {number} id - Section ID
 * @returns {void}
 */
export function updateSectionHead(id) {
  const sections = getSections();
  const sec = sections.find(s => s.id === id);
  if (!sec) return;

  const stype = sectionType(sec.name);
  const dot = document.getElementById(`sec-dot-${id}`);
  const nameDisp = document.getElementById(`sec-name-disp-${id}`);
  const count = document.getElementById(`sec-count-${id}`);

  if (dot) dot.style.background = SECTION_COLORS[stype] || '#6b7280';
  if (nameDisp) nameDisp.textContent = sec.name;
  if (count) count.textContent = sec.exercises.length + ' esercizi';
}

/**
 * Set up carousel navigation for exercises in a section
 * @param {number} secId - Section ID
 * @returns {void}
 */
export function setupExerciseCarousel(secId) {
  const list = document.getElementById(`ex-list-${secId}`);
  if (!list) return;

  const body = list.closest('.section-body');
  let nav = body?.querySelector('.exercise-carousel-nav');
  const cards = [...list.querySelectorAll('.ex-row')];

  if (!cards.length) {
    nav?.remove();
    return;
  }

  if (!nav) {
    nav = document.createElement('div');
    nav.className = 'exercise-carousel-nav';
    nav.innerHTML = '<button type="button" data-dir="-1" aria-label="Esercizio precedente">‹</button><span class="exercise-carousel-status"></span><button type="button" data-dir="1" aria-label="Esercizio successivo">›</button>';
    list.after(nav);
    nav.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (!button) return;
      moveExerciseCarousel(secId, Number(button.dataset.dir));
    });
  }

  const update = () => {
    const width = list.clientWidth || 1;
    const index = Math.max(0, Math.min(cards.length - 1, Math.round(list.scrollLeft / width)));
    nav.querySelector('.exercise-carousel-status').textContent = `Esercizio ${index + 1} di ${cards.length}`;
    nav.querySelector('[data-dir="-1"]').disabled = index === 0;
    nav.querySelector('[data-dir="1"]').disabled = index === cards.length - 1;
  };

  list.onscroll = () => requestAnimationFrame(update);
  update();
}

/**
 * Move exercise carousel left/right
 * @param {number} secId - Section ID
 * @param {number} direction - -1 for previous, 1 for next
 * @returns {void}
 */
export function moveExerciseCarousel(secId, direction) {
  const list = document.getElementById(`ex-list-${secId}`);
  if (!list) return;

  const cards = [...list.querySelectorAll('.ex-row')];
  if (!cards.length) return;

  const current = Math.round(list.scrollLeft / (list.clientWidth || 1));
  const targetIndex = Math.max(0, Math.min(cards.length - 1, current + direction));

  cards[targetIndex].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
}