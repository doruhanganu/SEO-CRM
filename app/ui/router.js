// Hash router: "#/documents/doc_123" -> { name: 'documents', params: ['doc_123'], query }.

export function parseHash(hash) {
  const raw = (hash || '').replace(/^#\/?/, '');
  const [path, qs = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean).map(decodeURIComponent);
  return { name: parts[0] || 'dashboard', params: parts.slice(1), query: Object.fromEntries(new URLSearchParams(qs)) };
}

export function link(...parts) {
  return '#/' + parts.filter((p) => p !== undefined && p !== null).map(encodeURIComponent).join('/');
}

export function go(...parts) {
  location.hash = link(...parts);
}
