import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, MemoryStorage, StoreError, STORAGE_KEY } from '../app/store/store.js';
import { CURRENT_VERSION, migrate, emptyState } from '../app/store/schema.js';
import { demoState } from '../app/store/seed.js';

function fixedClock() {
  let n = 0;
  return () => new Date(Date.UTC(2026, 0, 1, 0, 0, n++)).toISOString();
}

function makeStore(initial) {
  const storage = new MemoryStorage(initial);
  let i = 0;
  const store = createStore(storage, { clock: fixedClock(), idFactory: (p) => `${p}_${++i}` });
  return { store, storage };
}

test('an empty storage gives an empty, current state', () => {
  const { store } = makeStore();
  assert.equal(store.state.schemaVersion, CURRENT_VERSION);
  assert.deepEqual(store.state.clients, []);
});

test('create, patch and remove persist and log activity', () => {
  const { store, storage } = makeStore();
  const id = store.create('clients', { name: 'Acme Example' });
  assert.equal(id, 'cli_1');
  store.patch('clients', id, { domain: 'acme.example' });
  const saved = JSON.parse(storage.getItem(STORAGE_KEY));
  assert.equal(saved.clients[0].domain, 'acme.example');
  assert.notEqual(saved.clients[0].updatedAt, saved.clients[0].createdAt);
  store.remove('clients', id);
  assert.equal(store.state.clients.length, 0);
  assert.deepEqual(store.state.activity.map((a) => a.action), ['deleted', 'updated', 'created']);
});

test('quiet patches (autosave) do not flood the activity log', () => {
  const { store } = makeStore();
  const id = store.create('documents', { title: 'KR', templateType: 'keyword-research', data: {} });
  store.patch('documents', id, { data: { keywords: [] } }, { quiet: true });
  assert.equal(store.state.activity.length, 1);
});

test('deleting a client keeps its documents without a client', () => {
  const { store } = makeStore();
  const cid = store.create('clients', { name: 'C' });
  const did = store.create('documents', { title: 'D', clientId: cid, templateType: 'keyword-research', data: {} });
  store.remove('clients', cid);
  assert.equal(store.get('documents', did).clientId, null);
});

test('listeners are notified and state is not shared with callers', () => {
  const { store } = makeStore();
  let calls = 0;
  const off = store.subscribe(() => calls++);
  store.updateSettings({ workspaceName: 'X' });
  off();
  store.updateSettings({ workspaceName: 'Y' });
  assert.equal(calls, 1);
  const before = store.state;
  store.create('clients', { name: 'Z' });
  assert.equal(before.clients.length, 0);
});

test('unversioned data is migrated and saved back', () => {
  const { store, storage } = makeStore({ [STORAGE_KEY]: JSON.stringify({ clients: [{ id: 'c1', name: 'Old' }] }) });
  assert.equal(store.state.schemaVersion, CURRENT_VERSION);
  assert.equal(store.state.clients[0].name, 'Old');
  assert.ok(Array.isArray(store.state.documents));
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).schemaVersion, CURRENT_VERSION);
});

test('data from a newer app version is refused, not overwritten', () => {
  assert.throws(() => migrate({ schemaVersion: CURRENT_VERSION + 1 }), /newer version/);
});

test('corrupt JSON raises a StoreError', () => {
  assert.throws(() => makeStore({ [STORAGE_KEY]: '{oops' }), StoreError);
});

test('a full storage raises a readable StoreError and keeps the previous state', () => {
  const storage = new MemoryStorage();
  const store = createStore(storage);
  storage.setItem = () => {
    const e = new Error('full');
    e.name = 'QuotaExceededError';
    throw e;
  };
  assert.throws(() => store.create('clients', { name: 'X' }), /storage is full/);
  assert.equal(store.state.clients.length, 0);
});

test('export and import round-trip; foreign files are refused', () => {
  const { store } = makeStore();
  store.reset(demoState());
  const backup = store.exportJson();
  const other = makeStore().store;
  other.importJson(backup);
  assert.equal(other.state.clients.length, demoState().clients.length);
  assert.equal(other.state.documents[0].data.keywords.length, 5);
  assert.throws(() => other.importJson('{"hello":1}'), /not an SEO CRM backup/);
  assert.throws(() => other.importJson('nope'), /not valid JSON/);
});

test('master drafts override template defaults', () => {
  const { store } = makeStore();
  const defaults = { volumeStrategy: 'max', priorities: ['high'] };
  assert.deepEqual(store.getMaster('keyword-research', defaults), defaults);
  store.saveMaster('keyword-research', { volumeStrategy: 'sum' });
  assert.deepEqual(store.getMaster('keyword-research', defaults), { volumeStrategy: 'sum', priorities: ['high'] });
});

test('demo data uses only reserved example domains', () => {
  for (const c of demoState().clients) assert.match(c.domain, /\.example$/);
  assert.deepEqual(Object.keys(emptyState()).sort(), Object.keys(demoState()).sort());
});
