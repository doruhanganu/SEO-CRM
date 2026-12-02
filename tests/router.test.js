import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseHash, link } from '../app/ui/router.js';
import { TEMPLATES, getTemplate } from '../app/templates/registry.js';

test('parseHash splits name, params and query', () => {
  assert.deepEqual(parseHash(''), { name: 'dashboard', params: [], query: {} });
  assert.deepEqual(parseHash('#/documents/doc_1'), { name: 'documents', params: ['doc_1'], query: {} });
  assert.deepEqual(parseHash('#/library?kind=sop&q=keyword%20research'), { name: 'library', params: [], query: { kind: 'sop', q: 'keyword research' } });
});

test('link encodes parts and round-trips through parseHash', () => {
  const href = link('clients', 'a b/c');
  assert.equal(href, '#/clients/a%20b%2Fc');
  assert.deepEqual(parseHash(href).params, ['a b/c']);
});

test('template registry: unique types, ready templates have a view', () => {
  const types = TEMPLATES.map((t) => t.type);
  assert.equal(new Set(types).size, types.length);
  for (const t of TEMPLATES.filter((x) => x.status === 'ready')) assert.equal(typeof t.view, 'function');
  assert.equal(getTemplate('keyword-research').status, 'ready');
  assert.equal(getTemplate('nope'), null);
});
