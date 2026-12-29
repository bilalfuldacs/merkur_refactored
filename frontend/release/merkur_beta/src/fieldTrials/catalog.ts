import { SNAPSHOT } from './snapshot'
import type {
  Catalog,
  CatalogPartner,
  FtData,
  FtInstallation,
  FtUpdate,
  FtVenue,
  LookupMarket,
  LookupPartner,
  LookupVenue,
  Lookups,
} from './types'
import { MEXICO_ISSUES } from './types'

export const STORE_KEY = 'merkurflow.fieldTrials.catalog.v1'
export const SEED_MARKET_TABS = ['Italy', 'Serbia', 'Mexico', 'France']
export const SEED_MARKET_ORDER = ['Mexico', 'Serbia', 'Italy', 'France']

export function emptyCatalog(): Catalog {
  return {
    markets: [],
    partners: [],
    venues: [],
    venueEdits: [],
    installations: [],
    issues: [],
    plans: [],
    performance: [],
    insights: {},
    uploads: [],
  }
}

export function parseCatalog(value: unknown): Catalog {
  const parsed = value && typeof value === 'object' ? value as Partial<Catalog> : {}
  return {
    markets: Array.isArray(parsed.markets) ? parsed.markets : [],
    partners: Array.isArray(parsed.partners) ? parsed.partners : [],
    venues: Array.isArray(parsed.venues) ? parsed.venues : [],
    venueEdits: Array.isArray(parsed.venueEdits) ? parsed.venueEdits : [],
    installations: Array.isArray(parsed.installations) ? parsed.installations : [],
    issues: Array.isArray(parsed.issues) ? parsed.issues : [],
    plans: Array.isArray(parsed.plans) ? parsed.plans : [],
    performance: Array.isArray(parsed.performance) ? parsed.performance : [],
    insights: parsed.insights && typeof parsed.insights === 'object' ? parsed.insights : {},
    uploads: Array.isArray(parsed.uploads) ? parsed.uploads : [],
  }
}

export function catalogHasRecords(catalog: Catalog): boolean {
  return catalog.markets.length > 0
    || catalog.partners.length > 0
    || catalog.venues.length > 0
    || catalog.venueEdits.length > 0
    || catalog.installations.length > 0
    || catalog.issues.length > 0
    || catalog.plans.length > 0
    || catalog.performance.length > 0
    || catalog.uploads.length > 0
    || Object.keys(catalog.insights).length > 0
}

export function readLegacyCatalog(): Catalog | null {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) return null
    return parseCatalog(JSON.parse(raw))
  } catch {
    return null
  }
}

export function clearLegacyCatalog(): void {
  try {
    localStorage.removeItem(STORE_KEY)
  } catch {
    // Ignore browsers that block storage cleanup.
  }
}

export function seedPartners(): CatalogPartner[] {
  const seen = new Set<string>()
  const partners: CatalogPartner[] = []
  SNAPSHOT.venues.forEach((venue) => {
    const key = `${venue.market}|${String(venue.customer).toLowerCase()}`
    if (seen.has(key) || !venue.customer) return
    seen.add(key)
    partners.push({
      id: `seed-partner-${partners.length}`,
      market: venue.market,
      name: venue.customer,
      local: false,
    })
  })
  return partners
}

export function allPartners(catalog: Catalog): CatalogPartner[] {
  const map = new Map<string, CatalogPartner>()
  ;[...seedPartners(), ...catalog.partners].forEach((partner) => {
    if (!partner?.market || !partner?.name) return
    map.set(`${partner.market}|${String(partner.name).toLowerCase()}`, partner)
  })
  return [...map.values()]
}

export function marketTabNames(catalog: Catalog): string[] {
  const extra = catalog.markets.map((market) => market.name).filter((name) => name && !SEED_MARKET_TABS.includes(name))
  return [...SEED_MARKET_TABS, ...extra]
}

export function marketNames(catalog: Catalog): string[] {
  const extra = catalog.markets.map((market) => market.name).filter((name) => name && !SEED_MARKET_ORDER.includes(name))
  return [...SEED_MARKET_ORDER, ...extra]
}

function applyVenueEdits(venues: FtVenue[], edits: FtVenue[]): FtVenue[] {
  const byId = new Map(edits.map((venue) => [venue.id, venue]))
  return venues.map((venue) => {
    const edit = byId.get(venue.id)
    return edit ? { ...venue, ...edit } : { ...venue }
  })
}

export function upsertPartner(catalog: Catalog, partner: CatalogPartner): Catalog {
  const index = catalog.partners.findIndex((item) => item.market === partner.market && sameName(item.name, partner.name))
  const partners = [...catalog.partners]
  if (index >= 0) partners[index] = { ...partners[index], ...partner }
  else partners.push(partner)
  return { ...catalog, partners }
}

export function saveVenueRecord(catalog: Catalog, venue: FtVenue): Catalog {
  const localIndex = catalog.venues.findIndex((item) => item.id === venue.id)
  if (localIndex >= 0) {
    const venues = [...catalog.venues]
    venues[localIndex] = venue
    return { ...catalog, venues }
  }
  const editIndex = catalog.venueEdits.findIndex((item) => item.id === venue.id)
  const venueEdits = [...catalog.venueEdits]
  if (editIndex >= 0) venueEdits[editIndex] = venue
  else venueEdits.push(venue)
  return { ...catalog, venueEdits }
}

export function upsertById<T extends { id?: string }>(items: T[], record: T): T[] {
  const index = items.findIndex((item) => item.id && item.id === record.id)
  const next = [...items]
  if (index >= 0) next[index] = record
  else next.push(record)
  return next
}

export function cleanName(value: unknown): string {
  return String(value || '').replace(/\s+/g, ' ').trim()
}

export function sameName(a: unknown, b: unknown): boolean {
  return cleanName(a).toLowerCase() === cleanName(b).toLowerCase()
}

export function na(value: unknown): string {
  return value === undefined || value === null || value === '' || value === '???' || value === 'N/A' ? 'N/A' : String(value)
}

export function uniq<T>(items: T[]): T[] {
  return [...new Set(items)]
}

export function foldName(value: unknown): string {
  return cleanName(value).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
}

export function isGameTitle(name: unknown): boolean {
  const value = cleanName(name)
  return value !== '' && /[A-Za-z]{3,}/.test(value) && !/^\d+(\.\d+)+/.test(value)
}

function levenshtein(a: string, b: string): number {
  const left = String(a || '')
  const right = String(b || '')
  const rows = Array.from({ length: left.length + 1 }, (_, i) => [i])
  for (let j = 1; j <= right.length; j += 1) rows[0][j] = j
  for (let i = 1; i <= left.length; i += 1) {
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1
      rows[i][j] = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost)
    }
  }
  return rows[left.length][right.length]
}

function nameTokens(value: unknown): string[] {
  return foldName(value).split(/[^a-z0-9]+/).filter((token) => token.length >= 3 && !/^\d+$/.test(token))
}

function nameNumbers(value: unknown): string[] {
  return foldName(value).match(/\d+/g) || []
}

function tokenInName(token: string, hay: string): boolean {
  if (hay.includes(token)) return true
  if (token.length < 6) return false
  return hay.split(/[^a-z0-9]+/).some((word) => word.length >= 5 && levenshtein(word, token) <= 1)
}

export function partnerNamesMatch(a: unknown, b: unknown): boolean {
  const left = cleanName(a).toLowerCase()
  const right = cleanName(b).toLowerCase()
  if (!left || !right) return false
  if (left === right) return true
  const shorter = left.length <= right.length ? left : right
  const longer = left.length <= right.length ? right : left
  return shorter.length >= 5 && longer.includes(shorter)
}

function venueNamesMatch(a: unknown, b: unknown): boolean {
  if (sameName(a, b) || partnerNamesMatch(a, b)) return true
  const tokens = nameTokens(a)
  const hay = foldName(b)
  return tokens.length > 0 && tokens.every((token) => tokenInName(token, hay))
}

export function venueMatchScore(venue: FtVenue, lookup: LookupVenue): number {
  if (!venueNamesMatch(venue.name, lookup.name) && !sameName(venue.name, lookup.name)) return 0
  let score = sameName(venue.name, lookup.name) ? 100 : 40
  if (sameName(lookup.marketName, venue.market)) score += 30
  if (venue.customer && partnerNamesMatch(lookup.partnerName, venue.customer)) score += 20
  const numbers = nameNumbers(venue.name)
  const lookupNumbers = nameNumbers(lookup.name)
  if (numbers.length && numbers.every((number) => lookupNumbers.includes(number))) score += 15
  else if (numbers.length && lookupNumbers.length && !numbers.some((number) => lookupNumbers.includes(number))) score -= 20
  score -= Math.max(0, nameTokens(lookup.name).length - nameTokens(venue.name).length)
  return score
}

export function lookupMarket(lookups: Lookups, name: string): LookupMarket | null {
  return lookups.markets.find((market) => sameName(market.name, name)) || null
}

export function lookupPartnersForMarket(lookups: Lookups, marketName: string): LookupPartner[] {
  const market = lookupMarket(lookups, marketName)
  if (!market) return []
  return lookups.partners.filter((partner) => partner.marketIds.includes(market.id))
}

export function partnersForMarket(data: FtData, market: string): CatalogPartner[] {
  return data.partners.filter((partner) => partner.market === market).sort((a, b) => a.name.localeCompare(b.name))
}

export function venuesForMarket(data: FtData, market: string): FtVenue[] {
  return data.venues.filter((venue) => sameName(venue.market, market)).sort((a, b) => cleanName(a.name).localeCompare(cleanName(b.name), 'en', { sensitivity: 'base' }))
}

export function partnerAlreadyRecorded(data: FtData, market: string, lookupName: string): boolean {
  return partnersForMarket(data, market).some((partner) => partnerNamesMatch(partner.name, lookupName))
}

export function venueAlreadyRecorded(data: FtData, market: string, lookupVenue: LookupVenue): boolean {
  return venuesForMarket(data, market).some((venue) => {
    if (venue.venueId && Number(venue.venueId) === Number(lookupVenue.id)) return true
    if (sameName(venue.name, lookupVenue.name)) return true
    const score = venueMatchScore(venue, lookupVenue)
    if (score < 85) return false
    const recordedNumbers = nameNumbers(venue.name)
    const lookupNumbers = nameNumbers(lookupVenue.name)
    return !recordedNumbers.length || recordedNumbers.every((number) => lookupNumbers.includes(number))
  })
}

export function marketPeople(catalog: Catalog, marketName: string): { pmm: string; backup: string } {
  const local = catalog.markets.find((market) => market.name === marketName) || null
  if (local) return { pmm: local.pmm, backup: local.backup }
  const venue = SNAPSHOT.venues.find((item) => item.market === marketName)
  return { pmm: venue?.pmm || '', backup: venue?.backup || '' }
}

export function lookupVenuesFor(
  lookups: Lookups,
  data: FtData,
  marketName: string,
  partnerName: string,
): LookupVenue[] {
  const market = lookupMarket(lookups, marketName)
  if (!market) return []
  const partnerIds = new Set(lookupPartnersForMarket(lookups, marketName).map((partner) => partner.id))
  const inMarket = lookups.venues.filter((venue) => venue.marketId === market.id || (venue.partnerId && partnerIds.has(venue.partnerId)))
  if (!partnerName) return inMarket
  const recorded = partnersForMarket(data, marketName).find((partner) => sameName(partner.name, partnerName) || partnerNamesMatch(partner.name, partnerName))
  const matched = inMarket.filter((venue) => {
    if (recorded?.partnerId && venue.partnerId === recorded.partnerId) return true
    return partnerNamesMatch(venue.partnerName, partnerName) || foldName(venue.partnerName) === foldName(partnerName)
  })
  return matched.length ? matched : inMarket
}

export function venueDbId(lookups: Lookups, venue: FtVenue | null | undefined): number {
  if (!venue) return 0
  if (venue.venueId) return Number(venue.venueId)
  const scored = lookups.venues
    .map((item) => ({ item, score: venueMatchScore(venue, item) }))
    .filter((entry) => entry.score >= 40)
    .sort((a, b) => b.score - a.score)
  const sameMarket = scored.filter((entry) => sameName(entry.item.marketName, venue.market))
  const pool = sameMarket.length ? sameMarket : scored.filter((entry) => venue.customer && partnerNamesMatch(entry.item.partnerName, venue.customer))
  return pool[0]?.item.id || 0
}

export function partnerDbId(lookups: Lookups, partner: CatalogPartner | null | undefined): number {
  if (!partner) return 0
  if (partner.partnerId) return Number(partner.partnerId)
  return lookups.partners.find((item) => partnerNamesMatch(item.name, partner.name))?.id || 0
}

export function customerTabsFor(data: FtData, market: string): string[] {
  return uniq([
    ...partnersForMarket(data, market).map((partner) => partner.name),
    ...data.venues.filter((venue) => venue.market === market).map((venue) => venue.customer),
  ]).sort((a, b) => a.localeCompare(b))
}

export function tabId(market: string): string {
  return `market-tab-${String(market).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
}

export function personLabel(person: { name: string; jobtitle: string }): string {
  return person.jobtitle && !['…', '—', '.', '-'].includes(person.jobtitle)
    ? `${person.name} · ${person.jobtitle}`
    : person.name
}

function dbUpdates(lookups: Lookups): FtUpdate[] {
  return lookups.updates.map((item) => ({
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
    game: item.gameId ? String(item.gameId) : '',
    source: 'database',
  })).filter((item) => item.market && na(item.description) !== 'N/A')
}

export function mergeInstallations(venues: FtVenue[], catalog: Catalog, lookups: Lookups): FtInstallation[] {
  const rows: FtInstallation[] = SNAPSHOT.installations.map((item) => ({ ...item, source: item.source || 'snapshot' }))
  const seen = new Set(rows.map((item) => `${item.venue}|${cleanName(item.game).toLowerCase()}`))
  venues.forEach((venue) => {
    const dbId = venueDbId(lookups, venue)
    if (!dbId) return
    lookups.trialGames.filter((item) => item.venueId === dbId).forEach((trial) => {
      ;(trial.games || []).forEach((gameName) => {
        const key = `${venue.id}|${cleanName(gameName).toLowerCase()}`
        if (!gameName || seen.has(key)) return
        seen.add(key)
        rows.push({
          id: `ftg-${trial.id}-${venue.id}`,
          market: venue.market,
          venue: venue.id,
          venueName: venue.name,
          game: gameName,
          cabinet: trial.cabinet || 'N/A',
          serial: 'N/A',
          status: trial.status || 'N/A',
          mars: trial.marsStatus || 'N/A',
          position: 'N/A',
          competitor: 'N/A',
          units: trial.machineCount ?? undefined,
          liveUnits: trial.machineCount ?? undefined,
          source: 'field_trial_games',
        })
      })
    })
    const stats = lookups.venueInstallations.find((item) => item.venueId === dbId) || null
    ;(stats?.games || []).forEach((game) => {
      const key = `${venue.id}|${cleanName(game.name).toLowerCase()}`
      if (!game.name || seen.has(key)) return
      seen.add(key)
      rows.push({
        id: `dbi-${dbId}-${key.replace(/[^a-z0-9]+/g, '-')}`,
        market: venue.market,
        venue: venue.id,
        venueName: venue.name,
        game: game.name,
        cabinet: 'N/A',
        serial: 'N/A',
        status: game.live > 0 ? 'Live' : game.test > 0 ? 'Test' : 'Planned',
        mars: 'N/A',
        position: 'N/A',
        competitor: 'N/A',
        units: (game.live || 0) + (game.test || 0) + (game.planned || 0),
        liveUnits: game.live || 0,
        source: 'installations',
      })
    })
  })
  catalog.installations.forEach((item) => {
    if (!item?.venue || !item?.game) return
    const existing = rows.findIndex((row) => row.venue === item.venue && sameName(row.game, item.game))
    const record = { ...(existing >= 0 ? rows[existing] : {}), ...item, source: 'local' }
    if (existing >= 0) rows[existing] = record
    else rows.push(record)
  })
  return rows
}

export function buildData(catalog: Catalog, lookups?: Lookups): FtData {
  const venues = [
    ...applyVenueEdits(SNAPSHOT.venues, catalog.venueEdits),
    ...applyVenueEdits(catalog.venues, catalog.venueEdits),
  ]
  const games = [...SNAPSHOT.games]
  lookups?.games.forEach((game) => {
    if (!games.some((item) => sameName(item.name, game.name))) {
      games.push({ name: game.name, studio: 'N/A', cabinetType: 'N/A' })
    }
  })
  return {
    venues,
    plans: [...SNAPSHOT.plans, ...catalog.plans],
    games,
    installations: lookups ? mergeInstallations(venues, catalog, lookups) : [...SNAPSHOT.installations, ...catalog.installations],
    updates: [...SNAPSHOT.updates, ...catalog.issues, ...(lookups ? dbUpdates(lookups) : [])],
    snapshot: SNAPSHOT.snapshot,
    sources: SNAPSHOT.sources,
    partners: allPartners(catalog),
  }
}

export function nextIssueId(catalog: Catalog): string {
  const ids = [...MEXICO_ISSUES, ...catalog.issues].map((item) => Number(String(item.id || '').replace(/\D/g, ''))).filter((value) => Number.isFinite(value))
  return `I-${String((ids.length ? Math.max(...ids) : 0) + 1).padStart(2, '0')}`
}

export function emptyLookups(): Lookups {
  return {
    markets: [],
    partners: [],
    venues: [],
    people: [],
    games: [],
    cabinets: [],
    venueInstallations: [],
    trialGames: [],
    marketFacts: [],
    updates: [],
    marsStatuses: [],
    ready: false,
    error: '',
  }
}
