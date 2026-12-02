// The shape of the saved data and the migrations between versions.
//
// State (one JSON document, see store.js):
// {
//   schemaVersion: number,
//   settings:   { workspaceName, language, volumeStrategy },
//   clients:    [{ id, name, domain, industry, notes, createdAt, updatedAt }],
//   library:    [{ id, kind: 'sop'|'process'|'policy', title, summary, body, tags[], createdAt, updatedAt }],
//   masters:    { [templateType]: { settings, updatedAt } }       // master draft per template
//   documents:  [{ id, templateType, clientId, title, status, data, createdAt, updatedAt }],
//   activity:   [{ at, action, entity, id, label }]                // newest first, capped
// }
//
// To change the shape: bump CURRENT_VERSION, add a migration whose `up` turns version N-1 into N,
// and add a test in tests/store.test.js that loads an old document and checks the result.

export const CURRENT_VERSION = 1;
export const ACTIVITY_LIMIT = 200;

export const LIBRARY_KINDS = ['sop', 'process', 'policy'];
export const DOCUMENT_STATUSES = ['draft', 'in-progress', 'review', 'done'];

export function emptyState() {
  return {
    schemaVersion: CURRENT_VERSION,
    settings: { workspaceName: 'My SEO workspace', language: 'en', volumeStrategy: 'max' },
    clients: [],
    library: [],
    masters: {},
    documents: [],
    activity: [],
  };
}

/** Ordered list of migrations. migrations[i] upgrades version i to version i + 1. */
export const migrations = [
  // 0 -> 1: unversioned data (or nothing) becomes the first schema.
  (state) => ({ ...emptyState(), ...(state && typeof state === 'object' ? state : {}), schemaVersion: 1 }),
];

export function migrate(input) {
  let state = input && typeof input === 'object' ? input : null;
  let version = Number.isInteger(state?.schemaVersion) ? state.schemaVersion : 0;
  if (version > CURRENT_VERSION) {
    throw new Error(`Saved data is from a newer version of the app (schema ${version}, this app reads up to ${CURRENT_VERSION}).`);
  }
  while (version < CURRENT_VERSION) {
    state = migrations[version](state);
    version += 1;
    state.schemaVersion = version;
  }
  return validate(state);
}

/** Make sure collections exist and have the right types, without throwing away unknown fields. */
export function validate(state) {
  const base = emptyState();
  const out = { ...base, ...state };
  for (const key of ['clients', 'library', 'documents', 'activity']) if (!Array.isArray(out[key])) out[key] = [];
  if (!out.masters || typeof out.masters !== 'object' || Array.isArray(out.masters)) out.masters = {};
  out.settings = { ...base.settings, ...(out.settings || {}) };
  return out;
}
