import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readTable } from '../app/lib/csv.js';
import { matchHeader, detectColumns, findHeaderRow, extractKeywords, mergeKeywords, combineLists } from '../app/lib/keywords.js';

const sample = (name) => readTable(new Uint8Array(readFileSync(new URL(`../samples/${name}`, import.meta.url)))).rows;

test('matchHeader recognises common header spellings', () => {
  assert.equal(matchHeader('Keyword'), 'keyword');
  assert.equal(matchHeader('Top queries'), 'keyword');
  assert.equal(matchHeader('Avg. monthly searches'), 'volume');
  assert.equal(matchHeader('Top of page bid (low range)'), 'cpcLow');
  assert.equal(matchHeader('Top of page bid (high range)'), 'cpcHigh');
  assert.equal(matchHeader('Position'), 'position');
  assert.equal(matchHeader('Keyword Difficulty'), 'competition');
  assert.equal(matchHeader('Currency'), null);
  assert.equal(matchHeader(''), null);
});

test('the first matching column wins', () => {
  const cols = detectColumns(['Keyword', 'Competition', 'Competition (indexed value)']);
  assert.deepEqual(cols, { keyword: 0, competition: 1 });
});

test('findHeaderRow skips title lines', () => {
  const rows = sample('keyword-ideas-sample.csv');
  assert.equal(findHeaderRow(rows), 2);
  assert.equal(findHeaderRow([['no'], ['header', 'here']]), -1);
});

test('extracts a Keyword Planner style export', () => {
  const r = extractKeywords(sample('keyword-ideas-sample.csv'));
  assert.equal(r.source, 'keyword-planner');
  assert.equal(r.records.length, 11);
  const first = r.records[0];
  assert.deepEqual(first, { keyword: 'coffee beans', sources: ['keyword-planner'], volume: 18100, competitionLevel: 'high', cpcLow: 0.45, cpcHigh: 1.6 });
  assert.equal(r.records[10].keyword, 'decaf coffee beans, organic');
});

test('extracts a Search Console style export', () => {
  const r = extractKeywords(sample('search-queries-sample.csv'));
  assert.equal(r.source, 'search-console');
  assert.deepEqual(r.records[1], { keyword: 'espresso beans', sources: ['search-console'], clicks: 85, impressions: 3100, ctr: 2.74, position: 6.2 });
});

test('a file without a keyword column yields nothing', () => {
  const r = extractKeywords([['Page', 'Clicks'], ['/a', '1']]);
  assert.equal(r.records.length, 0);
  assert.equal(r.source, 'unknown');
});

test('rows without a keyword and total rows are skipped', () => {
  const r = extractKeywords([['Keyword', 'Volume'], ['', '5'], ['Total', '100'], ['a', '1']]);
  assert.equal(r.records.length, 1);
  assert.equal(r.skipped, 2);
});

test('mergeKeywords merges diacritic and spacing variants and keeps the correct spelling', () => {
  const merged = mergeKeywords(extractKeywords(sample('keyword-ideas-sample.csv')).records);
  assert.equal(merged.length, 8);
  const roast = merged.find((k) => k.key === 'cafea boabe prajita');
  assert.equal(roast.keyword, 'cafea boabe prăjită');
  assert.deepEqual(roast.variants.sort(), ['cafea boabe prajita', 'cafea boabe prăjită']);
  assert.equal(roast.volume, 320); // "max" by default
  const grinder = merged.find((k) => k.key === 'rasnita cafea');
  assert.equal(grinder.keyword, 'râșniță cafea');
  const espresso = merged.find((k) => k.key === 'espresso beans');
  assert.equal(espresso.variants.length, 1); // "Espresso  beans" normalises to the same spelling
});

test('volumeStrategy "sum" adds variant volumes', () => {
  const merged = mergeKeywords(
    [
      { keyword: 'cafea', volume: 100 },
      { keyword: 'cafeá', volume: 50 },
    ],
    { volumeStrategy: 'sum' },
  );
  assert.equal(merged[0].volume, 150);
});

test('Search Console metrics are summed, position is weighted by impressions, CTR is recomputed', () => {
  const merged = mergeKeywords(extractKeywords(sample('search-queries-sample.csv')).records);
  const roast = merged.find((k) => k.key === 'cafea boabe prajita');
  assert.equal(roast.clicks, 21);
  assert.equal(roast.impressions, 790);
  assert.equal(roast.position, 8.79); // (8.5*410 + 9.1*380) / 790
  assert.equal(roast.ctr, 2.66);
});

test('combineLists joins volumes with clicks and keeps user fields', () => {
  let list = mergeKeywords(extractKeywords(sample('keyword-ideas-sample.csv')).records);
  list = list.map((k) => (k.key === 'coffee beans' ? { ...k, intent: 'commercial', cluster: 'beans' } : k));
  const combined = combineLists(list, extractKeywords(sample('search-queries-sample.csv')).records);
  const beans = combined.find((k) => k.key === 'coffee beans');
  assert.equal(beans.volume, 18100);
  assert.equal(beans.clicks, 120);
  assert.equal(beans.intent, 'commercial');
  assert.equal(beans.cluster, 'beans');
  assert.deepEqual(beans.sources.sort(), ['keyword-planner', 'search-console']);
  // New queries from Search Console are added.
  assert.ok(combined.find((k) => k.key === 'best coffee grinder'));
  assert.equal(combined.length, 10);
});
