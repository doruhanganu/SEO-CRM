// Local-first store. All data lives in one JSON document in a Storage (localStorage in the browser,
// an in-memory Storage in tests). Every change goes through `update`, which saves and notifies listeners.
import { CURRENT_VERSION, ACTIVITY_LIMIT, migrate, emptyState, validate } from './schema.js';
import { newId, nowIso } from '../lib/ids.js';

export const STORAGE_KEY = 'seo-crm:state';

export class StoreError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = 'StoreError';
    this.cause = cause;
  }
}

/** A Storage-compatible in-memory implementation, for tests and as a fallback. */
export class MemoryStorage {
  constructor(initial = {}) {
    this.map = new Map(Object.entries(initial));
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(k, String(v));
  }
  removeItem(k) {
    this.map.delete(k);
  }
}

export function createStore(storage, { key = STORAGE_KEY, clock = nowIso, idFactory = newId } = {}) {
  const listeners = new Set();
  let state = load();

  function load() {
    const raw = storage.getItem(key);
    if (raw === null) return emptyState();
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (err) {
      throw new StoreError('Saved data is not valid JSON. Restore a backup or reset the workspace.', err);
    }
    const migrated = migrate(parsed);
    if (parsed.schemaVersion !== CURRENT_VERSION) persist(migrated);
    return migrated;
  }

  function persist(next) {
    try {
      storage.setItem(key, JSON.stringify(next));
    } catch (err) {
      const quota = err && (err.name === 'QuotaExceededError' || err.code === 22);
      throw new StoreError(
        quota ? 'Browser storage is full. Export a backup and delete documents you no longer need.' : 'Could not save.',
        err,
      );
    }
  }

  function log(next, action, entity, id, label) {
    next.activity = [{ at: clock(), action, entity, id, label }, ...next.activity].slice(0, ACTIVITY_LIMIT);
  }

  /** Apply a change. `fn` receives a deep copy and returns nothing or a new state. */
  function update(fn) {
    const draft = structuredClone(state);
    const result = fn(draft) || draft;
    persist(result);
    state = result;
    for (const l of listeners) l(state);
    return state;
  }

  const api = {
    get state() {
      return state;
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    update,

    // ---- settings
    updateSettings(patch) {
      update((s) => {
        s.settings = { ...s.settings, ...patch };
      });
    },

    // ---- generic collections: clients, library, documents
    create(collection, fields, label = fields.title || fields.name) {
      const id = idFactory(collection.slice(0, 3));
      const at = clock();
      update((s) => {
        s[collection].unshift({ ...fields, id, createdAt: at, updatedAt: at });
        log(s, 'created', collection, id, label);
      });
      return id;
    },
    get(collection, id) {
      return state[collection].find((x) => x.id === id) || null;
    },
    patch(collection, id, changes, { quiet = false } = {}) {
      update((s) => {
        const item = s[collection].find((x) => x.id === id);
        if (!item) throw new StoreError(`No ${collection} item with id ${id}.`);
        Object.assign(item, changes, { updatedAt: clock() });
        if (!quiet) log(s, 'updated', collection, id, item.title || item.name);
      });
    },
    remove(collection, id) {
      update((s) => {
        const item = s[collection].find((x) => x.id === id);
        s[collection] = s[collection].filter((x) => x.id !== id);
        if (collection === 'clients') {
          for (const d of s.documents) if (d.clientId === id) d.clientId = null;
        }
        if (item) log(s, 'deleted', collection, id, item.title || item.name);
      });
    },

    // ---- template master drafts
    getMaster(type, defaults) {
      return { ...defaults, ...(state.masters[type]?.settings || {}) };
    },
    saveMaster(type, settings) {
      update((s) => {
        s.masters[type] = { settings, updatedAt: clock() };
        log(s, 'updated', 'masters', type, type);
      });
    },

    // ---- backup
    exportJson() {
      return JSON.stringify({ app: 'seo-crm', exportedAt: clock(), ...state }, null, 2);
    },
    importJson(text) {
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch (err) {
        throw new StoreError('The backup file is not valid JSON.', err);
      }
      if (!parsed || parsed.app !== 'seo-crm') throw new StoreError('This file is not an SEO CRM backup.');
      const { app, exportedAt, ...rest } = parsed;
      const next = migrate(rest);
      update(() => next);
    },
    reset(next = emptyState()) {
      update(() => validate(structuredClone(next)));
    },
  };
  return api;
}
