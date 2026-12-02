// Tiny DOM builder. All text goes through textContent, so data from imports and users can never inject HTML.

/**
 * h('button.primary', { onclick, title: 'Save' }, 'Save')
 * Tag may carry .classes and a #id. Props starting with "on" become listeners; `dataset`, `style`
 * (object) and boolean attributes are supported. Children may be strings, numbers, nodes, arrays or null.
 */
export function h(tag, props, ...children) {
  if (props === null || typeof props !== 'object' || props instanceof Node || Array.isArray(props)) {
    children.unshift(props);
    props = {};
  }
  const [name, ...rest] = tag.split(/(?=[.#])/);
  const el = document.createElement(name || 'div');
  for (const part of rest) {
    if (part.startsWith('.')) el.classList.add(part.slice(1));
    else if (part.startsWith('#')) el.id = part.slice(1);
  }
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k === 'class') el.className = [el.className, v].filter(Boolean).join(' ');
    else if (k === 'value' || k === 'checked' || k === 'selected') el[k] = v;
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  append(el, children);
  return el;
}

function append(el, children) {
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) append(el, c);
    else el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return el;
}

export function select(options, value, props = {}) {
  return h(
    'select',
    props,
    options.map((o) => {
      const opt = typeof o === 'object' ? o : { value: o, label: o };
      return h('option', { value: opt.value, selected: String(opt.value) === String(value ?? '') }, opt.label);
    }),
  );
}

export function formatNumber(n, digits = 0) {
  if (n === undefined || n === null || n === '') return '';
  return Number(n).toLocaleString('en-US', { maximumFractionDigits: digits });
}

export function formatDate(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Debounce for autosave. `flush()` runs the pending call now. */
export function debounce(fn, ms) {
  let t = null;
  let lastArgs = null;
  const run = () => {
    t = null;
    const args = lastArgs;
    lastArgs = null;
    if (args) fn(...args);
  };
  const d = (...args) => {
    lastArgs = args;
    clearTimeout(t);
    t = setTimeout(run, ms);
  };
  d.flush = () => {
    clearTimeout(t);
    run();
  };
  return d;
}

/** Start a download of text content generated in the browser. */
export function download(fileName, text, type = 'text/plain') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h('a', { href: url, download: fileName });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

let toastTimer = null;
export function toast(message, kind = 'info') {
  let el = document.getElementById('toast');
  if (!el) {
    el = h('div#toast', { role: 'status', 'aria-live': 'polite' });
    document.body.append(el);
  }
  el.className = `toast ${kind} show`;
  el.textContent = message;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3500);
}
