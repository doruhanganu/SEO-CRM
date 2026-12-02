// The catalogue of document templates. A template defines:
// - type, title, description, category;
// - status: 'ready' (usable) or 'planned' (listed in the catalogue, not built yet; see ROADMAP.md);
// - masterDefaults: the settings every new document starts from, editable as the template's master draft;
// - createData(master): the initial `data` of a new document;
// - view: the module that renders a document of this type (loaded lazily).

export const TEMPLATES = [
  {
    type: 'keyword-research',
    title: 'Keyword research',
    category: 'Research',
    status: 'ready',
    description: 'Import keyword ideas and search queries, merge spelling variants, then set intent, clusters and priorities.',
    masterDefaults: {
      volumeStrategy: 'max',
      intents: ['informational', 'commercial', 'transactional', 'navigational'],
      priorities: ['high', 'medium', 'low'],
      quickWinPositions: [4, 20],
    },
    createData: () => ({ imports: [], keywords: [] }),
    view: () => import('../views/keywordResearch.js'),
  },
  planned('technical-audit', 'Technical audit', 'Audit', 'Import a crawl, run audit rules, and track issues by URL with severity and owner.'),
  planned('content-brief', 'Content brief', 'Content', 'Turn a target keyword and its cluster into a brief for a writer.'),
  planned('redirect-map', 'Redirect map', 'Migration', 'Match old URLs to new URLs, validate chains and export server rules.'),
  planned('monthly-report', 'Monthly report', 'Reporting', 'Summarise traffic, rankings and work done, from imported exports.'),
  planned('content-calendar', 'Content calendar', 'Content', 'Plan topics by month with owners, status and target keywords.'),
  planned('dev-tickets', 'Developer tickets', 'Delivery', 'Write SEO fixes as tickets with acceptance criteria and verification steps.'),
  planned('checklist', 'Checklists', 'Quality', 'On-page and launch checklists with pass / fail / not applicable per item.'),
];

function planned(type, title, category, description) {
  return { type, title, category, description, status: 'planned', masterDefaults: {}, createData: () => ({}) };
}

export function getTemplate(type) {
  return TEMPLATES.find((t) => t.type === type) || null;
}
