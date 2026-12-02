import { h, formatDate } from '../ui/dom.js';
import { link } from '../ui/router.js';
import { getTemplate } from '../templates/registry.js';

const ENTITY_LINK = { clients: 'clients', library: 'library', documents: 'documents', masters: 'templates' };

export function render({ store }) {
  const s = store.state;
  const open = s.documents.filter((d) => d.status !== 'done');
  const clientName = (id) => s.clients.find((c) => c.id === id)?.name || 'No client';

  return h(
    'section',
    h('header.page-head', h('h1', 'Dashboard'), h('p.muted', 'Your clients, open documents and recent changes.')),
    h(
      'div.stats',
      stat('Clients', s.clients.length, link('clients')),
      stat('Open documents', open.length, link('documents')),
      stat('Library entries', s.library.length, link('library')),
    ),
    h(
      'div.grid-2',
      h(
        'div.panel',
        h('h2', 'Open documents'),
        open.length
          ? h(
              'ul.list',
              open.slice(0, 8).map((d) =>
                h(
                  'li',
                  h('a', { href: link('documents', d.id) }, d.title),
                  h('span.muted', ` · ${getTemplate(d.templateType)?.title || d.templateType} · ${clientName(d.clientId)}`),
                  h(`span.badge.status-${d.status}`, d.status),
                ),
              ),
            )
          : h('p.muted', 'Nothing open. ', h('a', { href: link('templates') }, 'Start a document from a template.')),
      ),
      h(
        'div.panel',
        h('h2', 'Recent activity'),
        s.activity.length
          ? h(
              'ul.list.activity',
              s.activity.slice(0, 10).map((a) =>
                h(
                  'li',
                  h('span.muted', formatDate(a.at) + ' '),
                  `${a.action} `,
                  ENTITY_LINK[a.entity] && a.action !== 'deleted'
                    ? h('a', { href: link(ENTITY_LINK[a.entity], a.id) }, a.label || a.id)
                    : h('span', a.label || a.id),
                ),
              ),
            )
          : h('p.muted', 'No activity yet.'),
      ),
    ),
  );
}

function stat(label, value, href) {
  return h('a.stat', { href }, h('span.stat-value', String(value)), h('span.stat-label', label));
}
