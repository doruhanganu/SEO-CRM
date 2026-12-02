// Documents: working copies created from templates. The list lives here; each template type renders its own editor.
import { h, formatDate, select, toast } from '../ui/dom.js';
import { link, go } from '../ui/router.js';
import { TEMPLATES, getTemplate } from '../templates/registry.js';
import { DOCUMENT_STATUSES } from '../store/schema.js';

export async function render(ctx) {
  const [id] = ctx.route.params;
  if (id) return open(ctx, id);
  return list(ctx);
}

function list({ store, route }) {
  const { documents, clients } = store.state;
  const f = route.query;
  const rows = documents.filter((d) => (!f.client || d.clientId === f.client) && (!f.type || d.templateType === f.type) && (!f.status || d.status === f.status));
  const setQuery = (patch) => {
    const params = new URLSearchParams({ ...f, ...patch });
    for (const [k, v] of [...params]) if (!v) params.delete(k);
    location.hash = link('documents') + (params.toString() ? `?${params}` : '');
  };
  const clientName = (cid) => clients.find((c) => c.id === cid)?.name || '—';

  return h(
    'section',
    h('header.page-head', h('h1', 'Documents'), h('a.button.primary', { href: link('templates') }, 'New document')),
    h(
      'div.toolbar',
      select([{ value: '', label: 'All clients' }, ...clients.map((c) => ({ value: c.id, label: c.name }))], f.client, { onchange: (e) => setQuery({ client: e.target.value }) }),
      select([{ value: '', label: 'All templates' }, ...TEMPLATES.filter((t) => t.status === 'ready').map((t) => ({ value: t.type, label: t.title }))], f.type, {
        onchange: (e) => setQuery({ type: e.target.value }),
      }),
      select([{ value: '', label: 'Any status' }, ...DOCUMENT_STATUSES], f.status, { onchange: (e) => setQuery({ status: e.target.value }) }),
    ),
    rows.length
      ? h(
          'table.data',
          h('thead', h('tr', h('th', 'Title'), h('th', 'Template'), h('th', 'Client'), h('th', 'Status'), h('th', 'Updated'), h('th', ''))),
          h(
            'tbody',
            rows.map((d) =>
              h(
                'tr',
                h('td', h('a', { href: link('documents', d.id) }, d.title)),
                h('td', getTemplate(d.templateType)?.title || d.templateType),
                h('td', clientName(d.clientId)),
                h('td', h(`span.badge.status-${d.status}`, d.status)),
                h('td', formatDate(d.updatedAt)),
                h('td.row-actions', h('button.link', { onclick: () => duplicate(store, d) }, 'Duplicate')),
              ),
            ),
          ),
        )
      : h('p.panel.muted', 'No documents match.'),
  );
}

function duplicate(store, d) {
  const id = store.create('documents', {
    templateType: d.templateType,
    clientId: d.clientId,
    title: `${d.title} (copy)`,
    status: 'draft',
    data: structuredClone(d.data),
  });
  toast('Document duplicated.');
  go('documents', id);
}

async function open(ctx, id) {
  const { store } = ctx;
  const doc = store.get('documents', id);
  if (!doc) return h('div.panel', h('h1', 'Document not found'), h('a', { href: link('documents') }, 'Back to documents'));
  const tpl = getTemplate(doc.templateType);
  if (!tpl || tpl.status !== 'ready') return h('div.panel', h('h1', doc.title), h('p', `The template "${doc.templateType}" is not available in this version.`));

  const header = h(
    'header.page-head.doc-head',
    h('div',
      h('a.muted.small', { href: link('documents') }, '← Documents'),
      h('h1', { contenteditable: 'plaintext-only', spellcheck: 'false', onblur: (e) => rename(e.target) }, doc.title),
    ),
    h(
      'div.doc-meta',
      select([{ value: '', label: 'No client' }, ...store.state.clients.map((c) => ({ value: c.id, label: c.name }))], doc.clientId, {
        'aria-label': 'Client',
        onchange: (e) => store.patch('documents', id, { clientId: e.target.value || null }),
      }),
      select(DOCUMENT_STATUSES, doc.status, { 'aria-label': 'Status', onchange: (e) => store.patch('documents', id, { status: e.target.value }) }),
      h('span.save-state.muted.small', { id: 'save-state' }, `Saved ${formatDate(doc.updatedAt)}`),
      h(
        'button.danger',
        {
          onclick() {
            if (!confirm(`Delete "${doc.title}"? This cannot be undone.`)) return;
            store.remove('documents', id);
            go('documents');
          },
        },
        'Delete',
      ),
    ),
  );

  function rename(el) {
    const title = el.textContent.trim();
    if (!title) el.textContent = store.get('documents', id).title;
    else if (title !== store.get('documents', id).title) store.patch('documents', id, { title });
  }

  const mod = await tpl.view();
  const body = mod.render({ ...ctx, doc, template: tpl });
  return { node: h('section.document', header, body.node ?? body), cleanup: body.cleanup };
}
