// Demo workspace. Every name, domain and number here is made up; domains use the reserved .example TLD.
import { emptyState } from './schema.js';

const at = '2026-01-05T09:00:00.000Z';

export function demoState() {
  const s = emptyState();
  s.settings.workspaceName = 'Demo workspace';

  s.clients = [
    { id: 'cli_demo_coffee', name: 'Harbor Lane Coffee', domain: 'harborlane-coffee.example', industry: 'eCommerce', notes: 'Online shop for specialty coffee. Fictional.', createdAt: at, updatedAt: at },
    { id: 'cli_demo_furniture', name: 'Brightpath Furniture', domain: 'brightpath-furniture.example', industry: 'Local services', notes: 'Three showrooms, lead generation. Fictional.', createdAt: at, updatedAt: at },
    { id: 'cli_demo_travel', name: 'Northfjord Trails', domain: 'northfjord-trails.example', industry: 'Travel', notes: 'Hiking tours, English and Romanian site. Fictional.', createdAt: at, updatedAt: at },
  ];

  s.library = [
    {
      id: 'lib_demo_kr',
      kind: 'sop',
      title: 'Keyword research for a new client',
      summary: 'From seed topics to a prioritised keyword list the content team can use.',
      tags: ['research', 'onboarding'],
      body: [
        '1. Collect seed topics from the client brief, the main navigation and the top products or services.',
        '2. Export keyword ideas with search volume for the target country and language.',
        '3. Export the last 16 months of search queries for the site, if it already has traffic.',
        '4. Import both files into a Keyword research document. Variants with and without diacritics are merged.',
        '5. Remove irrelevant terms, set search intent and group keywords into clusters.',
        '6. Mark priorities: high volume and clear commercial intent first, then quick wins in positions 4-20.',
        '7. Share the list and agree on the first content and optimisation tasks.',
      ].join('\n'),
      createdAt: at,
      updatedAt: at,
    },
    {
      id: 'lib_demo_onboard',
      kind: 'process',
      title: 'Client onboarding',
      summary: 'What happens in the first two weeks with a new client.',
      tags: ['onboarding'],
      body: [
        'Week 1: kickoff call, access checklist (analytics, search console, CMS, staging), business goals and KPIs.',
        'Week 1: technical crawl and baseline metrics.',
        'Week 2: keyword research (see SOP), quick wins list, first monthly plan.',
        'Done when: access is confirmed, the baseline report is shared and the first month of work is agreed.',
      ].join('\n'),
      createdAt: at,
      updatedAt: at,
    },
    {
      id: 'lib_demo_access',
      kind: 'policy',
      title: 'Access and credentials',
      summary: 'How client access is requested, stored and removed.',
      tags: ['security'],
      body: [
        'Ask for access through user invitations on each platform, never for shared passwords.',
        'Credentials are never stored in this workspace, in documents or in notes.',
        'Remove access within 5 working days after a project ends and record the date.',
      ].join('\n'),
      createdAt: at,
      updatedAt: at,
    },
  ];

  s.documents = [
    {
      id: 'doc_demo_kr',
      templateType: 'keyword-research',
      clientId: 'cli_demo_coffee',
      title: 'Keyword research: coffee beans',
      status: 'in-progress',
      data: {
        imports: [{ at, fileName: 'demo-data', source: 'keyword-planner', rows: 6, merged: 5 }],
        keywords: [
          { key: 'coffee beans', keyword: 'coffee beans', variants: ['coffee beans'], sources: ['keyword-planner'], volume: 18100, competitionLevel: 'high', intent: 'commercial', cluster: 'beans', priority: 'high' },
          { key: 'buy coffee beans online', keyword: 'buy coffee beans online', variants: ['buy coffee beans online'], sources: ['keyword-planner'], volume: 1900, competitionLevel: 'high', intent: 'transactional', cluster: 'beans', priority: 'high' },
          { key: 'espresso beans', keyword: 'espresso beans', variants: ['espresso beans', 'Espresso  beans'], sources: ['keyword-planner'], volume: 6600, competitionLevel: 'medium', intent: 'commercial', cluster: 'espresso' },
          { key: 'how to store coffee beans', keyword: 'how to store coffee beans', variants: ['how to store coffee beans'], sources: ['keyword-planner'], volume: 2400, competitionLevel: 'low', intent: 'informational', cluster: 'guides' },
          { key: 'cafea boabe', keyword: 'cafea boabe', variants: ['cafea boabe'], sources: ['keyword-planner'], volume: 880, competitionLevel: 'medium', intent: 'commercial', cluster: 'beans', note: 'Romanian market test' },
        ],
      },
      createdAt: at,
      updatedAt: at,
    },
  ];

  s.activity = [{ at, action: 'created', entity: 'workspace', id: 'demo', label: 'Demo workspace' }];
  return s;
}
