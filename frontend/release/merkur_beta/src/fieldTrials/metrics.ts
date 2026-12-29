import {
  cleanName,
  na,
  sameName,
  uniq,
  venueDbId,
} from './catalog'
import type {
  Catalog,
  FtData,
  FtInstallation,
  FtUpdate,
  FtVenue,
  Lookups,
} from './types'
import { MARKET_SNAPSHOT, MEXICO_ISSUES, VENUE_STATUS } from './types'

export function plainBlock(value: unknown): string {
  return cleanName(String(value || '').replace(/\s+/g, ' '))
}

export function tableSummary(rows: Array<Record<string, string>> | undefined, keys: string[]): string {
  if (!Array.isArray(rows) || !rows.length) return ''
  return rows.map((row) => keys.map((key) => row[key]).filter((value) => na(value) !== 'N/A').join(' · ')).filter(Boolean).join('; ')
}

export function isClosedIssue(issue: { status?: string }): boolean {
  return ['resolved', 'closed', 'done'].includes(String(issue.status || '').trim().toLowerCase())
}

export function marketRecord(catalog: Catalog, name: string) {
  return catalog.markets.find((market) => market.name === name) || null
}

export function marketFacts(lookups: Lookups, name: string) {
  return lookups.marketFacts.find((item) => sameName(item.market, name)) || null
}

export function marketInsight(catalog: Catalog, name: string) {
  return catalog.insights[name] || {}
}

export function marketUpdate(lookups: Lookups, name: string, field: 'situation' | 'outlook' | 'playerFeedback' | 'operatorFeedback'): string {
  return lookups.updates.find((item) => sameName(item.market, name) && item[field])?.[field] || ''
}

export function marketSituation(catalog: Catalog, lookups: Lookups, name: string): string {
  return plainBlock(marketInsight(catalog, name).situation || marketUpdate(lookups, name, 'situation'))
}

export function marketOutlook(catalog: Catalog, lookups: Lookups, name: string): string {
  const facts = marketFacts(lookups, name)
  return plainBlock(marketInsight(catalog, name).outlook || marketUpdate(lookups, name, 'outlook') || [facts?.immediate, facts?.mediumTerm].filter(Boolean).join(' '))
}

export function perfMetric(lookups: Lookups, name: string, pattern: RegExp): string {
  const rows = marketFacts(lookups, name)?.perfMetrics || []
  const row = rows.find((item) => pattern.test(item[''] || '') || pattern.test(Object.values(item).join(' ')))
  return row?.['Avg Value'] || ''
}

export function marketIssuesList(catalog: Catalog, lookups: Lookups, market: string): FtUpdate[] {
  const local = catalog.issues.filter((item) => item.market === market)
  const remote = lookups.updates
    .filter((item) => sameName(item.market, market))
    .map((item) => ({
      id: `dbu-${item.id}`,
      market: item.market,
      venue: item.scope === 'product' ? 'Product' : 'All',
      location: item.scope === 'product' ? 'Product' : 'All',
      category: item.scope || 'Market',
      description: item.issues || item.situation || 'N/A',
      severity: item.risk ? item.risk.charAt(0).toUpperCase() + item.risk.slice(1) : 'N/A',
      owner: item.owner || 'N/A',
      status: item.status || 'Open',
      target: item.target || 'N/A',
      source: 'database',
    }))
    .filter((item) => na(item.description) !== 'N/A')
  const snapshot = market === 'Mexico' && !local.length && !remote.length
    ? MEXICO_ISSUES.map((item) => ({ ...item, market: 'Mexico', source: 'snapshot' }))
    : []
  return [...local, ...remote, ...snapshot]
}

function ragFromRating(rating: string | null | undefined): string {
  if (rating === 'green') return 'Green'
  if (rating === 'yellow') return 'Amber'
  if (rating === 'red') return 'Red'
  return ''
}

function firstKnown(...values: unknown[]): string {
  return String(values.find((value) => na(value) !== 'N/A') || 'N/A')
}

export function venueMetrics(venue: FtVenue, catalog: Catalog, lookups: Lookups) {
  const local = catalog.installations.filter((item) => item.venue === venue.id)
  const dbId = venueDbId(lookups, venue)
  const stats = dbId ? lookups.venueInstallations.find((item) => item.venueId === dbId) || null : null
  const trials = dbId ? lookups.trialGames.filter((item) => item.venueId === dbId) : []
  const snap = venue.market === 'Mexico' ? VENUE_STATUS[venue.id] : undefined
  const localUnits = local.reduce((sum, item) => sum + (Number(item.units) || 0), 0)
  const localLive = local.reduce((sum, item) => sum + (Number(item.liveUnits) || 0), 0)
  const trialUnits = trials.reduce((sum, item) => sum + (Number(item.machineCount) || 0), 0)
  const dbUnits = stats ? (stats.live || 0) + (stats.test || 0) + (stats.planned || 0) : 0
  const units = local.length && localUnits ? localUnits : trialUnits || dbUnits || snap?.units || 'N/A'
  const liveCount = local.length && localUnits ? localLive : stats ? stats.live : null
  const liveTotal = local.length && localUnits ? localUnits : stats ? (stats.live || 0) + (stats.test || 0) : null
  const live = liveCount !== null && liveTotal !== null ? `${liveCount} / ${liveTotal}` : (snap?.live || 'N/A')
  const mars = firstKnown(
    local.map((item) => item.mars).find((value) => na(value) !== 'N/A'),
    trials.map((item) => item.marsStatus).find((value) => na(value) !== 'N/A'),
    snap?.mars,
  )
  const issue = firstKnown(
    local.map((item) => item.issue).find((value) => na(value) !== 'N/A'),
    trials.map((item) => item.statusUpdate || item.marsUpdate || item.remarks).find((value) => na(value) !== 'N/A'),
    snap?.issue,
  )
  const rag = firstKnown(
    local.map((item) => item.rag).find((value) => na(value) !== 'N/A'),
    ragFromRating(stats?.techRating),
    snap?.rag,
  )
  return { units, live, mars, issue, rag }
}

export function marketLiveSummary(market: string, data: FtData, catalog: Catalog, lookups: Lookups) {
  const venues = data.venues.filter((venue) => venue.market === market)
  const metrics = venues.map((venue) => venueMetrics(venue, catalog, lookups))
  const live = metrics.reduce((sum, item) => {
    const match = String(item.live || '').match(/^(\d+)\s*\/\s*(\d+)/)
    return sum + (match ? Number(match[1]) : 0)
  }, 0)
  const units = metrics.reduce((sum, item) => sum + (Number(item.units) || 0), 0)
  const games = uniq(data.installations.filter((item) => item.market === market).map((item) => item.game).filter((game) => na(game) !== 'N/A'))
  const ragValues = metrics.map((item) => item.rag).filter((value) => na(value) !== 'N/A')
  const rag = ragValues.includes('Red') ? 'Red' : ragValues.includes('Amber') ? 'Amber' : ragValues.includes('Green') ? 'Green' : 'N/A'
  const marsKnown = metrics.filter((item) => na(item.mars) !== 'N/A')
  const marsReceiving = marsKnown.filter((item) => /receiving/i.test(item.mars)).length
  const dates = venues.map((venue) => venue.goLive).filter((value) => value && value !== 'N/A' && !Number.isNaN(Date.parse(value))).sort()
  const day = dates.length ? Math.max(0, Math.round((Date.now() - Date.parse(dates[0])) / 86400000)) : 'N/A'
  return {
    venues: venues.length,
    live: units ? `${live} / ${units}` : 'N/A',
    liveCount: live,
    units,
    day,
    games: games.length || 'N/A',
    gameCount: games.length,
    rag,
    mars: marsKnown.length ? `${marsReceiving} / ${marsKnown.length}` : 'N/A',
    marsReceiving,
    marsKnown: marsKnown.length,
  }
}

export function quarterFromDate(value: unknown): string {
  if (!value || value === 'N/A' || Number.isNaN(Date.parse(String(value)))) return ''
  const date = new Date(String(value))
  return `Q${Math.floor(date.getMonth() / 3) + 1}-${date.getFullYear()}`
}

export function parsePeriod(period: unknown): { quarter: string; year: string } {
  const match = String(period || '').trim().match(/^(Q[1-4])-(\d{4})$/i)
  return match ? { quarter: match[1].toUpperCase(), year: match[2] } : { quarter: '', year: '' }
}

export function periodFromParts(quarter: string, year: string): string {
  return quarter && year ? `${String(quarter).toUpperCase()}-${String(year)}` : ''
}

export function installationPeriod(item: FtInstallation, data: FtData): string {
  if (parsePeriod(item?.period).year) return String(item.period)
  const venue = data.venues.find((entry) => entry.id === item?.venue)
  return quarterFromDate(venue?.goLive)
}

export function planningYears(data: FtData): string[] {
  const years = new Set(['2026', '2027', '2028'])
  const addYear = (period: unknown) => {
    const year = parsePeriod(period).year
    if (year) years.add(year)
  }
  data.plans.forEach((plan) => addYear(plan.period))
  data.installations.forEach((item) => addYear(installationPeriod(item, data)))
  data.venues.forEach((venue) => addYear(quarterFromDate(venue.goLive)))
  return [...years].sort()
}

export function periodMatchesFilter(period: string, year: string, quarter: string): boolean {
  if (!parsePeriod(period).year) return false
  if (year !== 'All' && !period.endsWith(year)) return false
  if (quarter !== 'All' && !period.startsWith(quarter)) return false
  return true
}

export function snapshotFallback(market: string, summary: ReturnType<typeof marketLiveSummary>) {
  const snap = MARKET_SNAPSHOT[market]
  return {
    live: summary.live !== 'N/A' ? summary.live : (snap ? snap[1] : 'N/A'),
    day: summary.day !== 'N/A' ? summary.day : (snap ? snap[0] : 'N/A'),
    games: summary.games !== 'N/A' ? summary.games : (snap ? snap[2] : 'N/A'),
  }
}

export function gameTitleOptions(data: FtData, lookups: Lookups, selected = ''): string[] {
  return uniq([
    ...data.games.map((game) => game.name),
    ...lookups.games.map((game) => game.name),
    ...data.installations.map((item) => item.game),
    ...data.plans.map((plan) => plan.game),
    selected,
  ].map(cleanName).filter((name) => name && (data.games.some((game) => sameName(game.name, name)) || /[A-Za-z]{3,}/.test(name) || sameName(name, selected)))).sort((a, b) => a.localeCompare(b))
}
