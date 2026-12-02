// Library: SOPs, processes and policies the team follows. Plain text bodies for now (see ROADMAP: rich text, versions).
import { h, formatDate, select, toast } from '../ui/dom.js';
import { link, go } from '../ui/router.js';
import { LIBRARY_KINDS } from '../store/schema.js';
import { keywordKey } from '../lib/text.js';

const KIND_LABEL = { sop: 'SOP', process: 'Process', policy: 'Policy' };

export function render({ store, route }) {
  const [id] = route.params;
  if (id === 'new') return editor(store, null, route.query.kind);
  if (id) {
    const item = store.get('library', id);
    return item ? editor(store, item) : h('div.panel', h('h1', 'Entry not found'), h('a', { href: link('library') }, 'Back to library'));
  }
  return list(store, route.query);
}

function list(store, query) {
  const kind = query.kind || '';
  const q = query.q || '';
  const qKey = keywordKey(q);
  const items = store.state.library.filter(
    (i) => (!kind || i.kind === kind) && (!qKey || keywordKey(`${i.title} ${i.summary} ${(i.tags || []).join(' ')} ${i.body}`).includes(qKey)),
  );
  const setQuery = (patch) => {
    const params = new URLSearchParams({ ...query, ...patch });
    for (const [k, v] of [...params]) if (!v) params.delete(k);
    location.hash = link('library') + (params.toString() ? `?${params}` : '');
  };

  return h(
    'section',
    h('header.page-head', h('h1', 'Library'), h('a.button.primary', { href: link('library', 'new') + (kind ? `?kind=${kind}` : '') }, 'New entry')),
    h(
      'div.toolbar',
      h('input', { type: 'search', placeholder: 'Search titles, tags and text', value: q, onchange: (e) => setQuery({ q: e.target.value }) }),
      select([{ value: '', label: 'All kinds' }, ...LIBRARY_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] }))], kind, {
        onchange: (e) => setQuery({ kind: e.target.value }),
      }),
    ),
    items.length
      ? h(
          'div.cards',
          items.map((i) =>
            h(
              'a.card',
              { href: link('library', i.id) },
              h('span.badge', KIND_LABEL[i.kind] || i.kind),
              h('h3', i.title),
              h('p.muted', i.summary || ''),
              h('p.tags', (i.tags || []).map((t) => h('span.tag', t))),
              h('p.muted.small', `Updated ${formatDate(i.updatedAt)}`),
            ),
          ),
        )
      : h('p.panel.muted', 'No entries match.'),
  );
}

function editor(store, item, kind = 'sop') {
  const form = h(
    'form.panel.form',
    {
      onsubmit(e) {
        e.preventDefault();
        const d = Object.fromEntries(new FormData(form));
        const data = {
          kind: d.kind,
          title: d.title.trim(),
          summary: d.summary.trim(),
          tags: d.tags.split(',').map((t) => t.trim()).filter(Boolean),
          body: d.body,
        };
        if (!data.title) return toast('An entry needs a title.', 'error');
        if (item) {
          store.patch('library', item.id, data);
          toast('Saved.');
        } else {
          go('library', store.create('library', data));
        }
      },
    },
    h('label', h('span', 'Kind'), select(LIBRARY_KINDS.map((k) => ({ value: k, label: KIND_LABEL[k] })), item?.kind || kind, { name: 'kind' })),
    h('label', h('span', 'Title'), h('input', { name: 'title', required: true, value: item?.title || '' })),
    h('label', h('span', 'Summary'), h('input', { name: 'summary', value: item?.summary || '' })),
    h('label', h('span', 'Tags (comma separated)'), h('input', { name: 'tags', value: (item?.tags || []).join(', ') })),
    h('label', h('span', 'Steps and text'), h('textarea.body', { name: 'body', rows: 14 }, item?.body || '')),
    h(
      'div.actions',
      h('button.primary', { type: 'submit' }, item ? 'Save' : 'Create'),
      item &&
        h(
          'button.danger',
          {
            type: 'button',
            onclick() {
              if (!confirm(`Delete "${item.title}"?`)) return;
              store.remove('library', item.id);
              go('library');
            },
          },
          'Delete',
        ),
    ),
  );
  return h('section', h('header.page-head', h('h1', item ? item.title : 'New library entry'), h('a', { href: link('library') }, '← Library')), form);
}
