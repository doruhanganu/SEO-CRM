import { h, download, toast } from '../ui/dom.js';
import { demoState } from '../store/seed.js';
import { emptyState } from '../store/schema.js';

export function render({ store, rerender }) {
  const s = store.state;
  const bytes = new Blob([store.exportJson()]).size;

  return h(
    'section',
    h('header.page-head', h('h1', 'Settings')),
    h(
      'div.grid-2',
      h(
        'form.panel.form',
        {
          onsubmit(e) {
            e.preventDefault();
            const d = Object.fromEntries(new FormData(e.target));
            store.updateSettings({ workspaceName: d.workspaceName.trim() || 'My SEO workspace' });
            toast('Settings saved.');
            rerender();
          },
        },
        h('h2', 'Workspace'),
        h('label', h('span', 'Workspace name'), h('input', { name: 'workspaceName', value: s.settings.workspaceName })),
        h('div.actions', h('button.primary', { type: 'submit' }, 'Save')),
      ),
      h(
        'div.panel.form',
        h('h2', 'Data'),
        h('p.muted', `Everything is stored in this browser (about ${Math.ceil(bytes / 1024)} KB). Export a backup before clearing browser data.`),
        h(
          'div.actions',
          h('button', { onclick: () => download(`seo-crm-backup-${new Date().toISOString().slice(0, 10)}.json`, store.exportJson(), 'application/json') }, 'Export backup'),
          h(
            'label.button',
            'Import backup',
            h('input.visually-hidden', {
              type: 'file',
              accept: '.json,application/json',
              async onchange(e) {
                const file = e.target.files[0];
                if (!file) return;
                if (!confirm('Replace all data in this browser with the backup?')) return;
                try {
                  store.importJson(await file.text());
                  toast('Backup restored.');
                  rerender();
                } catch (err) {
                  toast(err.message, 'error');
                }
              },
            }),
          ),
        ),
        h(
          'div.actions',
          h(
            'button',
            {
              onclick() {
                if (!confirm('Replace all data with the demo workspace?')) return;
                store.reset(demoState());
                rerender();
              },
            },
            'Load demo data',
          ),
          h(
            'button.danger',
            {
              onclick() {
                if (!confirm('Delete everything in this workspace? Export a backup first if you need it.')) return;
                store.reset(emptyState());
                rerender();
              },
            },
            'Clear workspace',
          ),
        ),
      ),
    ),
  );
}
