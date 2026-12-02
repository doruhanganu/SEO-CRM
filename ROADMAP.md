# Roadmap

The core of the project is the **site migration engine**: crawl comparison and redirect-graph analysis that
stay correct and fast on millions of URLs. The rest of the app is the workbench around it. Each phase ends with
tests, benchmarks where the engine is involved, and a working page in the browser.

## Phase 0: foundation (done)

- Store on localStorage with schema versioning, migrations, backups and quota errors.
- Router, safe DOM builder, layout; clients, library, templates with master drafts, documents with autosave.
- Keyword research v1: CSV/TSV import with encoding, delimiter and header detection; variant merging.
- Static checks and unit tests (`npm run check`).

## Phase 1: synthetic data and benchmark harness

- Seeded synthetic site generator: made-up sites from 1k to 2M URLs with realistic path patterns, parameters,
  pagination, status codes, canonicals, titles, redirects, chains, loops and a "migrated" version of the site
  with a known ground-truth mapping.
- Benchmark runner (`npm run bench`) that records time and peak memory per target and fails on a budget breach.
- Reference (naive) implementations used as oracles in tests.

## Phase 2: streaming import

- Streaming CSV/TSV parser for files larger than memory (Node streams and browser `File.stream()`), with the
  same results as the current parser on every fixture.
- Column recognition for crawler exports (URL, status, indexability, canonical, title, H1, inlinks, depth, word
  count, redirect target) with a mapping preview.
- Compact columnar storage of a crawl: interned strings, typed arrays, URL normalisation rules (case, trailing
  slash, default ports, parameter order, tracking parameters).

## Phase 3: crawl diff

- Diff of two crawls: added, removed, status changes, indexability and canonical changes, title/H1 changes,
  depth and inlink changes, by section of the site.
- Sort-merge or hash-partitioned diff that keeps memory bounded; exact against the brute-force diff.
- Target: 2 × 2M URLs in < 30 s and < 1.5 GB.

## Phase 4: redirect graph

- Graph from crawl redirects and from redirect rules (including regex/prefix rules): final destination of every
  URL, chains with their length, loops (including cycles reached from chains), redirects to 4xx/5xx,
  to non-indexable or non-canonical pages, and mixed protocol/host hops.
- Iterative algorithms only (no recursion) with cycle detection; property tests against the naive resolver.
- Target: 1M redirects in < 5 s.

## Phase 5: old → new URL matching

- Candidate generation by exact and normalised path, then slug token similarity, then title/H1 similarity,
  using inverted indexes instead of all-pairs comparison.
- Confidence score and explanation per match; unmatched URLs grouped by pattern for bulk rules.
- Export to Apache, Nginx and CSV, flattened so the exported rules create no chains.
- Target: 500k × 500k in < 60 s with precision ≥ 0.95 at recall ≥ 0.90 on synthetic migrations.

## Phase 6: engine in the browser

- Engine in a Web Worker, results in IndexedDB, virtualised tables for millions of rows, progress and cancel.
- Migration document template: crawls, rules, diff, graph and map in one place, with issue status per URL.
- Target: first paint < 1 s on 2M-row results.

## Phase 7: workbench

- Technical audit rules on the imported crawl; developer tickets with acceptance criteria.
- Keyword research v2: clustering, intent suggestions, priority scoring.
- Monthly report with SVG charts; global search; English and Romanian interface; accessibility pass.

## Out of scope

- Crawling live websites or connecting to third-party APIs. Data always comes in as files or from the generator.
- Multi-user sync or a server-side database.
