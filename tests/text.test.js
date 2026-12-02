import { test } from 'node:test';
import assert from 'node:assert/strict';
import { foldDiacritics, keywordKey, normalizeKeyword, diacriticCount, parseNumber } from '../app/lib/text.js';

test('foldDiacritics handles comma-below and cedilla forms of Romanian letters', () => {
  assert.equal(foldDiacritics('știință țară'), 'stiinta tara');
  assert.equal(foldDiacritics('şcoală ţară'), 'scoala tara'); // cedilla variants
  assert.equal(foldDiacritics('ÂÎĂ âîă'), 'AIA aia');
  assert.equal(foldDiacritics('Straße Łódź'), 'Strasse Lodz');
});

test('keywordKey ignores case, spacing, zero-width characters and diacritics', () => {
  assert.equal(keywordKey('  Cafea   Boabe Prăjită​ '), 'cafea boabe prajita');
  assert.equal(keywordKey('rasnita cafea'), keywordKey('râșniță cafea'));
  assert.equal(normalizeKeyword('Râșniță  Cafea'), 'râșniță cafea');
});

test('diacriticCount counts marked letters', () => {
  assert.equal(diacriticCount('râșniță'), 4);
  assert.equal(diacriticCount('rasnita'), 0);
});

test('parseNumber reads the formats SEO tools export', () => {
  const cases = [
    ['1234', 1234],
    ['1,234', 1234],
    ['1.234.567', 1234567],
    ['1.234,5', 1234.5],
    ['1,234.5', 1234.5],
    ['12,5', 12.5],
    ['3.4', 3.4],
    ['12.5%', 12.5],
    ['1K', 1000],
    ['2.5M', 2500000],
    ['1K – 10K', 5500],
    ['100-1000', 550],
    ['<10', 10],
    [' 1 000', 1000],
    ['-3', -3],
    ['', null],
    ['--', null],
    ['n/a', null],
    [null, null],
    [42, 42],
  ];
  for (const [input, expected] of cases) assert.equal(parseNumber(input), expected, `parseNumber(${JSON.stringify(input)})`);
});
