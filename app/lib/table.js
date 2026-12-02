// Filtering and sorting for data tables. Pure functions so they can be tested without a browser.
import { keywordKey } from './text.js';

/** Stable sort by one field. Empty values always go last, whatever the direction. */
export function sortBy(rows, field, direction = 'asc') {
  const dir = direction === 'desc' ? -1 : 1;
  return rows
    .map((row, i) => ({ row, i }))
    .sort((a, b) => {
      const x = a.row[field];
      const y = b.row[field];
      const xe = x === undefined || x === null || x === '';
      const ye = y === undefined || y === null || y === '';
      if (xe || ye) return xe === ye ? a.i - b.i : xe ? 1 : -1;
      const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: 'base' });
      return c * dir || a.i - b.i;
    })
    .map((x) => x.row);
}

/**
 * Filter keyword rows.
 * @param {object} f { text, minVolume, maxVolume, intent, cluster, priority, positionRange: [min, max], source }
 * Text matches ignore case and diacritics; "-word" excludes rows containing the word.
 */
export function filterKeywords(rows, f = {}) {
  const terms = keywordKey(f.text || '').split(' ').filter(Boolean);
  const include = terms.filter((t) => !t.startsWith('-'));
  const exclude = terms.filter((t) => t.startsWith('-') && t.length > 1).map((t) => t.slice(1));
  return rows.filter((r) => {
    const k = r.key ?? keywordKey(r.keyword);
    if (include.some((t) => !k.includes(t))) return false;
    if (exclude.some((t) => k.includes(t))) return false;
    if (isNum(f.minVolume) && !((r.volume ?? -1) >= f.minVolume)) return false;
    if (isNum(f.maxVolume) && !((r.volume ?? Infinity) <= f.maxVolume)) return false;
    if (f.intent && (f.intent === '(none)' ? r.intent : r.intent !== f.intent)) return false;
    if (f.cluster && (f.cluster === '(none)' ? r.cluster : r.cluster !== f.cluster)) return false;
    if (f.priority && (f.priority === '(none)' ? r.priority : r.priority !== f.priority)) return false;
    if (f.source && !(r.sources || []).includes(f.source)) return false;
    if (f.positionRange) {
      const [min, max] = f.positionRange;
      if (r.position === undefined || r.position < min || r.position > max) return false;
    }
    return true;
  });
}

/** Totals for the summary line above a keyword table. */
export function summarize(rows) {
  const sum = (f) => rows.reduce((s, r) => s + (r[f] ?? 0), 0);
  return {
    count: rows.length,
    volume: sum('volume'),
    clicks: sum('clicks'),
    impressions: sum('impressions'),
    clusters: new Set(rows.map((r) => r.cluster).filter(Boolean)).size,
    withoutIntent: rows.filter((r) => !r.intent).length,
  };
}

function isNum(v) {
  return typeof v === 'number' && Number.isFinite(v);
}
