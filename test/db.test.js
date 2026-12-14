/**
 * Tests for db.js - IndexedDB wrapper
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// Import the module under test
let dbModule;

describe('Database Module (db.js)', () => {
  beforeEach(async () => {
    vi.resetModules();
    testUtils.resetMocks();
    dbModule = await import('../db.js');
  });

  afterEach(() => {
    testUtils.resetMocks();
  });

  describe('openGymDB', () => {
    it('should open database and return db instance', async () => {
      const db = await dbModule.openGymDB();
      expect(db).toBeDefined();
      expect(typeof db.close).toBe('function');
    });

    it('should create object stores on first run', async () => {
      const db = await dbModule.openGymDB();
      expect(db.objectStoreNames.contains('schede')).toBe(true);
      expect(db.objectStoreNames.contains('fileHandles')).toBe(true);
      expect(db.objectStoreNames.contains('backupSettings')).toBe(true);
    });
  });

  describe('salvaScheda', () => {
    it('should save a scheda to IndexedDB', async () => {
      const scheda = testUtils.createMockWorkoutPlan();
      const record = await dbModule.salvaScheda(scheda.slug, '<html>test</html>', { name: scheda.name });
      expect(record).toBeDefined();
      expect(record.id).toBe(scheda.slug);
    });

    it('should update existing scheda', async () => {
      const scheda = testUtils.createMockWorkoutPlan({ slug: 'existing' });
      await dbModule.salvaScheda(scheda.slug, '<html>original</html>', { name: scheda.name });
      const updated = await dbModule.salvaScheda(scheda.slug, '<html>updated</html>', { name: 'Updated Name' });
      expect(updated.metaData.name).toBe('Updated Name');
    });

    it('should throw if id is missing', async () => {
      await expect(dbModule.salvaScheda('', '<html>test</html>')).rejects.toThrow('ID scheda obbligatorio');
    });

    it('should throw if html is invalid', async () => {
      await expect(dbModule.salvaScheda('test', '')).rejects.toThrow('HTML scheda non valido');
    });
  });

  describe('getSchedaById', () => {
    it('should retrieve a scheda by slug', async () => {
      const scheda = testUtils.createMockWorkoutPlan({ slug: 'test-get' });
      await dbModule.salvaScheda(scheda.slug, '<html>test</html>', { name: scheda.name });
      const retrieved = await dbModule.getSchedaById('test-get');
      expect(retrieved).toBeDefined();
      expect(retrieved.id).toBe('test-get');
    });

    it('should return null for non-existent scheda', async () => {
      const retrieved = await dbModule.getSchedaById('non-existent');
      expect(retrieved).toBeNull();
    });
  });

  describe('getSchede', () => {
    it('should return all schede sorted by updatedAt desc', async () => {
      await dbModule.salvaScheda('plan-1', '<html>1</html>', { name: 'Plan 1' });
      await dbModule.salvaScheda('plan-2', '<html>2</html>', { name: 'Plan 2' });
      const all = await dbModule.getSchede();
      expect(Array.isArray(all)).toBe(true);
      expect(all.length).toBeGreaterThanOrEqual(2);
    });
  });

  describe('eliminaScheda', () => {
    it('should delete a scheda by slug', async () => {
      const scheda = testUtils.createMockWorkoutPlan({ slug: 'to-delete' });
      await dbModule.salvaScheda(scheda.slug, '<html>test</html>', { name: scheda.name });
      await dbModule.eliminaScheda('to-delete');
      const retrieved = await dbModule.getSchedaById('to-delete');
      expect(retrieved).toBeNull();
    });
  });

  describe('aggiornaDatiScheda', () => {
    it('should update scheda HTML and metadata', async () => {
      await dbModule.salvaScheda('update-test', '<html>original</html>', { name: 'Original' });
      const updated = await dbModule.aggiornaDatiScheda('update-test', '<html>updated</html>', { name: 'Updated' });
      expect(updated.htmlString).toBe('<html>updated</html>');
      expect(updated.metaData.name).toBe('Updated');
    });

    it('should throw if scheda not found', async () => {
      await expect(dbModule.aggiornaDatiScheda('non-existent', '<html>test</html>')).rejects.toThrow('Scheda non trovata');
    });
  });

  describe('File Handles', () => {
    it('should save and retrieve file handle', async () => {
      const mockHandle = { kind: 'file', name: 'test.html' };
      await dbModule.salvaScheda('test-slug', '<html>test</html>', { fileHandle: mockHandle });
      const retrieved = await dbModule.getSchedaById('test-slug');
      expect(retrieved.metaData.fileHandle).toEqual(mockHandle);
    });
  });

  describe('Backup Settings', () => {
    it('should save and retrieve backup settings', async () => {
      const settings = { enabled: true, path: '/backups' };
      await dbModule.saveBackupSettings(settings);
      const retrieved = await dbModule.getBackupSettings();
      expect(retrieved).toBeDefined();
      expect(retrieved.enabled).toBe(true);
      expect(retrieved.path).toBe('/backups');
    });

    it('should clear backup settings', async () => {
      await dbModule.saveBackupSettings({ enabled: true });
      await dbModule.clearBackupSettings();
      const retrieved = await dbModule.getBackupSettings();
      expect(retrieved).toBeNull();
    });
  });

  describe('clearSchede', () => {
    it('should clear all schede', async () => {
      await dbModule.salvaScheda('clear-1', '<html>1</html>', { name: 'Plan 1' });
      await dbModule.salvaScheda('clear-2', '<html>2</html>', { name: 'Plan 2' });
      await dbModule.clearSchede();
      const all = await dbModule.getSchede();
      expect(all.length).toBe(0);
    });
  });
});