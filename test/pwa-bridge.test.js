/**
 * Tests for pwa-bridge.js - PWA Bridge for generated apps
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

describe('PWA Bridge Module (pwa-bridge.js)', () => {
  beforeEach(async () => {
    vi.resetModules();
    testUtils.resetMocks();
    await import('../pwa-bridge.js');
  });

  afterEach(() => {
    testUtils.resetMocks();
  });

  describe('window.GymSheetPWA exports', () => {
    it('should export storeGenerated function', () => {
      expect(typeof window.GymSheetPWA.storeGenerated).toBe('function');
    });

    it('should export downloadHtml function', () => {
      expect(typeof window.GymSheetPWA.downloadHtml).toBe('function');
    });
  });

  describe('storeGenerated', () => {
    it('should store generated app data and return record', async () => {
      const result = await window.GymSheetPWA.storeGenerated(
        '<html><title>Test App</title></html>',
        'test-app.html',
        'generated',
        false,
        false
      );

      expect(result).toBeDefined();
      expect(result.id).toBeDefined();
      expect(result.htmlString).toBe('<html><title>Test App</title></html>');
    });

    it('should generate ID from filename and timestamp', async () => {
      const result = await window.GymSheetPWA.storeGenerated(
        '<html><title>Test</title></html>',
        'my-scheda.html',
        'generated',
        false,
        false
      );

      expect(result.id).toMatch(/^my-scheda-\w+$/);
    });

    it('should extract title from HTML', async () => {
      const result = await window.GymSheetPWA.storeGenerated(
        '<html><title>My Custom Title</title></html>',
        'test.html',
        'generated',
        false,
        false
      );

      expect(result.metaData.title).toBe('My Custom Title');
    });

    it('should use filename as title if no title tag', async () => {
      const result = await window.GymSheetPWA.storeGenerated(
        '<html><body>No title</body></html>',
        'my-scheda.html',
        'generated',
        false,
        false
      );

      expect(result.metaData.title).toBe('my-scheda');
    });

    it('should sanitize unsafe characters in filename', async () => {
      const result = await window.GymSheetPWA.storeGenerated(
        '<html><title>Test</title></html>',
        'test<>:|"?.html',
        'generated',
        false,
        false
      );

      expect(result.metaData.filename).not.toContain('<');
      expect(result.metaData.filename).not.toContain('>');
      expect(result.metaData.filename).not.toContain(':');
      expect(result.metaData.filename).not.toContain('|');
      expect(result.metaData.filename).not.toContain('"');
      expect(result.metaData.filename).not.toContain('?');
    });

    it('should ensure .html extension', async () => {
      const result = await window.GymSheetPWA.storeGenerated(
        '<html><title>Test</title></html>',
        'test-file',
        'generated',
        false,
        false
      );

      expect(result.metaData.filename).toBe('test-file.html');
    });

    it('should preserve filename case (current behavior)', async () => {
      const result = await window.GymSheetPWA.storeGenerated(
        '<html><title>Test</title></html>',
        'TEST-FILE.HTML',
        'generated',
        false,
        false
      );

      // Current safeFilename implementation preserves case but ensures .html extension
      expect(result.metaData.filename).toBe('TEST-FILE.HTML');
    });
  });

  describe('downloadHtml', () => {
    it('should create download link and trigger click', () => {
      window.GymSheetPWA.downloadHtml('<html>test</html>', 'test.html');

      expect(document.createElement).toHaveBeenCalledWith('a');
      expect(global.URL.createObjectURL).toHaveBeenCalled();
    });

    it('should sanitize filename in download', () => {
      window.GymSheetPWA.downloadHtml('<html>test</html>', 'test<>:|.html');

      expect(document.createElement).toHaveBeenCalledWith('a');
    });
  });
});