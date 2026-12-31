export const APP_PATHS = {
  home: '/',
  login: '/login',
  tables: '/tables',
  peopleMarkets: '/people-markets',
  marketReport: '/people-markets/report',
  products: '/products',
  community: '/community',
  docs: '/docs',
  help: '/help',
  feedback: '/feedback',
  feedbackAdmin: '/feedback/admin',
  admin: '/admin',
  adminUsers: '/admin/users',
  adminRoles: '/admin/roles',
  adminAttachmentsTrash: '/admin/attachments-trash',
  adminUserActivity: '/admin/user-activity',
  adminTableHistory: '/admin/table-history',
  adminBasicStats: '/admin/basic-stats',
  adminActiveUsers: '/admin/active-users',
  adminConstraints: '/admin/constraints',
  adminFindAttachment: '/admin/find-attachment',
  adminAuthenticator: '/admin/authenticator',
  authenticator: '/profile/authenticator',
  publicFeedback: '/share-feedback',
  deeplink: '/deeplink',
  profile: '/profile',
  latestChanges: '/reports/latest-changes',
  reports: '/reports',
  installationsReport: '/reports/installations',
  focusGroupsReport: '/reports/focus-groups',
  issuesReport: '/reports/issues',
  roadmap: '/roadmap',
  roadmapGames: '/roadmap/games',
  roadmapDocs: '/roadmap/docs',
  roadmapAnalyst: '/roadmap/analyst',
  teamRoadmap: '/team-roadmap',
  tasks: '/tasks',
  find: '/find',
  forgotPassword: '/forgot-password',
  resetPassword: '/reset-password',
  merkuriosity: '/merkuriosity',
  merkuriosityWords: '/merkuriosity/words',
  ice2027: '/ice2027',
  ice2027Evaluation: '/ice2027/evaluation',
  ice2027Admin: '/ice2027/admin',
  ice2027Dashboard: '/ice2027/dashboard',
  ice2027DashboardGame: '/ice2027/dashboard/game',
  ice2027Progress: '/ice2027/progress',
  ice2027Media: '/ice2027/media',
  ice2027Work: '/ice2027/work',
  scoutEvents: '/scout/events',
  productGamesList: '/products/games-list',
  productGamesDocsPackage: '/products/games-list/docs-package',
  releaseInformationSheet: '/products/release-sheet',
  fieldTrials: '/field-trials',
  businessDevelopment: '/business-development',
  games: '/tables/games',
  gameConcepts: '/tables/game_concepts',
  features: '/tables/features',
} as const

export function marketReportPath(jurisdictionId: number): string {
  return `${APP_PATHS.marketReport}?j=${jurisdictionId}`
}

export function productGamesListPath(versionId: number): string {
  return `${APP_PATHS.productGamesList}?v=${versionId}`
}

export function productGamesDocsPackagePath(versionId: number): string {
  return `${APP_PATHS.productGamesDocsPackage}?v=${versionId}`
}

export function releaseInformationSheetPath(releaseId: number): string {
  return `${APP_PATHS.releaseInformationSheet}?id=${releaseId}`
}

export function installationsReportPath(versionId: number): string {
  return `${APP_PATHS.installationsReport}?v=${versionId}`
}

export function ice2027QuestionnairePath(
  competitorId: number,
  eventSlug?: string,
  options?: { draft?: string; fill?: boolean; edit?: string; add?: boolean; view?: boolean },
): string {
  const query = new URLSearchParams()
  query.set('c', String(competitorId))
  if (eventSlug) {
    query.set('e', eventSlug)
  }
  if (options?.fill) {
    query.set('fill', '1')
  }
  if (options?.draft) {
    query.set('draft', options.draft)
  }
  if (options?.edit) {
    query.set('edit', options.edit)
  }
  if (options?.add) {
    query.set('add', '1')
  }
  if (options?.view) {
    query.set('view', '1')
  }
  return `${APP_PATHS.ice2027}?${query.toString()}`
}

export function ice2027EvaluationPath(
  competitorId?: number,
  eventSlug?: string,
  options?: { gameId?: number; gameName?: string },
): string {
  const query = new URLSearchParams()
  if (competitorId && competitorId > 0) {
    query.set('c', String(competitorId))
  }
  if (eventSlug) {
    query.set('e', eventSlug)
  }
  if (options?.gameId && options.gameId > 0) {
    query.set('g', String(options.gameId))
  } else if (options?.gameName) {
    query.set('game', options.gameName)
  }
  const suffix = query.toString()
  return suffix === '' ? APP_PATHS.ice2027Evaluation : `${APP_PATHS.ice2027Evaluation}?${suffix}`
}

export function ice2027AdminPath(eventSlug?: string): string {
  return eventSlug ? `${APP_PATHS.ice2027Admin}?e=${encodeURIComponent(eventSlug)}` : APP_PATHS.ice2027Admin
}

export function ice2027DashboardPath(eventSlug?: string): string {
  return eventSlug ? `${APP_PATHS.ice2027Dashboard}?e=${encodeURIComponent(eventSlug)}` : APP_PATHS.ice2027Dashboard
}

export function ice2027ProgressPath(eventSlug?: string): string {
  return eventSlug ? `${APP_PATHS.ice2027Progress}?e=${encodeURIComponent(eventSlug)}` : APP_PATHS.ice2027Progress
}

export function ice2027MediaPath(eventSlug?: string): string {
  return eventSlug ? `${APP_PATHS.ice2027Media}?e=${encodeURIComponent(eventSlug)}` : APP_PATHS.ice2027Media
}

export function ice2027WorkPath(eventSlug?: string): string {
  return eventSlug ? `${APP_PATHS.ice2027Work}?e=${encodeURIComponent(eventSlug)}` : APP_PATHS.ice2027Work
}

export function ice2027HubPath(eventSlug?: string, tab?: 'mine' | 'covered'): string {
  const query = new URLSearchParams()
  if (eventSlug) {
    query.set('e', eventSlug)
  }
  if (tab === 'covered') {
    query.set('tab', 'covered')
  }
  const suffix = query.toString()
  return suffix === '' ? APP_PATHS.ice2027 : `${APP_PATHS.ice2027}?${suffix}`
}

export function ice2027OpenQuestionnairePath(
  eventSlug?: string,
  options?: { draft?: string; edit?: string; add?: boolean; competitor?: string },
): string {
  const query = new URLSearchParams()
  query.set('open', '1')
  if (eventSlug) {
    query.set('e', eventSlug)
  }
  if (options?.draft) {
    query.set('draft', options.draft)
  }
  if (options?.edit) {
    query.set('edit', options.edit)
  }
  if (options?.add) {
    query.set('add', '1')
  }
  if (options?.competitor) {
    query.set('competitor', options.competitor)
  }
  return `${APP_PATHS.ice2027}?${query.toString()}`
}

export function ice2027DashboardGamePath(gameKey: string, eventSlug?: string): string {
  const query = new URLSearchParams()
  query.set('game', gameKey)
  if (eventSlug) {
    query.set('e', eventSlug)
  }
  return `${APP_PATHS.ice2027DashboardGame}?${query.toString()}`
}

export function eventSlugFromSearch(search: string): string | undefined {
  const slug = new URLSearchParams(search).get('e')?.trim()
  return slug ? slug : undefined
}

export function findPath(query: string): string {
  const trimmed = query.trim()
  return trimmed === '' ? APP_PATHS.find : `${APP_PATHS.find}?q=${encodeURIComponent(trimmed)}`
}
