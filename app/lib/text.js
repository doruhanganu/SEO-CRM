// Text helpers shared by importers and templates. Pure functions, no DOM.

// Letters that Unicode does not decompose into base letter + combining mark.
const EXTRA_FOLDS = { ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ø: 'o', Ø: 'O', ß: 'ss', æ: 'ae', Æ: 'AE', œ: 'oe', Œ: 'OE' };

/** Remove diacritics: "știință" -> "stiinta", "Şcoală" (cedilla form) -> "Scoala". */
export function foldDiacritics(input) {
  return String(input)
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[łŁđĐøØßæÆœŒ]/g, (ch) => EXTRA_FOLDS[ch]);
}

/** Lowercase, trim, drop zero-width characters, collapse whitespace. Keeps diacritics. */
export function normalizeSpaces(input) {
  return String(input)
    .replace(/[​-‍﻿]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Normalised display form of a keyword: lowercase, single spaces, diacritics kept. */
export function normalizeKeyword(input) {
  return normalizeSpaces(input).toLocaleLowerCase();
}

/** Identity used to merge keyword variants that differ only in case, spacing or diacritics. */
export function keywordKey(input) {
  return foldDiacritics(normalizeKeyword(input));
}

/** Count characters that carry a diacritic, used to prefer the properly spelled variant. */
export function diacriticCount(input) {
  const s = String(input);
  let n = 0;
  for (const ch of s) if (foldDiacritics(ch) !== ch) n += 1;
  return n;
}

/**
 * Parse numbers as they appear in exports from keyword and analytics tools:
 * "1,234", "1.234,5", "12.5%", "1K", "2.5M", "1K – 10K" (range -> midpoint), "<10", "--".
 * Returns null when the cell holds no number.
 */
export function parseNumber(input) {
  if (input === null || input === undefined) return null;
  if (typeof input === 'number') return Number.isFinite(input) ? input : null;
  let s = String(input).replace(/[  \s]/g, '').replace(/^[<>≈~]+/, '');
  if (s === '' || /^[-–—]+$/.test(s)) return null;

  const range = s.split(/[–—]|(?<=\d[KkMm]?)-(?=\d)/);
  if (range.length === 2) {
    const a = parseNumber(range[0]);
    const b = parseNumber(range[1]);
    if (a !== null && b !== null) return (a + b) / 2;
  }

  s = s.replace(/%$/, '');
  let multiplier = 1;
  const suffix = s.match(/[KkMmBb]$/);
  if (suffix) {
    multiplier = { k: 1e3, m: 1e6, b: 1e9 }[suffix[0].toLowerCase()];
    s = s.slice(0, -1);
  }

  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    // The separator that comes last is the decimal one.
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma > -1) {
    s = /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (lastDot > -1 && /^-?\d{1,3}(\.\d{3}){2,}$/.test(s)) {
    s = s.replace(/\./g, '');
  }

  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Number(s) * multiplier;
}
