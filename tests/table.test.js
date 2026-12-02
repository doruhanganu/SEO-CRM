import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sortBy, filterKeywords, summarize } from '../app/lib/table.js';

const rows = [
  { key: 'coffee beans', keyword: 'coffee beans', volume: 18100, intent: 'commercial', cluster: 'beans', sources: ['keyword-planner'], position: 11.4 },
  { key: 'espresso beans', keyword: 'espresso beans', volume: 6600, sources: ['keyword-planner', 'search-console'], position: 6.2 },
  { key: 'rasnita cafea', keyword: 'râșniță cafea', volume: 1300, intent: 'commercial', cluster: 'grinders', sources: ['keyword-planner'] },
  { key: 'best coffee grinder', keyword: 'best coffee grinder', sources: ['search-console'], position: 27.3, clicks: 3 },
];

test('sortBy sorts numbers and keeps empty values last in both directions', () => {
  assert.deepEqual(sortBy(rows, 'volume', 'desc').map((r) => r.key), ['coffee beans', 'espresso beans', 'rasnita cafea', 'best coffee grinder']);
  assert.deepEqual(sortBy(rows, 'volume', 'asc').map((r) => r.key), ['rasnita cafea', 'espresso beans', 'coffee beans', 'best coffee grinder']);
  assert.deepEqual(sortBy(rows, 'keyword').map((r) => r.key), ['best coffee grinder', 'coffee beans', 'espresso beans', 'rasnita cafea']);
});

test('text filter ignores diacritics and supports exclusions', () => {
  assert.deepEqual(filterKeywords(rows, { text: 'râșniță' }).map((r) => r.key), ['rasnita cafea']);
  assert.deepEqual(filterKeywords(rows, { text: 'coffee -grinder' }).map((r) => r.key), ['coffee beans']);
  assert.deepEqual(filterKeywords(rows, { text: 'beans' }).length, 2);
});

test('numeric, field and position filters', () => {
  assert.equal(filterKeywords(rows, { minVolume: 5000 }).length, 2);
  assert.equal(filterKeywords(rows, { intent: 'commercial' }).length, 2);
  assert.equal(filterKeywords(rows, { intent: '(none)' }).length, 2);
  assert.equal(filterKeywords(rows, { source: 'search-console' }).length, 2);
  assert.deepEqual(filterKeywords(rows, { positionRange: [4, 20] }).map((r) => r.key), ['coffee beans', 'espresso beans']);
});

test('summarize totals', () => {
  assert.deepEqual(summarize(rows), { count: 4, volume: 26000, clicks: 3, impressions: 0, clusters: 2, withoutIntent: 2 });
});
