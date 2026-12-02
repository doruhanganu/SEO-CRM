import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeBytes, detectDelimiter, parseDelimited, readTable, toCsv } from '../app/lib/csv.js';

function utf16le(text, bom = true) {
  const buf = Buffer.from(text, 'utf16le');
  return new Uint8Array(bom ? Buffer.concat([Buffer.from([0xff, 0xfe]), buf]) : buf);
}

test('decodes UTF-8 with and without BOM', () => {
  assert.equal(decodeBytes(new Uint8Array(Buffer.from('﻿cafea prăjită', 'utf8'))), 'cafea prăjită');
  assert.equal(decodeBytes(new Uint8Array(Buffer.from('cafea prăjită', 'utf8'))), 'cafea prăjită');
});

test('decodes UTF-16 LE with BOM and without BOM', () => {
  assert.equal(decodeBytes(utf16le('Keyword\tVolume\nrâșniță\t10')), 'Keyword\tVolume\nrâșniță\t10');
  assert.equal(decodeBytes(utf16le('Keyword\tVolume\nabc\t10', false)), 'Keyword\tVolume\nabc\t10');
});

test('detects tab, comma and semicolon delimiters', () => {
  assert.equal(detectDelimiter('a\tb\tc\n1\t2\t3'), '\t');
  assert.equal(detectDelimiter('a,b,c\n1,2,3'), ',');
  assert.equal(detectDelimiter('a;b;c\n"1,5";2;3'), ';');
  // Title lines without delimiters before the header do not confuse detection.
  assert.equal(detectDelimiter('Keyword Stats\nAll locations\nKeyword\tVolume\nx\t1\ny\t2'), '\t');
});

test('parses quoted fields with delimiters, quotes and newlines', () => {
  const rows = parseDelimited('name,note\n"a, b","say ""hi"""\n"multi\nline",x\r\n\r\nlast,row', ',');
  assert.deepEqual(rows, [
    ['name', 'note'],
    ['a, b', 'say "hi"'],
    ['multi\nline', 'x'],
    ['last', 'row'],
  ]);
});

test('readTable goes from bytes to rows', () => {
  const { delimiter, rows } = readTable(utf16le('Keyword\tAvg. monthly searches\nrâșniță cafea\t1300\n'));
  assert.equal(delimiter, '\t');
  assert.deepEqual(rows, [['Keyword', 'Avg. monthly searches'], ['râșniță cafea', '1300']]);
});

test('toCsv quotes only where needed and round-trips', () => {
  const rows = [['a', 'b, c', 'say "hi"'], ['1', '', 'x\ny']];
  const csv = toCsv(rows);
  assert.equal(csv, 'a,"b, c","say ""hi"""\r\n1,,"x\ny"');
  assert.deepEqual(parseDelimited(csv, ','), rows);
});
