// CSV / TSV decoding and parsing for files exported by SEO tools.
// Handles UTF-8 (with or without BOM) and UTF-16 LE/BE (Keyword Planner exports UTF-16 with tabs),
// quoted fields with embedded delimiters, quotes and newlines, and delimiter detection.

/** Decode raw file bytes into text, detecting the encoding from the BOM or the byte pattern. */
export function decodeBytes(bytes) {
  const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (b[0] === 0xff && b[1] === 0xfe) return new TextDecoder('utf-16le').decode(b.subarray(2));
  if (b[0] === 0xfe && b[1] === 0xff) return new TextDecoder('utf-16be').decode(b.subarray(2));
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return new TextDecoder('utf-8').decode(b.subarray(3));

  // No BOM: UTF-16 text of mostly ASCII has a zero in every other byte.
  const sample = Math.min(b.length, 400);
  let zeroEven = 0;
  let zeroOdd = 0;
  for (let i = 0; i < sample; i += 1) if (b[i] === 0) (i % 2 ? zeroOdd++ : zeroEven++);
  if (sample >= 4 && zeroOdd > sample * 0.3) return new TextDecoder('utf-16le').decode(b);
  if (sample >= 4 && zeroEven > sample * 0.3) return new TextDecoder('utf-16be').decode(b);
  return new TextDecoder('utf-8').decode(b);
}

const CANDIDATES = ['\t', ',', ';', '|'];

/** Pick the delimiter that splits the first lines most consistently. */
export function detectDelimiter(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim() !== '').slice(0, 20);
  let best = ',';
  let bestScore = -1;
  for (const d of CANDIDATES) {
    const counts = lines.map((l) => countOutsideQuotes(l, d));
    const max = Math.max(0, ...counts);
    if (max === 0) continue;
    // Prefer delimiters that appear often and give the same column count on many lines.
    const modeCount = counts.filter((c) => c === max).length;
    const score = modeCount * 10 + max;
    if (score > bestScore) {
      bestScore = score;
      best = d;
    }
  }
  return best;
}

function countOutsideQuotes(line, d) {
  let n = 0;
  let quoted = false;
  for (const ch of line) {
    if (ch === '"') quoted = !quoted;
    else if (ch === d && !quoted) n += 1;
  }
  return n;
}

/** Parse delimited text into an array of rows (arrays of strings). Empty lines are dropped. */
export function parseDelimited(text, delimiter = detectDelimiter(text)) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let i = 0;
  const src = text.charCodeAt(0) === 0xfeff ? text.slice(1) : text;

  while (i < src.length) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        quoted = false;
      } else {
        field += ch;
      }
      i += 1;
      continue;
    }
    if (ch === '"' && field === '') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      row.push(field);
      field = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
    } else {
      field += ch;
    }
    i += 1;
  }
  row.push(field);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

/** Bytes or text in, rows out. */
export function readTable(input) {
  const text = typeof input === 'string' ? input : decodeBytes(input);
  const delimiter = detectDelimiter(text);
  return { delimiter, rows: parseDelimited(text, delimiter) };
}

/** Serialise rows back to CSV (comma, quoted where needed). */
export function toCsv(rows) {
  return rows
    .map((r) =>
      r
        .map((v) => {
          const s = v === null || v === undefined ? '' : String(v);
          return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(','),
    )
    .join('\r\n');
}
