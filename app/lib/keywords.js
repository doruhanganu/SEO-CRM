// Keyword import: recognise columns in exports from keyword tools, turn rows into keyword records,
// and merge variants of the same keyword (case, spacing, diacritics) into one entry.
import { foldDiacritics, keywordKey, normalizeKeyword, diacriticCount, parseNumber, normalizeSpaces } from './text.js';

/**
 * Known header spellings per field. Headers are compared after lowercasing, folding diacritics and
 * collapsing punctuation, so "Avg. monthly searches" and "avg monthly searches" both match.
 */
export const COLUMN_ALIASES = {
  keyword: ['keyword', 'keywords', 'query', 'queries', 'top queries', 'search term', 'search query', 'term'],
  volume: ['avg monthly searches', 'search volume', 'volume', 'monthly volume', 'avg search volume', 'sv'],
  clicks: ['clicks', 'url clicks'],
  impressions: ['impressions'],
  ctr: ['ctr', 'url ctr', 'click through rate'],
  position: ['position', 'avg position', 'average position', 'pos', 'current position'],
  competition: ['competition', 'competition indexed value', 'keyword difficulty', 'kd', 'difficulty'],
  cpcLow: ['top of page bid low range', 'cpc low'],
  cpcHigh: ['top of page bid high range', 'cpc high'],
  cpc: ['cpc', 'cost per click', 'avg cpc'],
  url: ['url', 'page', 'landing page', 'top pages'],
};

export const NUMERIC_FIELDS = ['volume', 'clicks', 'impressions', 'ctr', 'position', 'competition', 'cpcLow', 'cpcHigh', 'cpc'];

export function normalizeHeader(h) {
  return foldDiacritics(normalizeSpaces(h).toLowerCase())
    .replace(/\(.*?\)/g, (m) => ` ${m.slice(1, -1)} `)
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim();
}

/** Map one header to a field name, or null. Exact alias first, then "starts with" for long headers. */
export function matchHeader(header) {
  const h = normalizeHeader(header);
  if (!h) return null;
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) if (aliases.includes(h)) return field;
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
    if (aliases.some((a) => a.length > 4 && h.startsWith(a))) return field;
  }
  return null;
}

/** Map a header row to { field: columnIndex }. The first column that matches a field wins. */
export function detectColumns(headerRow) {
  const map = {};
  headerRow.forEach((cell, i) => {
    const field = matchHeader(cell);
    if (field && map[field] === undefined) map[field] = i;
  });
  // Keyword Planner's "Competition (indexed value)" is numeric; plain "Competition" is Low/Medium/High.
  return map;
}

/**
 * Exports often start with title lines ("Keyword Stats 2026-01-01", "All locations").
 * The header row is the first of the first 15 rows with a keyword column and the most recognised fields.
 */
export function findHeaderRow(rows) {
  let bestIndex = -1;
  let bestScore = 0;
  rows.slice(0, 15).forEach((row, i) => {
    const cols = detectColumns(row);
    if (cols.keyword === undefined) return;
    const score = Object.keys(cols).length;
    if (score > bestScore) {
      bestScore = score;
      bestIndex = i;
    }
  });
  return bestIndex;
}

/** Guess which tool produced the file from the columns it has. */
export function detectSource(columns) {
  if (columns.clicks !== undefined && columns.impressions !== undefined) return 'search-console';
  if (columns.cpcLow !== undefined || columns.cpcHigh !== undefined) return 'keyword-planner';
  if (columns.volume !== undefined) return 'keyword-tool';
  return 'generic';
}

/**
 * Turn parsed rows into keyword records.
 * @returns {{ source: string, columns: object, headerIndex: number, records: object[], skipped: number }}
 */
export function extractKeywords(rows, { columns: forcedColumns, source: forcedSource } = {}) {
  const headerIndex = forcedColumns ? -1 : findHeaderRow(rows);
  if (!forcedColumns && headerIndex === -1) {
    return { source: 'unknown', columns: {}, headerIndex: -1, records: [], skipped: rows.length };
  }
  const columns = forcedColumns || detectColumns(rows[headerIndex]);
  const source = forcedSource || detectSource(columns);
  const records = [];
  let skipped = 0;

  for (const row of rows.slice(headerIndex + 1)) {
    const raw = row[columns.keyword];
    const keyword = raw === undefined ? '' : normalizeKeyword(raw);
    if (!keyword || /^total\b/.test(keyword)) {
      skipped += 1;
      continue;
    }
    const rec = { keyword, sources: [source] };
    for (const field of NUMERIC_FIELDS) {
      if (columns[field] === undefined) continue;
      const cell = row[columns[field]];
      if (field === 'competition') {
        const level = String(cell ?? '').trim().toLowerCase();
        if (['low', 'medium', 'high'].includes(level)) {
          rec.competitionLevel = level;
          continue;
        }
      }
      const n = parseNumber(cell);
      if (n !== null) rec[field] = n;
    }
    if (columns.url !== undefined && row[columns.url]) rec.url = normalizeSpaces(row[columns.url]);
    records.push(rec);
  }
  return { source, columns, headerIndex, records, skipped };
}

/**
 * Merge keyword records that share a keywordKey (same words ignoring case, spacing and diacritics).
 *
 * - Display form: the variant with the most diacritics (the correctly spelled one), then the highest volume.
 * - volume: "max" (default; tools often report each spelling with the same estimate) or "sum".
 * - clicks and impressions are summed (Search Console counts each query separately).
 * - position: impressions-weighted average when impressions are known, otherwise the best (lowest).
 * - ctr is recomputed from clicks / impressions when both are known.
 * - Every original spelling is kept in `variants`.
 */
export function mergeKeywords(records, { volumeStrategy = 'max' } = {}) {
  const groups = new Map();
  for (const rec of records) {
    const key = keywordKey(rec.keyword);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(rec);
  }

  const merged = [];
  for (const [key, group] of groups) {
    const display = [...group].sort(
      (a, b) => diacriticCount(b.keyword) - diacriticCount(a.keyword) || (b.volume ?? 0) - (a.volume ?? 0),
    )[0].keyword;
    const out = { key, keyword: display, variants: [...new Set(group.map((r) => r.keyword))] };
    out.sources = [...new Set(group.flatMap((r) => r.sources || []))];

    const vols = group.map((r) => r.volume).filter((v) => v !== undefined);
    if (vols.length) out.volume = volumeStrategy === 'sum' ? vols.reduce((a, b) => a + b, 0) : Math.max(...vols);

    for (const f of ['clicks', 'impressions']) {
      const vals = group.map((r) => r[f]).filter((v) => v !== undefined);
      if (vals.length) out[f] = vals.reduce((a, b) => a + b, 0);
    }

    const withPos = group.filter((r) => r.position !== undefined);
    if (withPos.length) {
      const weight = withPos.reduce((s, r) => s + (r.impressions ?? 0), 0);
      out.position =
        weight > 0
          ? round(withPos.reduce((s, r) => s + r.position * (r.impressions ?? 0), 0) / weight, 2)
          : Math.min(...withPos.map((r) => r.position));
    }

    if (out.clicks !== undefined && out.impressions) out.ctr = round((out.clicks / out.impressions) * 100, 2);
    else {
      const ctrs = group.map((r) => r.ctr).filter((v) => v !== undefined);
      if (ctrs.length) out.ctr = Math.max(...ctrs);
    }

    for (const f of ['competition', 'cpcLow', 'cpcHigh', 'cpc']) {
      const vals = group.map((r) => r[f]).filter((v) => v !== undefined);
      if (vals.length) out[f] = Math.max(...vals);
    }
    const level = group.map((r) => r.competitionLevel).find(Boolean);
    if (level) out.competitionLevel = level;
    const url = group.map((r) => r.url).find(Boolean);
    if (url) out.url = url;

    merged.push(out);
  }
  return merged;
}

/**
 * Combine an existing keyword list with newly imported records, e.g. Keyword Planner volumes
 * followed by Search Console clicks. Fields from the new import fill in or replace per field.
 */
export function combineLists(existing, incoming, options) {
  const byKey = new Map(existing.map((k) => [k.key ?? keywordKey(k.keyword), { ...k }]));
  for (const rec of mergeKeywords(incoming, options)) {
    const prev = byKey.get(rec.key);
    if (!prev) {
      byKey.set(rec.key, rec);
      continue;
    }
    const next = { ...prev, ...rec };
    next.variants = [...new Set([...(prev.variants || []), ...(rec.variants || [])])];
    next.sources = [...new Set([...(prev.sources || []), ...(rec.sources || [])])];
    next.keyword = diacriticCount(rec.keyword) > diacriticCount(prev.keyword) ? rec.keyword : prev.keyword;
    // Keep user-entered fields from the existing row.
    for (const f of ['intent', 'cluster', 'priority', 'note', 'targetUrl']) if (prev[f] !== undefined) next[f] = prev[f];
    byKey.set(rec.key, next);
  }
  return [...byKey.values()];
}

function round(n, digits) {
  const p = 10 ** digits;
  return Math.round(n * p) / p;
}
