/**
 * Vitest Global Setup for Palestra Frontend Tests
 *
 * Configures global mocks, polyfills, and test utilities
 */

import { vi } from 'vitest';

// In-memory storage for IndexedDB mock
const idbStores = new Map();

// Track pending requests per transaction
const transactionRequests = new Map();

// Create a mock IDBRequest that resolves immediately with a value
const createMockRequest = (result, transaction = null) => {
  const request = {
    result,
    onsuccess: null,
    onerror: null,
    onupgradeneeded: null,
    readyState: 'done',
    error: null,
    _transaction: transaction
  };

  // Schedule onsuccess to fire
  queueMicrotask(() => {
    request.onsuccess?.({ target: request });
    // If this request is part of a transaction, track it
    if (transaction) {
      const requests = transactionRequests.get(transaction) || [];
      requests.push(request);
      transactionRequests.set(transaction, requests);
    }
  });
  queueMicrotask(() => request.onupgradeneeded?.({ target: request }));
  return request;
};

// Create a mock transaction that triggers oncomplete after all requests
const createMockTransaction = (db, storeName, mode) => {
  const store = idbStores.get(storeName) || new Map();

  const mockStore = {
    put: vi.fn((value) => {
      store.set(value.id, value);
      idbStores.set(storeName, store);
      return createMockRequest(value.id, tx);
    }),
    get: vi.fn((key) => {
      return createMockRequest(store.get(key) || undefined, tx);
    }),
    delete: vi.fn((key) => {
      store.delete(key);
      return createMockRequest(undefined, tx);
    }),
    clear: vi.fn(() => {
      store.clear();
      return createMockRequest(undefined, tx);
    }),
    getAll: vi.fn(() => {
      return createMockRequest(Array.from(store.values()), tx);
    }),
    index: vi.fn(() => ({
      getAll: vi.fn(() => createMockRequest(Array.from(store.values()), tx))
    })),
    createIndex: vi.fn()
  };

  let oncompleteCallback = null;
  let onerrorCallback = null;
  let onabortCallback = null;

  const tx = {
    objectStore: vi.fn(() => mockStore),
    oncomplete: null,
    onerror: null,
    onabort: null,
    commit: vi.fn(),
    abort: vi.fn(),
    // Trigger completion after all queued microtasks
    _triggerComplete: () => {
      // Use setTimeout to ensure it runs after all microtasks from the current tick
      setTimeout(() => {
        const requests = transactionRequests.get(tx) || [];
        // Check if all requests have completed
        const allDone = requests.every(r => r.readyState === 'done');
        if (allDone || requests.length === 0) {
          tx.oncomplete?.({ target: tx });
        }
      }, 0);
    },
    _triggerError: (error) => {
      tx.error = error;
      setTimeout(() => tx.onerror?.({ target: tx }), 0);
    }
  };

  // Set up the property setters to capture callbacks
  Object.defineProperty(tx, 'oncomplete', {
    set: (fn) => { oncompleteCallback = fn; tx._triggerComplete(); },
    get: () => oncompleteCallback,
    configurable: true
  });
  Object.defineProperty(tx, 'onerror', {
    set: (fn) => { onerrorCallback = fn; },
    get: () => onerrorCallback,
    configurable: true
  });
  Object.defineProperty(tx, 'onabort', {
    set: (fn) => { onabortCallback = fn; },
    get: () => onabortCallback,
    configurable: true
  });

  return tx;
};

// Mock IndexedDB for testing
global.indexedDB = {
  open: vi.fn((name, version) => {
    const db = {
      createObjectStore: vi.fn((storeName) => {
        if (!idbStores.has(storeName)) {
          idbStores.set(storeName, new Map());
        }
        return {
          createIndex: vi.fn(),
          put: vi.fn((value) => {
            idbStores.get(storeName).set(value.id, value);
            return createMockRequest(value.id);
          }),
          get: vi.fn((key) => createMockRequest(idbStores.get(storeName).get(key))),
          delete: vi.fn((key) => {
            idbStores.get(storeName).delete(key);
            return createMockRequest(undefined);
          }),
          clear: vi.fn(() => {
            idbStores.get(storeName).clear();
            return createMockRequest(undefined);
          }),
          getAll: vi.fn(() => createMockRequest(Array.from(idbStores.get(storeName).values()))),
          index: vi.fn(() => ({
            getAll: vi.fn(() => createMockRequest(Array.from(idbStores.get(storeName).values())))
          }))
        };
      }),
      transaction: vi.fn((storeNames, mode) => {
        const firstStore = Array.isArray(storeNames) ? storeNames[0] : storeNames;
        return createMockTransaction(db, firstStore, mode);
      }),
      close: vi.fn(),
      objectStoreNames: {
        contains: vi.fn((name) => idbStores.has(name)),
        // Also support iteration
        [Symbol.iterator]: function*() { yield* idbStores.keys(); }
      },
      version: version || 1
    };
    return createMockRequest(db);
  }),
  deleteDatabase: vi.fn(() => {
    idbStores.clear();
    return createMockRequest(undefined);
  })
};

// Reset IndexedDB stores before each test
const originalResetMocks = () => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  idbStores.clear();
  transactionRequests.clear();
};

// Mock localStorage
const createStorageMock = () => {
  let store = {};
  return {
    getItem: vi.fn((key) => store[key] || null),
    setItem: vi.fn((key, value) => { store[key] = value.toString(); }),
    removeItem: vi.fn((key) => { delete store[key]; }),
    clear: vi.fn(() => { store = {}; }),
    get length() { return Object.keys(store).length; },
    key: vi.fn((i) => Object.keys(store)[i] || null)
  };
};

global.localStorage = createStorageMock();
global.sessionStorage = createStorageMock();

// Mock fetch
global.fetch = vi.fn(() => Promise.resolve({
  ok: true,
  json: () => Promise.resolve({}),
  text: () => Promise.resolve(''),
  blob: () => Promise.resolve(new Blob([''])),
  headers: new Headers()
}));

// Mock URL.createObjectURL / revokeObjectURL
global.URL = {
  ...global.URL,
  createObjectURL: vi.fn(() => 'mock://blob-url'),
  revokeObjectURL: vi.fn()
};

// Mock FileReader
global.FileReader = vi.fn().mockImplementation(() => ({
  onload: null,
  onerror: null,
  result: null,
  readAsText: vi.fn(function(blob) {
    queueMicrotask(() => {
      this.result = 'mock file content';
      this.onload?.({ target: this });
    });
  }),
  readAsDataURL: vi.fn(function(blob) {
    queueMicrotask(() => {
      this.result = 'data:text/plain;base64,bW9jayBmaWxlIGNvbnRlbnQ=';
      this.onload?.({ target: this });
    });
  }),
  readAsArrayBuffer: vi.fn(function(blob) {
    queueMicrotask(() => {
      this.result = new ArrayBuffer(8);
      this.onload?.({ target: this });
    });
  })
}));

// Mock Blob
global.Blob = vi.fn().mockImplementation((parts, options = {}) => ({
  parts,
  type: options.type || '',
  size: parts.reduce((acc, p) => acc + (p?.length || 0), 0),
  text: vi.fn().mockResolvedValue(parts.join('')),
  arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8)),
  slice: vi.fn().mockReturnValue({
    parts: [],
    type: options.type || '',
    size: 0,
    text: vi.fn().mockResolvedValue(''),
    arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8))
  })
}));

// Mock File
global.File = vi.fn().mockImplementation((parts, name, options = {}) => ({
  parts,
  name,
  type: options?.type || '',
  lastModified: Date.now(),
  size: parts.reduce((acc, p) => acc + (p?.length || 0), 0),
  text: vi.fn().mockResolvedValue(parts.join('')),
  arrayBuffer: vi.fn().mockResolvedValue(new ArrayBuffer(8)),
  webkitRelativePath: ''
}));

// Mock performance.now
global.performance = {
  now: vi.fn(() => Date.now())
};

// Mock IDBRequest class for instanceof checks
global.IDBRequest = class MockIDBRequest {
  constructor() {
    this.result = undefined;
    this.error = null;
    this.readyState = 'pending';
    this.onsuccess = null;
    this.onerror = null;
  }
};

// Mock crypto.randomUUID
const mockCrypto = {
  randomUUID: vi.fn(() => 'test-uuid-' + Math.random().toString(36).substr(2, 9)),
  getRandomValues: vi.fn((arr) => {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
    return arr;
  })
};
Object.defineProperty(global, 'crypto', {
  value: mockCrypto,
  writable: true,
  configurable: true
});

// Mock console methods to reduce noise in tests
const originalConsole = { ...console };
global.console = {
  ...originalConsole,
  log: vi.fn(),
  warn: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
  debug: vi.fn()
};

// Restore console for debugging if needed
global.__restoreConsole = () => {
  global.console = originalConsole;
};

// Mock document methods
const mockDocument = {
  createElement: vi.fn((tag) => {
    if (tag === 'a') {
      return {
        href: '',
        download: '',
        click: vi.fn(),
        remove: vi.fn()
      };
    }
    return { style: {}, appendChild: vi.fn(), removeChild: vi.fn() };
  }),
  body: {
    appendChild: vi.fn(),
    removeChild: vi.fn()
  }
};
global.document = mockDocument;

// Mock window
const mockWindow = {
  showSaveFilePicker: vi.fn(),
  location: { href: '' },
  navigator: {
    serviceWorker: {
      ready: Promise.resolve()
    }
  }
};
global.window = mockWindow;

// Test utilities
global.testUtils = {
  // Create a mock workout plan for testing
  createMockWorkoutPlan: (overrides = {}) => ({
    slug: 'test-plan',
    name: 'Test Piano',
    programs: [{
      id: 'prog-1',
      label: 'A',
      sections: [{
        id: 'sec-1',
        name: 'Petto',
        exercises: [{
          id: 'ex-1',
          name: 'Panca Piana',
          prescription: '3x8-10',
          restSecs: 90,
          notes: '',
          videoUrl: ''
        }]
      }]
    }],
    createdAt: Date.now(),
    updatedAt: Date.now(),
    ...overrides
  }),

  // Create a mock draft
  createMockDraft: (overrides = {}) => ({
    slug: 'test-draft',
    name: 'Test Bozza',
    programs: [{
      id: 'prog-1',
      label: 'A',
      sections: [{
        id: 'sec-1',
        name: 'Petto',
        exercises: [{
          id: 'ex-1',
          name: 'Panca Piana',
          prescription: '3x8-10',
          restSecs: 90,
          notes: '',
          videoUrl: ''
        }]
      }]
    }],
    version: 1,
    ...overrides
  }),

  // Wait for microtasks
  flushPromises: () => new Promise(resolve => queueMicrotask(resolve)),

  // Create a mock File
  createMockFile: (name, content, type = 'text/plain') => {
    return new File([content], name, { type });
  },

  // Reset all mocks
  resetMocks: originalResetMocks
};