// Keyword research document: import exports, merge variants, classify and prioritise keywords.
import { h, clear, select, formatNumber, formatDate, debounce, download, toast } from '../ui/dom.js';
import { readTable, toCsv } from '../lib/csv.js';
import { extractKeywords, combineLists } from '../lib/keywords.js';
import { filterKeywords, sortBy, summarize } from '../lib/table.js';
import { nowIso } from '../lib/ids.js';

const PAGE = 300;
const SOURCE_LABEL = {
  'keyword-planner': 'Keyword Planner',
  'search-console': 'Search Console',
  'keyword-tool': 'Keyword tool',
  generic: 'Keyword list',
};

const COLUMNS = [
  { field: 'keyword', label: 'Keyword' },
  { field: 'volume', label: 'Volume', num: true },
  { field: 'clicks', label: 'Clicks', num: true },
  { field: 'impressions', label: 'Impr.', num: true },
  { field: 'ctr', label: 'CTR %', num: true, digits: 2 },
  { field: 'position', label: 'Pos.', num: true, digits: 1 },
  { field: 'competitionLevel', label: 'Comp.' },
  { field: 'intent', label: 'Intent', edit: 'intent' },
  { field: 'cluster', label: 'Cluster', edit: 'text' },
  { field: 'priority', label: 'Priority', edit: 'priority' },
  { field: 'note', label: 'Note', edit: 'text' },
];

export function render({ store, doc }) {
  // Work on a copy; autosave writes it back.
  const data = structuredClone(doc.data || {});
  data.keywords ||= [];
  data.imports ||= [];
  const settings = { volumeStrategy: 'max', intents: [], priorities: [], quickWinPositions: [4, 20], ...(data.settings || {}) };
  const view = { filters: {}, sort: { field: 'volume', dir: 'desc' }, limit: PAGE, quickWins: false };

  const saveState = () => document.getElementById('save-state');
  const save = debounce(() => {
    try {
      store.patch('documents', doc.id, { data: structuredClone(data) }, { quiet: true });
      const el = saveState();
      if (el) el.textContent = `Saved ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`;
    } catch (err) {
      toast(err.message, 'error');
    }
  }, 600);
  const changed = () => {
    const el = saveState();
    if (el) el.textContent = 'Saving…';
    save();
  };

  const importLog = h('ul.list.import-log');
  const summarySlot = h('div.summary-slot');
  const updateSummary = () => clear(summarySlot).append(renderSummary());
  const tableWrap = h('div.table-wrap');
  const clusterList = h('datalist#cluster-options');

  // ---------- import
  async function importFiles(files) {
    for (const file of files) {
      try {
        const { rows } = readTable(new Uint8Array(await file.arrayBuffer()));
        const result = extractKeywords(rows);
        if (!result.records.length) {
          toast(`${file.name}: no keyword column found.`, 'error');
          continue;
        }
        const before = data.keywords.length;
        data.keywords = combineLists(data.keywords, result.records, { volumeStrategy: settings.volumeStrategy });
        data.imports.unshift({
          at: nowIso(),
          fileName: file.name,
          source: result.source,
          rows: result.records.length,
          added: data.keywords.length - before,
        });
        toast(`${file.name}: ${result.records.length} rows from ${SOURCE_LABEL[result.source] || result.source}, ${data.keywords.length - before} new keywords.`);
      } catch (err) {
        console.error(err);
        toast(`${file.name}: ${err.message}`, 'error');
      }
    }
    changed();
    refresh();
  }

  const fileInput = h('input.visually-hidden', { type: 'file', multiple: true, accept: '.csv,.tsv,.txt', onchange: (e) => importFiles([...e.target.files]).then(() => (e.target.value = '')) });
  const dropZone = h(
    'label.dropzone',
    {
      ondragover: (e) => {
        e.preventDefault();
        dropZone.classList.add('over');
      },
      ondragleave: () => dropZone.classList.remove('over'),
      ondrop: (e) => {
        e.preventDefault();
        dropZone.classList.remove('over');
        importFiles([...e.dataTransfer.files]);
      },
    },
    fileInput,
    h('strong', 'Import CSV or TSV'),
    h('span.muted', ' Drop files here or click. Keyword ideas with volumes, search queries with clicks and positions, or any list with a keyword column.'),
  );

  // ---------- filters
  const setFilter = (k, v) => {
    view.filters[k] = v;
    view.limit = PAGE;
    renderTable();
  };
  const filterBar = () =>
    h(
      'div.toolbar',
      h('input', { type: 'search', placeholder: 'Filter keywords (use -word to exclude)', value: view.filters.text || '', oninput: debounce((e) => setFilter('text', e.target.value), 200) }),
      h('input.narrow', { type: 'number', min: 0, placeholder: 'Min volume', value: view.filters.minVolume ?? '', onchange: (e) => setFilter('minVolume', e.target.value === '' ? undefined : Number(e.target.value)) }),
      select([{ value: '', label: 'Any intent' }, { value: '(none)', label: 'No intent' }, ...settings.intents], view.filters.intent, { onchange: (e) => setFilter('intent', e.target.value) }),
      select([{ value: '', label: 'Any priority' }, { value: '(none)', label: 'No priority' }, ...settings.priorities], view.filters.priority, { onchange: (e) => setFilter('priority', e.target.value) }),
      select([{ value: '', label: 'Any cluster' }, { value: '(none)', label: 'No cluster' }, ...clusters()], view.filters.cluster, { onchange: (e) => setFilter('cluster', e.target.value) }),
      h(
        'label.inline',
        h('input', { type: 'checkbox', checked: view.quickWins, onchange: (e) => ((view.quickWins = e.target.checked), renderTable()) }),
        ` Quick wins (pos. ${settings.quickWinPositions[0]}–${settings.quickWinPositions[1]})`,
      ),
    );

  function clusters() {
    return [...new Set(data.keywords.map((k) => k.cluster).filter(Boolean))].sort();
  }

  function visibleRows() {
    const f = { ...view.filters, positionRange: view.quickWins ? settings.quickWinPositions : undefined };
    return sortBy(filterKeywords(data.keywords, f), view.sort.field, view.sort.dir);
  }

  // ---------- bulk actions on the filtered rows
  function bulkBar(rows) {
    const apply = (field, value) => {
      const keys = new Set(rows.map((r) => r.key));
      for (const k of data.keywords) if (keys.has(k.key)) value === '' ? delete k[field] : (k[field] = value);
      changed();
      refresh();
    };
    return h(
      'div.toolbar.bulk',
      h('span.muted', `Apply to the ${formatNumber(rows.length)} filtered keywords: `),
      select([{ value: '__', label: 'Set intent…' }, { value: '', label: '(clear)' }, ...settings.intents], '__', { onchange: (e) => e.target.value !== '__' && apply('intent', e.target.value) }),
      select([{ value: '__', label: 'Set priority…' }, { value: '', label: '(clear)' }, ...settings.priorities], '__', { onchange: (e) => e.target.value !== '__' && apply('priority', e.target.value) }),
      h('button', {
        onclick() {
          const name = prompt('Cluster name for the filtered keywords (empty clears it):');
          if (name !== null) apply('cluster', name.trim());
        },
      }, 'Set cluster…'),
      h('button.danger', {
        disabled: rows.length === 0,
        onclick() {
          if (!confirm(`Remove ${rows.length} keywords from this document?`)) return;
          const keys = new Set(rows.map((r) => r.key));
          data.keywords = data.keywords.filter((k) => !keys.has(k.key));
          changed();
          refresh();
        },
      }, 'Remove'),
      h('button', { onclick: () => exportCsv(rows) }, 'Export CSV'),
    );
  }

  function exportCsv(rows) {
    const fields = COLUMNS.map((c) => c.field);
    const csv = toCsv([[...COLUMNS.map((c) => c.label), 'Variants', 'Sources'], ...rows.map((r) => [...fields.map((f) => r[f] ?? ''), (r.variants || []).join(' | '), (r.sources || []).join(' | ')])]);
    download(`${doc.title.replace(/[^\w-]+/g, '-').toLowerCase()}.csv`, '﻿' + csv, 'text/csv');
  }

  // ---------- table
  function cell(row, col) {
    if (col.field === 'keyword') {
      const extra = (row.variants || []).length > 1 ? h('span.variants', { title: row.variants.join('\n') }, ` +${row.variants.length - 1}`) : null;
      return h('td.kw', row.keyword, extra);
    }
    if (!col.edit) return h(col.num ? 'td.num' : 'td', col.num ? formatNumber(row[col.field], col.digits ?? 0) : row[col.field] ?? '');
    const set = (v) => {
      v === '' ? delete row[col.field] : (row[col.field] = v);
      changed();
      updateSummary();
    };
    if (col.edit === 'intent' || col.edit === 'priority') {
      const options = col.edit === 'intent' ? settings.intents : settings.priorities;
      return h('td', select([{ value: '', label: '—' }, ...options], row[col.field], { onchange: (e) => set(e.target.value) }));
    }
    return h('td', h('input.cell', { value: row[col.field] || '', list: col.field === 'cluster' ? 'cluster-options' : undefined, onchange: (e) => set(e.target.value.trim()) }));
  }

  function renderSummary() {
    const s = summarize(data.keywords);
    return h(
      'p.summary',
      `${formatNumber(s.count)} keywords · total volume ${formatNumber(s.volume)} · ${formatNumber(s.clicks)} clicks · ${s.clusters} clusters · ${formatNumber(s.withoutIntent)} without intent`,
    );
  }

  function renderTable() {
    const rows = visibleRows();
    clear(clusterList).append(...clusters().map((c) => h('option', { value: c })));
    const head = h(
      'tr',
      COLUMNS.map((c) =>
        h(
          `th${c.num ? '.num' : ''}.sortable`,
          {
            'aria-sort': view.sort.field === c.field ? (view.sort.dir === 'asc' ? 'ascending' : 'descending') : 'none',
            onclick() {
              view.sort = { field: c.field, dir: view.sort.field === c.field && view.sort.dir === 'desc' ? 'asc' : c.num ? 'desc' : 'asc' };
              renderTable();
            },
          },
          c.label,
          view.sort.field === c.field ? (view.sort.dir === 'asc' ? ' ▲' : ' ▼') : '',
        ),
      ),
    );
    clear(tableWrap).append(
      bulkBar(rows),
      data.keywords.length
        ? h('table.data.keywords', h('thead', head), h('tbody', rows.slice(0, view.limit).map((r) => h('tr', COLUMNS.map((c) => cell(r, c))))))
        : h('p.panel.muted', 'No keywords yet. Import a file above, or try samples/keyword-ideas-sample.csv from the repository.'),
      rows.length > view.limit
        ? h('button.more', { onclick: () => ((view.limit += PAGE), renderTable()) }, `Show more (${formatNumber(rows.length - view.limit)} hidden)`)
        : null,
    );
  }

  function renderImports() {
    clear(importLog).append(
      ...data.imports.slice(0, 6).map((i) =>
        h('li', h('span.muted', formatDate(i.at) + ' · '), i.fileName, h('span.muted', ` · ${SOURCE_LABEL[i.source] || i.source} · ${i.rows} rows${i.added !== undefined ? `, ${i.added} new` : ''}`)),
      ),
    );
  }

  const filtersSlot = h('div');
  function refresh() {
    clear(filtersSlot).append(filterBar());
    updateSummary();
    renderImports();
    renderTable();
  }

  const node = h(
    'div.kr',
    h('div.grid-2', h('div.panel', dropZone), h('div.panel', h('h2', 'Imports'), importLog)),
    h('div.panel', summarySlot, filtersSlot, clusterList, tableWrap),
  );
  refresh();

  return { node, cleanup: () => save.flush() };
}
