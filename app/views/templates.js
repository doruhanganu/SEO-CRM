// Template catalogue, new documents, and the master draft of each template.
import { h, select, toast } from '../ui/dom.js';
import { link, go } from '../ui/router.js';
import { TEMPLATES, getTemplate } from '../templates/registry.js';

export function render({ store, route }) {
  const [type] = route.params;
  if (type) return master(store, type);
  return catalogue(store, route.query);
}

function catalogue(store, query) {
  const clients = store.state.clients;
  let clientId = query.client || '';
  return h(
    'section',
    h('header.page-head', h('h1', 'Templates'), h('p.muted', 'A new document is a copy of the template\'s master draft.')),
    h('div.toolbar', h('label.inline', 'Client for new documents ', select([{ value: '', label: 'No client' }, ...clients.map((c) => ({ value: c.id, label: c.name }))], clientId, { onchange: (e) => (clientId = e.target.value) }))),
    h(
      'div.cards',
      TEMPLATES.map((t) =>
        h(
          `div.card${t.status === 'planned' ? '.planned' : ''}`,
          h('span.badge', t.category),
          h('h3', t.title),
          h('p.muted', t.description),
          t.status === 'ready'
            ? h(
                'div.actions',
                h('button.primary', { onclick: () => create(store, t, clientId) }, 'New document'),
                h('a.button', { href: link('templates', t.type) }, 'Edit master draft'),
              )
            : h('p.small.muted', 'Planned: see ROADMAP.md'),
        ),
      ),
    ),
  );
}

function create(store, t, clientId) {
  const client = store.get('clients', clientId);
  const masterSettings = store.getMaster(t.type, t.masterDefaults);
  const id = store.create('documents', {
    templateType: t.type,
    clientId: client ? client.id : null,
    title: client ? `${t.title}: ${client.name}` : t.title,
    status: 'draft',
    data: { ...t.createData(masterSettings), settings: masterSettings },
  });
  go('documents', id);
}

function master(store, type) {
  const t = getTemplate(type);
  if (!t || t.status !== 'ready') return h('div.panel', h('h1', 'Template not found'), h('a', { href: link('templates') }, 'Back to templates'));
  const settings = store.getMaster(type, t.masterDefaults);
  const json = h('textarea.code', { rows: 16, spellcheck: 'false' }, JSON.stringify(settings, null, 2));

  return h(
    'section',
    h('header.page-head', h('h1', `${t.title}: master draft`), h('a', { href: link('templates') }, '← Templates')),
    h(
      'div.panel.form',
      h('p.muted', 'New documents start with these settings. Existing documents keep their own copy.'),
      json,
      h(
        'div.actions',
        h(
          'button.primary',
          {
            onclick() {
              let parsed;
              try {
                parsed = JSON.parse(json.value);
              } catch {
                return toast('The master draft is not valid JSON.', 'error');
              }
              if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return toast('The master draft must be a JSON object.', 'error');
              store.saveMaster(type, parsed);
              toast('Master draft saved.');
            },
          },
          'Save master draft',
        ),
        h(
          'button',
          {
            onclick() {
              json.value = JSON.stringify(t.masterDefaults, null, 2);
            },
          },
          'Restore defaults',
        ),
        h('button', { onclick: () => create(store, t, '') }, 'New document from it'),
      ),
    ),
  );
}

