// App entry: creates the store, renders the shell and routes between views.
import { createStore, MemoryStorage, StoreError } from './store/store.js';
import { demoState } from './store/seed.js';
import { h, clear, toast } from './ui/dom.js';
import { parseHash, link } from './ui/router.js';
import * as dashboard from './views/dashboard.js';
import * as clients from './views/clients.js';
import * as library from './views/library.js';
import * as documents from './views/documents.js';
import * as templates from './views/templates.js';
import * as settings from './views/settings.js';

const views = { dashboard, clients, library, documents, templates, settings };
const nav = [
  ['dashboard', 'Dashboard'],
  ['clients', 'Clients'],
  ['documents', 'Documents'],
  ['templates', 'Templates'],
  ['library', 'Library'],
  ['settings', 'Settings'],
];

function openStore() {
  let storage;
  try {
    storage = window.localStorage;
    storage.setItem('seo-crm:probe', '1');
    storage.removeItem('seo-crm:probe');
  } catch {
    storage = new MemoryStorage();
    queueMicrotask(() => toast('Browser storage is not available: changes will be lost when the tab closes.', 'error'));
  }
  const firstRun = storage.getItem('seo-crm:state') === null;
  const store = createStore(storage);
  if (firstRun) store.reset(demoState());
  return store;
}

const root = document.getElementById('app');
let store;
try {
  store = openStore();
} catch (err) {
  clear(root).append(
    h('main.fatal', h('h1', 'SEO CRM cannot open its data'), h('p', err.message), h('p', 'Open Settings in a new tab after clearing site data, or restore a backup.')),
  );
  throw err;
}

const shell = h(
  'div.shell',
  h('aside.sidebar', h('a.brand', { href: link('dashboard') }, h('span.logo', 'S'), h('span.brand-name', store.state.settings.workspaceName)), h('nav', nav.map(([name, label]) => h('a.nav-link', { href: link(name), dataset: { name } }, label))), h('p.local-note', 'Local only: data stays in this browser.')),
  h('main#view', { tabindex: '-1' }),
);
clear(root).append(shell);

let cleanup = null;

async function render() {
  const route = parseHash(location.hash);
  const view = views[route.name] || dashboard;
  for (const a of shell.querySelectorAll('.nav-link')) a.classList.toggle('active', a.dataset.name === route.name);
  shell.querySelector('.brand-name').textContent = store.state.settings.workspaceName;
  if (typeof cleanup === 'function') cleanup();
  cleanup = null;
  const container = clear(shell.querySelector('#view'));
  try {
    const result = await view.render({ store, route, rerender: render });
    const node = result?.node ?? result;
    cleanup = result?.cleanup ?? null;
    container.append(node);
    document.title = `${container.querySelector('h1')?.textContent || 'SEO CRM'} · SEO CRM`;
  } catch (err) {
    console.error(err);
    container.append(h('div.panel.error', h('h1', 'Something went wrong'), h('p', err instanceof StoreError ? err.message : String(err.message || err))));
  }
}

window.addEventListener('hashchange', render);
window.addEventListener('error', (e) => {
  if (e.error instanceof StoreError) toast(e.error.message, 'error');
});
window.addEventListener('unhandledrejection', (e) => {
  if (e.reason instanceof StoreError) toast(e.reason.message, 'error');
});
render();
