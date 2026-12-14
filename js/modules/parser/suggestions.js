/**
 * Exercise suggestions module
 * Provides smart suggestions and template picker for exercise prescriptions
 * Extracted from editor_scheda.html inline script (lines 691-731)
 */

import { parsePrescription, smartSuggestions, renderSmartSuggestions, applySuggestedPattern, EXERCISE_TEMPLATES } from './prescription.js';
import { openTemplatePicker, openSyntaxGuide } from './prescription.js';

/**
 * Smart suggestions for prescription improvements
 * Re-exported from prescription.js for convenience
 * @param {string} value - Prescription string
 * @returns {Array} Array of suggestion objects
 */
export { smartSuggestions, renderSmartSuggestions, applySuggestedPattern, EXERCISE_TEMPLATES, openTemplatePicker, openSyntaxGuide } from './prescription.js';

/**
 * Note: The actual implementations are in prescription.js
 * This file exists for backward compatibility and clear module separation
 * Import suggestions from prescription.js directly:
 * import { smartSuggestions, renderSmartSuggestions } from './parser/prescription.js';
 */