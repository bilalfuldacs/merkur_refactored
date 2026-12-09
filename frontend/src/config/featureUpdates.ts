export type FeatureUpdate = {
  id: string
  title: string
  subtitle: string
  points: string[]
  tag: string
}

/** Product updates shown in the Apple-style home presentation. */
export const featureUpdates: FeatureUpdate[] = [
  {
    id: 'linked-create',
    title: 'Create linked records',
    subtitle: 'Build related tables in one guided flow without leaving context.',
    tag: 'Tables',
    points: [
      'Jurisdiction → Market → Venue in steps',
      'Game Concept → Game with IDs reused automatically',
      'Existing single create screens stay unchanged',
    ],
  },
  {
    id: 'table-drafts',
    title: 'Saved table views',
    subtitle: 'Your filter and column choices stay with each table.',
    tag: 'Tables',
    points: [
      'Drafts auto-save per table in this browser',
      'Reset restores the default view in one click',
      'Apply still publishes sort and page size to the list',
    ],
  },
  {
    id: 'installations-filters',
    title: 'Smarter Installations filters',
    subtitle: 'Filter jurisdictions by date and machine counts.',
    tag: 'Reports',
    points: [
      'First-installed date range',
      'Minimum Live, Test, and Planned counts',
      'Status pills and search still work together',
    ],
  },
  {
    id: 'people-roles',
    title: 'Roles & Responsibilities',
    subtitle: 'A clearer People & Markets overview of who owns what.',
    tag: 'People',
    points: [
      'Role cards with responsibility summaries',
      'People listed under each org group',
      'Jump straight into market assignments',
    ],
  },
]
