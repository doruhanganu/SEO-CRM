import { h, formatDate, toast } from '../ui/dom.js';
import { link, go } from '../ui/router.js';
import { getTemplate } from '../templates/registry.js';

const FIELDS = [
  ['name', 'Name', 'text', true],
  ['domain', 'Domain', 'text', false],
  ['industry', 'Industry', 'text', false],
  ['notes', 'Notes', 'textarea', false],
];

export function render({ store, route }) {
  const [id] = route.params;
  if (id === 'new') return editor(store, null);
  if (id) {
    const client = store.get('clients', id);
    return client ? detail(store, client) : h('div.panel', h('h1', 'Client not found'), h('a', { href: link('clients') }, 'Back to clients'));
  }
  return list(store);
}

function list(store) {
  const { clients, documents } = store.state;
  return h(
    'section',
    h('header.page-head', h('h1', 'Clients'), h('a.button.primary', { href: link('clients', 'new') }, 'New client')),
    clients.length
      ? h(
          'table.data',
          h('thead', h('tr', h('th', 'Name'), h('th', 'Domain'), h('th', 'Industry'), h('th.num', 'Documents'), h('th', 'Updated'))),
          h(
            'tbody',
            clients.map((c) =>
              h(
                'tr',
                h('td', h('a', { href: link('clients', c.id) }, c.name)),
                h('td', c.domain || ''),
                h('td', c.industry || ''),
                h('td.num', String(documents.filter((d) => d.clientId === c.id).length)),
                h('td', formatDate(c.updatedAt)),
              ),
            ),
          ),
        )
      : h('p.panel.muted', 'No clients yet.'),
  );
}

function detail(store, client) {
  const docs = store.state.documents.filter((d) => d.clientId === client.id);
  return h(
    'section',
    h('header.page-head', h('h1', client.name), h('p.muted', client.domain || 'No domain')),
    h('div.grid-2', editor(store, client), h(
      'div.panel',
      h('h2', 'Documents'),
      docs.length
        ? h('ul.list', docs.map((d) => h('li', h('a', { href: link('documents', d.id) }, d.title), h('span.muted', ` · ${getTemplate(d.templateType)?.title || d.templateType}`))))
        : h('p.muted', 'No documents for this client yet.'),
      h('a.button', { href: link('templates') + `?client=${encodeURIComponent(client.id)}` }, 'New document'),
    )),
  );
}

function editor(store, client) {
  const form = h(
    'form.panel.form',
    {
      onsubmit(e) {
        e.preventDefault();
        const data = Object.fromEntries(new FormData(form));
        data.name = data.name.trim();
        data.domain = cleanDomain(data.domain);
        if (!data.name) return toast('A client needs a name.', 'error');
        if (client) {
          store.patch('clients', client.id, data);
          toast('Client saved.');
        } else {
          const id = store.create('clients', data);
          go('clients', id);
        }
      },
    },
    h('h2', client ? 'Details' : 'New client'),
    FIELDS.map(([name, label, type, required]) =>
      h(
        'label',
        h('span', label),
        type === 'textarea'
          ? h('textarea', { name, rows: 4 }, client?.[name] || '')
          : h('input', { name, type, required, value: client?.[name] || '', placeholder: name === 'domain' ? 'example.com' : '' }),
      ),
    ),
    h(
      'div.actions',
      h('button.primary', { type: 'submit' }, client ? 'Save' : 'Create client'),
      client &&
        h(
          'button.danger',
          {
            type: 'button',
            onclick() {
              if (!confirm(`Delete ${client.name}? Its documents are kept without a client.`)) return;
              store.remove('clients', client.id);
              go('clients');
            },
          },
          'Delete',
        ),
    ),
  );
  return client ? form : h('section', h('header.page-head', h('h1', 'New client')), form);
}

/** "https://www.Example.com/path" -> "www.example.com" */
export function cleanDomain(input) {
  const s = String(input || '').trim().toLowerCase();
  if (!s) return '';
  return s.replace(/^[a-z]+:\/\//, '').replace(/[/?#].*$/, '');
}
