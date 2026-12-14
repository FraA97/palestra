/**
 * Excel import module
 * Handles importing workout plans from Excel files
 * Extracted from editor_scheda.html inline script (importExcel function)
 */

import { getSections, getProgLabels, addSection, addExercise, updateExField } from '../data/model.js';
import { autosaveDraft } from './draft.js';
import { renderSections } from '../ui/render.js';
import { showToast } from '../ui/toast.js';

/**
 * Import exercises from Excel file
 * @param {File} file - Excel file
 * @returns {Promise<number>} Number of exercises imported
 */
export async function importExcel(file) {
  const { read, utils } = await import('https://cdn.sheetjs.com/xlsx-0.20.0/package/xlsx.mjs');

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target.result);
        const workbook = read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const json = utils.sheet_to_json(worksheet, { header: 1, defval: '' });

        if (!json.length) {
          reject(new Error('File Excel vuoto'));
          return;
        }

        // Expect headers: Esercizio, Programma A, Programma B, ..., Link Video
        const headers = json[0];
        const exerciseCol = 0; // First column is exercise name
        const progStartCol = 1; // Program columns start at index 1
        const linkCol = headers.length - 1; // Last column is video link

        let exerciseCounter = 0;

        for (let rowIdx = 1; rowIdx < json.length; rowIdx++) {
          const row = json[rowIdx];
          if (!row || !row[exerciseCol]) continue;

          const exerciseName = String(row[exerciseCol]).trim();
          if (!exerciseName) continue;

          // Get or create a default section
          let sections = getSections();
          let section = sections.find(s => s.name === 'Importati');
          if (!section) {
            section = { id: Date.now(), name: 'Importati', open: true, exercises: [] };
            sections.push(section);
          }

          const exId = Date.now() + exerciseCounter;
          const progs = getProgLabels().map((_, i) => String(row[progStartCol + i] || '').trim());
          const link = String(row[linkCol] || '').trim();

          // Add exercise to section
          section.exercises.push({
            id: exId,
            name: exerciseName,
            progs,
            link: /^https?:\/\//.test(link) ? link : ''
          });
          exerciseCounter++;
        }

        // Re-render and save
        renderSections();
        autosaveDraft();

        resolve(exerciseCounter);
      } catch (error) {
        reject(error);
      }
    };
    reader.onerror = () => reject(new Error('Errore lettura file'));
    reader.readAsArrayBuffer(file);
  });
}

/**
 * Handle file input change for Excel import
 * @param {Event} event - File input change event
 * @returns {Promise<void>}
 */
export async function handleExcelImport(event) {
  const file = event.target.files[0];
  if (!file) return;

  const allowedTypes = [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel'
  ];

  if (!allowedTypes.includes(file.type) && !file.name.match(/\.(xlsx|xls)$/i)) {
    showToast('❌ Formato non supportato. Usa .xlsx o .xls');
    return;
  }

  try {
    const count = await importExcel(file);
    showToast(`✅ Importati ${count} esercizi da Excel`);
  } catch (error) {
    showToast('❌ Errore nel file Excel: ' + error.message, 4000);
  }

  // Reset input
  event.target.value = '';
}