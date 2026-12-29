export type FtVenue = {
  id: string
  venueId?: number
  market: string
  customer: string
  name: string
  city: string
  pmm: string
  backup: string
  contract: string
  opens: string
  closes: string
  goLive: string
  casinoBenchmark: string
  zoneBenchmark: string
  frequency: string
  dataMode: string
  notes?: string
  savedAt?: string
  local?: boolean
}

export type FtPlan = {
  id?: string
  game: string
  market: string
  venue: string | null
  period: string
  status: string
  source: string
  scope: string
  savedAt?: string
  local?: boolean
}

export type FtGame = {
  name: string
  studio: string
  cabinetType: string
}

export type FtInstallation = {
  id?: string
  market: string
  venue: string
  venueName: string
  game: string
  slot?: string
  cabinet: string
  serial: string
  status: string
  mars: string
  position: string
  competitor: string
  period?: string
  units?: number | string
  liveUnits?: number | string
  issue?: string
  rag?: string
  notes?: string
  savedAt?: string
  local?: boolean
  source?: string
}

export type FtUpdate = {
  market?: string
  id?: string
  location?: string
  venue?: string
  category?: string
  description?: string
  severity?: string
  owner?: string
  status?: string
  target?: string
  dueDate?: string
  game?: string
  savedAt?: string
  local?: boolean
  source?: string
}

export type FtPerformance = {
  id: string
  market: string
  game: string
  vsCasino: string
  vsZone: string
  units: string
  savedAt?: string
  local?: boolean
}

export type FtInsight = {
  situation?: string
  outlook?: string
  player?: string
  operator?: string
  competitor?: string
  highlights?: string
  netWin?: string
  gamesPlayed?: string
  attraction?: string
  savedAt?: string
}

export type FtUpload = {
  scope: string
  names: string[]
  savedAt: string
}

export type FtSnapshot = {
  venues: FtVenue[]
  plans: FtPlan[]
  games: FtGame[]
  installations: FtInstallation[]
  updates: FtUpdate[]
  snapshot: string
  sources: { overall: string; market: string }
}

export type CatalogMarket = {
  name: string
  jurisdictionId?: number
  marketId?: number | null
  status?: string
  pmm: string
  backup: string
  notes?: string
  savedAt?: string
  local?: boolean
}

export type CatalogPartner = {
  id: string
  partnerId?: number
  market: string
  name: string
  notes?: string
  savedAt?: string
  local?: boolean
}

export type Catalog = {
  markets: CatalogMarket[]
  partners: CatalogPartner[]
  venues: FtVenue[]
  venueEdits: FtVenue[]
  installations: FtInstallation[]
  issues: FtUpdate[]
  plans: FtPlan[]
  performance: FtPerformance[]
  insights: Record<string, FtInsight>
  uploads: FtUpload[]
}

export type LookupMarket = {
  id: number
  name: string
  iso: string
  flag: string
  marketId?: number | null
  fieldTrialStatus?: string
}

export type LookupPartner = {
  id: number
  name: string
  marketIds: number[]
}

export type LookupVenue = {
  id: number
  name: string
  city: string
  partnerId: number | null
  partnerName: string
  marketId: number | null
  marketName: string
  fieldTrialStatus?: string
  trialContact?: string
  totalMachines?: number | null
  fieldTrialLocation?: boolean
}

export type LookupPerson = {
  id: number
  name: string
  jobtitle: string
}

export type LookupGame = {
  id: number
  name: string
  platform: string
}

export type LookupCabinet = {
  id: number
  name: string
  formFactor: string
}

export type LookupVenueGame = {
  name: string
  live: number
  test: number
  planned: number
}

export type LookupVenueInstallation = {
  venueId: number
  live: number
  test: number
  planned: number
  techRating: string | null
  games: LookupVenueGame[]
}

export type LookupTrialGame = {
  id: number
  venueId: number
  games: string[]
  cabinet: string
  machineCount: number | null
  trialDate: string
  status: string
  statusUpdate: string
  marsStatus: string
  marsUpdate: string
  remarks: string
}

export type LookupMarketFacts = {
  market: string
  status: string
  notes: string
  immediate: string
  mediumTerm: string
  opportunities: string
  topGamesComment: string
  perfComment: string
  emergingCompetitors: string
  topCompetitors: Array<Record<string, string>>
  topGames: Array<Record<string, string>>
  perfMetrics: Array<Record<string, string>>
}

export type LookupUpdate = {
  id: number
  gameId: number | null
  market: string
  scope: string
  situation: string
  outlook: string
  issues: string
  risk: string
  owner: string
  status: string
  target: string
  operatorFeedback: string
  playerFeedback: string
}

export type LookupsPayload = {
  markets: LookupMarket[]
  partners: LookupPartner[]
  venues: LookupVenue[]
  people: LookupPerson[]
  games?: LookupGame[]
  cabinets?: LookupCabinet[]
  venueInstallations?: LookupVenueInstallation[]
  trialGames?: LookupTrialGame[]
  marketFacts?: LookupMarketFacts[]
  updates?: LookupUpdate[]
  marsStatuses?: string[]
}

export type Lookups = {
  markets: LookupMarket[]
  partners: LookupPartner[]
  venues: LookupVenue[]
  people: LookupPerson[]
  games: LookupGame[]
  cabinets: LookupCabinet[]
  venueInstallations: LookupVenueInstallation[]
  trialGames: LookupTrialGame[]
  marketFacts: LookupMarketFacts[]
  updates: LookupUpdate[]
  marsStatuses: string[]
  ready: boolean
  error: string
}

export type FtData = {
  venues: FtVenue[]
  plans: FtPlan[]
  games: FtGame[]
  installations: FtInstallation[]
  updates: FtUpdate[]
  snapshot: string
  sources: { overall: string; market: string }
  partners: CatalogPartner[]
}

export type FtView = 'overall' | 'market' | 'game' | 'planner' | 'upload'

export type SetupKind = '' | 'market' | 'partner' | 'venue' | 'installation' | 'issue' | 'plan' | 'performance' | 'insights'

export const MARKET_PHASES = ['planned', 'intended', 'live', 'stopped'] as const
export const MEXICO_ISSUES = [
  { id: 'I-01', location: 'Atizapan', category: 'Data / MARS', description: 'Need to restore connection to MARS for Data collection', severity: 'Medium', owner: 'PM', status: 'In progress', target: '06.11' },
  { id: 'I-02', location: 'All', category: 'MARS connection', description: 'Switch to direct connection for non GA Games', severity: 'Low', owner: 'Tech team', status: 'In progress', target: '15.11' },
]
export const VENUE_STATUS: Record<string, { units: number; live: string; mars: string; issue: string; rag: string }> = {
  v7: { units: 8, live: '8 / 8', mars: 'Receiving data', issue: 'N/A', rag: 'Green' },
  v8: { units: 8, live: '8 / 8', mars: 'Receiving data', issue: 'N/A', rag: 'Green' },
  v9: { units: 8, live: '6 / 6', mars: 'Issue detected', issue: '+2 weeks', rag: 'Amber' },
}
export const MARKET_SNAPSHOT: Record<string, [number | string, string, number | string]> = {
  Mexico: [50, '16 / 16', 3],
  Italy: [50, '8 / 8', 2],
  France: [0, '0 / 8', 0],
}
