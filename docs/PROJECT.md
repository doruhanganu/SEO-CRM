# Project overview

## What it is

SEO CRM is a local-first SEO workbench whose core is a site migration engine: it compares crawls and analyses
redirect graphs for sites with millions of URLs, correctly and within a stated time and memory budget. Around
it, a browser app keeps clients, procedures and template-based documents (migration maps, crawl comparisons,
keyword research, reports). Everything runs offline from exported files.

## Why

Site migrations are where SEO work most often goes wrong: chains and loops after a redesign, old URLs that lose
their rankings because nothing redirects them, and spreadsheets that cannot even open a large site's crawl.
I started this as a personal tool on Google Apps Script to automate my own work; it proved the idea but cannot
handle large sites. This rebuild puts a fast, tested engine at the centre.

## The hard problems

- Diffing two crawls of 2M URLs each with bounded memory, exactly matching a brute-force reference.
- Resolving a 1M-edge redirect graph: final targets, chains, loops (including cycles reached from chains),
  redirects to errors or non-canonical pages, with iterative algorithms and property tests.
- Matching 500k old URLs to 500k new ones with inverted indexes instead of all-pairs comparison, measured by
  precision and recall against known ground truth.
- Streaming import of files larger than memory, in Node and in the browser.
- Keeping a browser UI responsive on millions of result rows (Web Worker, IndexedDB, virtualised tables).

## What success looks like

| Part | Done when |
|---|---|
| Synthetic data | A seeded generator produces sites from 1k to 2M URLs plus a migrated version with ground truth |
| Crawl diff | 2 × 2M URLs in < 30 s and < 1.5 GB, exact against the reference diff |
| Redirect graph | 1M redirects resolved in < 5 s; property tests pass on random graphs |
| URL matching | 500k × 500k in < 60 s; precision ≥ 0.95 at recall ≥ 0.90 |
| Browser | 2M-row results: first paint < 1 s, smooth scrolling |
| Platform | Every budget has a benchmark that fails on a breach; every logic module has unit tests |
