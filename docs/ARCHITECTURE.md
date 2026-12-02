# Architecture

## Layers

```
views/  ──uses──▶  store/  ──uses──▶  lib/ids
  │                  │
  ├──uses──▶ lib/ (csv, text, keywords, table)      pure functions, no DOM, no storage
  └──uses──▶ ui/  (dom, router)                      browser helpers
templates/registry.js  ──lazy-loads──▶  views/<template>.js
```

- **lib/** holds the domain logic. It never touches the DOM or storage and is covered by unit tests.
  New template logic (clustering, audit rules, redirect matching) goes here first, with tests, then gets a view.
- **store/** owns the saved state. Views read `store.state` and change it only through the store API
  (`create`, `patch`, `remove`, `update`, `saveMaster`, `importJson`, `reset`).
- **views/** render a page and return a DOM node, or `{ node, cleanup }` when they need to flush work
  (autosave) before the route changes.
- **templates/registry.js** lists every template. A template marked `ready` provides `masterDefaults`,
  `createData(master)` and `view()`. Planned templates appear in the catalogue but cannot be created.

## Saved data

One JSON document under the `seo-crm:state` localStorage key; the shape is documented in
`app/store/schema.js`. Every write saves the whole document. That keeps the store simple and transactional;
when documents grow large (Phase 1), document `data` moves to IndexedDB, behind the same store API.

### Changing the shape

1. Increase `CURRENT_VERSION` in `schema.js`.
2. Append a migration to `migrations` that turns version N-1 into N.
3. Add a test in `tests/store.test.js` that loads data saved by the old version.

Data from a newer version is refused instead of being overwritten.

## Documents and master drafts

A template's master draft is a settings object (defaults merged with `state.masters[type].settings`).
Creating a document copies the master into `document.data.settings`, so later changes to the master do not
alter existing documents.

The keyword research editor edits a copy of `document.data` and autosaves it (debounced, 600 ms) with a
quiet patch, which does not write to the activity log. Leaving the page flushes the pending save.

## Keyword import pipeline

```
File bytes ─▶ decodeBytes (BOM / UTF-16 detection) ─▶ detectDelimiter ─▶ parseDelimited (RFC 4180 quoting)
          ─▶ findHeaderRow (skips title lines) ─▶ detectColumns (header aliases) ─▶ detectSource
          ─▶ extractKeywords (parseNumber per cell) ─▶ mergeKeywords (keywordKey) ─▶ combineLists (with the document)
```

`keywordKey` = lowercase + collapsed spaces + diacritics folded (including the Romanian cedilla forms ş/ţ),
so variants that differ only in those collapse into one row. The display spelling is the variant with the
most diacritics. Merge rules per metric are documented on `mergeKeywords`.

## Security

- No `innerHTML`: all DOM goes through `ui/dom.js`; `npm run check` fails on raw HTML injection.
- No network: `npm run check` fails on `fetch`, XHR, WebSocket, EventSource and `sendBeacon` in `app/`.
- The dev server binds to 127.0.0.1, blocks path traversal and sends a strict CSP (`script-src 'self'`).
- No credentials are ever stored; the library's access policy in the demo data says so explicitly.

## Migration engine (planned, see ROADMAP phases 1-6)

The engine lives in `engine/` as plain ES modules with no DOM and no storage access, so the same code runs in
Node (tests, benchmarks, a CLI) and in a browser Web Worker.

- **Data layout:** a crawl is stored column by column (typed arrays plus an interned string table), not as one
  object per URL, to keep 2M URLs within the memory budget.
- **Algorithms:** iterative only (no recursion on graph depth); diff by hash partitioning or sort-merge so memory
  stays bounded; URL matching through inverted indexes over normalised path tokens and titles.
- **Correctness:** every algorithm has a naive reference implementation in the tests; property tests compare the
  two on generated inputs, including edge cases (self-redirects, long chains, cycles reached from chains,
  duplicate rows, unnormalised URLs).
- **Performance:** `bench/` holds the seeded synthetic site generator and one benchmark per target in the README;
  each records time and peak memory and fails when a budget is broken.
