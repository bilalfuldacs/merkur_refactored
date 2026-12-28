import { useEffect, useMemo, useRef, useState } from 'react'
import type { FormEvent, KeyboardEvent, ReactNode, RefObject } from 'react'
import CalendarMonthOutlinedIcon from '@mui/icons-material/CalendarMonthOutlined'
import CasinoOutlinedIcon from '@mui/icons-material/CasinoOutlined'
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined'
import ScienceOutlinedIcon from '@mui/icons-material/ScienceOutlined'
import SpeedOutlinedIcon from '@mui/icons-material/SpeedOutlined'
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined'
import AccessTimeOutlinedIcon from '@mui/icons-material/AccessTimeOutlined'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import { getFieldTrialCatalog, getFieldTrialLookups, saveFieldTrialCatalog } from '@/api/fieldTrials'
import { getTableRowHistory, uploadTableAsset } from '@/api'
import type { TableHistoryRevision } from '@/api'
import { AppFooter, AppHeader, CrumbHome, PageBackground } from '@/components/layout'
import {
  addLocalAssets,
  downloadLocalAsset,
  formatAssetSize,
  listLocalAssets,
  marketAssetKey,
  partnerAssetKey,
  removeLocalAsset,
  venueAssetKey,
} from '@/fieldTrials/assets'
import type { LocalAsset } from '@/fieldTrials/assets'
import {
  SEED_MARKET_TABS,
  buildData,
  cleanName,
  customerTabsFor,
  catalogHasRecords,
  clearLegacyCatalog,
  emptyCatalog,
  emptyLookups,
  lookupMarket,
  lookupPartnersForMarket,
  lookupVenuesFor,
  marketNames,
  marketPeople,
  marketTabNames,
  na,
  nextIssueId,
  partnerAlreadyRecorded,
  partnerDbId,
  partnersForMarket,
  parseCatalog,
  personLabel,
  readLegacyCatalog,
  sameName,
  saveVenueRecord,
  tabId,
  uniq,
  upsertById,
  upsertPartner,
  venueAlreadyRecorded,
  venueDbId,
  venuesForMarket,
} from '@/fieldTrials/catalog'
import {
  gameTitleOptions as titleOptions,
  installationPeriod,
  isClosedIssue,
  marketFacts,
  marketInsight,
  marketIssuesList,
  marketLiveSummary,
  marketOutlook,
  marketRecord,
  marketSituation,
  marketUpdate,
  parsePeriod,
  perfMetric,
  periodFromParts,
  periodMatchesFilter,
  planningYears,
  quarterFromDate,
  snapshotFallback,
  tableSummary,
  venueMetrics,
} from '@/fieldTrials/metrics'
import { SNAPSHOT } from '@/fieldTrials/snapshot'
import type {
  Catalog,
  CatalogMarket,
  CatalogPartner,
  FtData,
  FtGame,
  FtInstallation,
  FtPlan,
  FtUpdate,
  FtVenue,
  FtView,
  Lookups,
  SetupKind,
} from '@/fieldTrials/types'
import { MARKET_PHASES } from '@/fieldTrials/types'
import { useI18n } from '@/i18n'
import { APP_PATHS, useAppPath } from '@/routing'
import '@/fieldTrials/fieldTrials.css'

const MARKET_SECTIONS = ['Overview', 'Installations', 'Current & Upcoming Games', 'Issues & Escalations', 'Performance & Market Insights']
const ISSUE_SECTIONS = ['Current issues', 'Resolved issues']
const SCREENS = ['Portrait Screen', 'Multi Screen', 'Screen not assigned']
const SETUP_LABELS: Record<Exclude<SetupKind, ''>, string> = {
  market: 'Market',
  partner: 'Business partner',
  venue: 'Venue',
  installation: 'Installation',
  issue: 'Issue',
  plan: 'Plan',
  performance: 'Performance',
  insights: 'Insights',
}

type PageState = {
  view: FtView
  customerIndex: number
  marketSection: number
  issueSection: number
  market: string
  venue: string
  game: string
  studioIndex: number
  gameQuery: string
  issue: string
  plannerMode: 'Games' | 'Markets' | 'Venues'
  plannerSort: string
  plannerStudio: string
  plannerScreen: string
  page: number
  year: string
  quarter: string
}

type SetupForm = {
  market: string
  marketId: string
  partnerId: string
  partner: string
  venueId: string
  venue: string
  pmm: string
  backup: string
  opens: string
  closes: string
  goLive: string
  contract: string
  notes: string
  status: string
  city: string
  casino: string
  zone: string
  frequency: string
  dataMode: string
  game: string
  units: string
  liveUnits: string
  cabinet: string
  serial: string
  mars: string
  position: string
  competitor: string
  issue: string
  rag: string
  location: string
  category: string
  description: string
  severity: string
  owner: string
  target: string
  year: string
  quarter: string
  vsCasino: string
  vsZone: string
  netWin: string
  gamesPlayed: string
  attraction: string
  situation: string
  outlook: string
  player: string
  operator: string
  competitorInsight: string
  highlights: string
}

const initialState: PageState = {
  view: 'overall',
  customerIndex: 0,
  marketSection: 0,
  issueSection: 0,
  market: 'All',
  venue: 'All',
  game: 'All',
  studioIndex: 0,
  gameQuery: '',
  issue: 'All',
  plannerMode: 'Games',
  plannerSort: 'A–Z',
  plannerStudio: 'All studios',
  plannerScreen: 'All screen types',
  page: 0,
  year: '2027',
  quarter: 'All',
}

function emptyForm(): SetupForm {
  return {
    market: '',
    marketId: '',
    partnerId: '',
    partner: '',
    venueId: '',
    venue: '',
    pmm: '',
    backup: '',
    opens: '',
    closes: '',
    goLive: '',
    contract: 'N/A',
    notes: '',
    status: 'planned',
    city: '',
    casino: '',
    zone: '',
    frequency: '',
    dataMode: '',
    game: '',
    units: '',
    liveUnits: '',
    cabinet: '',
    serial: '',
    mars: '',
    position: '',
    competitor: '',
    issue: '',
    rag: '',
    location: 'All',
    category: '',
    description: '',
    severity: 'Medium',
    owner: '',
    target: '',
    year: '2027',
    quarter: 'Q1',
    vsCasino: '',
    vsZone: '',
    netWin: '',
    gamesPlayed: '',
    attraction: '',
    situation: '',
    outlook: '',
    player: '',
    operator: '',
    competitorInsight: '',
    highlights: '',
  }
}

function studioOf(game: FtGame): string {
  return na(game.studio) === 'N/A' ? 'Studio not assigned' : game.studio
}

function portfolioGames(data: FtData): FtGame[] {
  return uniq([...data.games.map((game) => game.name), ...data.installations.map((item) => item.game), ...data.plans.map((plan) => plan.game)])
    .map((name) => data.games.find((game) => game.name === name) || { name, studio: 'N/A', cabinetType: 'N/A' })
    .sort((a, b) => a.name.localeCompare(b.name))
}

function studioTabsFor(games: FtGame[]): Array<string | null> {
  const names = uniq(games.map(studioOf)).sort((a, b) => a.localeCompare(b))
  return [...names.filter((name) => name !== 'Studio not assigned'), null, ...names.filter((name) => name === 'Studio not assigned')]
}

function known(value: unknown): string {
  return na(value) === 'N/A' ? '' : String(value)
}

function Kpi({ label, value, sub, onClick }: { label: string; value: ReactNode; sub: string; onClick?: () => void }) {
  return (
    <div
      className={`ft-kpi${onClick ? ' is-click' : ''}`}
      onClick={onClick}
      onKeyDown={onClick ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onClick() } } : undefined}
      tabIndex={onClick ? 0 : undefined}
      role={onClick ? 'button' : undefined}
    >
      <span className="ft-kpi-label">{label}</span>
      <span className="ft-kpi-value">{value}</span>
      <span className="ft-kpi-sub">{sub}</span>
    </div>
  )
}

function Pill({ children, tone }: { children: ReactNode; tone?: string }) {
  return <span className={`ft-pill${tone ? ` ${tone}` : ''}`}>{children}</span>
}

function StatusBadge({ value }: { value: unknown }) {
  const text = String(value ?? '').toLowerCase()
  const tone = text.includes('issue') || text === 'planned' ? 'is-amber' : text === 'installed' ? 'is-green' : ''
  return <Pill tone={tone}>{na(value)}</Pill>
}

function Btn({ children, onClick, className = 'btn btn-outline-secondary btn-sm' }: { children: ReactNode; onClick: () => void; className?: string }) {
  return <button type="button" className={className} onClick={onClick}>{children}</button>
}

export default function FieldTrialsPage() {
  const { t } = useI18n()
  const { navigate } = useAppPath()
  const contentRef = useRef<HTMLDivElement>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [catalog, setCatalog] = useState<Catalog>(() => emptyCatalog())
  const [lookups, setLookups] = useState<Lookups>(emptyLookups)
  const [state, setState] = useState<PageState>(initialState)
  const [lastMarket, setLastMarket] = useState(SEED_MARKET_TABS[0])
  const [setupKind, setSetupKind] = useState<SetupKind>('')
  const [setupError, setSetupError] = useState('')
  const [form, setForm] = useState<SetupForm>(emptyForm)
  const [setupMode, setSetupMode] = useState<'create' | 'edit'>('create')
  const [setupTab, setSetupTab] = useState<'record' | 'assets' | 'history'>('record')
  const [setupSaved, setSetupSaved] = useState(false)
  const [editKey, setEditKey] = useState('')
  const [pendingFiles, setPendingFiles] = useState<File[]>([])
  const [localAssets, setLocalAssets] = useState<LocalAsset[]>([])
  const [history, setHistory] = useState<TableHistoryRevision[] | null>(null)
  const [historyError, setHistoryError] = useState('')
  const [openPartner, setOpenPartner] = useState('')
  const [uploadNotice, setUploadNotice] = useState<ReactNode>(null)

  const data = useMemo(() => buildData(catalog, lookups), [catalog, lookups])
  const markets = useMemo(() => marketNames(catalog), [catalog])
  const marketTabs = useMemo(() => marketTabNames(catalog), [catalog])
  const games = useMemo(() => portfolioGames(data), [data])
  const studioTabs = useMemo(() => studioTabsFor(games), [games])

  useEffect(() => {
    document.title = `${t('pages.fieldTrials', 'Field Trials')} | MERKURflow`
    return () => {
      document.title = 'MERKURflow'
    }
  }, [t])

  useEffect(() => {
    let cancelled = false
    void getFieldTrialCatalog()
      .then(async (payload) => {
        if (cancelled) return
        let next = parseCatalog(payload)
        const legacy = readLegacyCatalog()
        if (legacy && !catalogHasRecords(next) && catalogHasRecords(legacy)) {
          next = parseCatalog(await saveFieldTrialCatalog(legacy))
          clearLegacyCatalog()
        } else if (legacy) {
          clearLegacyCatalog()
        }
        if (!cancelled) setCatalog(next)
      })
      .catch(() => {
        if (!cancelled) setSetupError('Field Trial records could not be loaded from the database.')
      })
    void getFieldTrialLookups()
      .then((payload) => {
        if (cancelled) return
        setLookups({
          markets: Array.isArray(payload.markets) ? payload.markets : [],
          partners: Array.isArray(payload.partners) ? payload.partners : [],
          venues: Array.isArray(payload.venues) ? payload.venues : [],
          people: Array.isArray(payload.people) ? payload.people : [],
          games: Array.isArray(payload.games) ? payload.games : [],
          cabinets: Array.isArray(payload.cabinets) ? payload.cabinets : [],
          venueInstallations: Array.isArray(payload.venueInstallations) ? payload.venueInstallations : [],
          trialGames: Array.isArray(payload.trialGames) ? payload.trialGames : [],
          marketFacts: Array.isArray(payload.marketFacts) ? payload.marketFacts : [],
          updates: Array.isArray(payload.updates) ? payload.updates : [],
          marsStatuses: Array.isArray(payload.marsStatuses) ? payload.marsStatuses : [],
          ready: true,
          error: '',
        })
      })
      .catch(() => {
        if (!cancelled) {
          setLookups((current) => ({ ...current, ready: false, error: 'MERKUR database dropdowns could not be loaded.' }))
        }
      })
    return () => {
      cancelled = true
    }
  }, [])

  function patch(next: Partial<PageState>) {
    setState((current) => ({ ...current, ...next }))
  }

  function patchForm(next: Partial<SetupForm>) {
    setForm((current) => ({ ...current, ...next }))
  }

  function setView(view: FtView, market?: string, venue?: string, game?: string) {
    setState((current) => {
      const prior = current.view
      const next = { ...current, view, page: 0 }
      if (view === 'market') {
        const chosen = market && marketTabs.includes(market) ? market : lastMarket
        if (prior !== 'market') next.issue = 'All'
        if (current.market !== chosen || prior !== 'market') {
          next.customerIndex = 0
          next.issueSection = 0
        }
        if (venue && venue !== 'All') next.marketSection = 1
        else if (prior !== 'market') next.marketSection = 0
        next.market = chosen
        next.venue = venue || 'All'
        next.game = 'All'
        setLastMarket(chosen)
      } else {
        if (view === 'planner') {
          next.market = market && marketTabs.includes(market) ? market : 'All'
          next.venue = venue || 'All'
          next.game = game || 'All'
        }
        if (view === 'overall' && prior === 'market') {
          Object.assign(next, { market: 'All', venue: 'All', game: 'All', issue: 'All' })
        }
        if (market !== undefined) next.market = market
        if (venue !== undefined) next.venue = venue
        if (game !== undefined) next.game = game
      }
      return next
    })
  }

  function visibleMarketTabs() {
    return state.view === 'planner' ? ['All', ...marketTabs] : marketTabs
  }

  function pickMarket(market: string) {
    if (!visibleMarketTabs().includes(market)) return
    setOpenPartner('')
    if (state.view === 'planner') {
      patch({ market, venue: 'All', page: 0 })
    } else {
      setView('market', market)
    }
    contentRef.current?.scrollTo({ top: 0 })
  }

  function resetFilters() {
    patch({
      market: state.view === 'market' ? lastMarket : 'All',
      venue: 'All',
      game: 'All',
      studioIndex: 0,
      gameQuery: '',
      issue: 'All',
      quarter: 'All',
      page: 0,
    })
  }

  function selectedSetupMarket() {
    if (state.view === 'market' && marketTabs.includes(state.market)) return state.market
    return lastMarket
  }

  function assetKey(kind: SetupKind, market: string, partnerName: string, venueId: string) {
    if (kind === 'market' || kind === 'issue' || kind === 'plan' || kind === 'performance' || kind === 'insights') return marketAssetKey(market)
    if (kind === 'venue' || kind === 'installation') return venueAssetKey(venueId)
    if (kind === 'partner') return partnerAssetKey(market, partnerName)
    return ''
  }

  async function refreshLocalAssets(kind: SetupKind, market: string, partnerName: string, venueId: string) {
    const key = assetKey(kind, market, partnerName, venueId)
    if (!key) {
      setLocalAssets([])
      return
    }
    try {
      setLocalAssets(await listLocalAssets(key))
    } catch {
      setLocalAssets([])
    }
  }

  function assetTarget(kind: SetupKind, market: string, partnerName: string, venue: FtVenue | null) {
    if (kind === 'market' || kind === 'issue' || kind === 'plan' || kind === 'performance' || kind === 'insights') {
      const lookup = lookupMarket(lookups, market)
      return lookup?.marketId ? { table: 'markets_landbased', id: lookup.marketId } : null
    }
    if (kind === 'partner') {
      const id = partnerDbId(lookups, partnersForMarket(data, market).find((partner) => sameName(partner.name, partnerName)) || { id: '', market, name: partnerName, partnerId: Number(form.partnerId) || undefined })
      return id ? { table: 'partners', id } : null
    }
    const id = venue ? venueDbId(lookups, venue) : 0
    return id ? { table: 'venues', id } : null
  }

  async function persistPendingAssets(kind: SetupKind, market: string, partnerName: string, venue: FtVenue | null) {
    const files = pendingFiles
    if (!files.length) return
    const key = assetKey(kind, market, partnerName, venue?.id || '')
    if (key) await addLocalAssets(key, files)
    const target = assetTarget(kind, market, partnerName, venue)
    if (target) {
      for (const file of files) {
        try {
          await uploadTableAsset(target.table, target.id, { file, tlp: 'clear' })
        } catch {
          // Local Field Trial assets stay available even if the table upload is rejected.
        }
      }
    }
    setPendingFiles([])
    await refreshLocalAssets(kind, market, partnerName, venue?.id || '')
  }

  async function loadHistory(marketName: string) {
    const lookup = lookupMarket(lookups, marketName)
    if (!lookup?.marketId) {
      setHistory([])
      setHistoryError('No land-based market record is available for history.')
      return
    }
    setHistory(null)
    setHistoryError('')
    try {
      setHistory(await getTableRowHistory('markets_landbased', lookup.marketId))
    } catch {
      setHistory([])
      setHistoryError('History could not be loaded.')
    }
  }

  function defaultPeriod() {
    const year = state.view === 'planner' && state.year !== 'All' ? state.year : '2027'
    const quarter = state.view === 'planner' && state.quarter !== 'All' ? state.quarter : 'Q1'
    return { year, quarter }
  }

  function openSetup(kind: SetupKind) {
    const market = selectedSetupMarket()
    const people = marketPeople(catalog, market)
    const partners = partnersForMarket(data, market)
    const period = defaultPeriod()
    const insight = marketInsight(catalog, market)
    const facts = marketFacts(lookups, market)
    const venue = state.venue !== 'All' ? data.venues.find((item) => item.id === state.venue) : null
    setSetupKind(kind)
    setSetupMode('create')
    setSetupTab('record')
    setSetupSaved(false)
    setEditKey('')
    setPendingFiles([])
    setLocalAssets([])
    setHistory(null)
    setHistoryError('')
    setSetupError(lookups.ready ? '' : (lookups.error || 'MERKUR database dropdowns are still loading.'))
    setForm({
      ...emptyForm(),
      market,
      partner: partners[0]?.name || '',
      venue: venue?.id || '',
      pmm: kind === 'venue' && na(people.pmm) !== 'N/A' ? people.pmm : '',
      backup: kind === 'venue' && na(people.backup) !== 'N/A' ? people.backup : '',
      location: venue?.name || 'All',
      year: period.year,
      quarter: period.quarter,
      situation: insight.situation || marketSituation(catalog, lookups, market),
      outlook: insight.outlook || marketOutlook(catalog, lookups, market),
      player: insight.player || marketUpdate(lookups, market, 'playerFeedback'),
      operator: insight.operator || marketUpdate(lookups, market, 'operatorFeedback'),
      competitorInsight: insight.competitor || tableSummary(facts?.topCompetitors, ['Manufacturer', 'Estimated Slots', 'Trend']) || facts?.emergingCompetitors || '',
      highlights: insight.highlights || facts?.topGamesComment || facts?.opportunities || '',
    })
    void refreshLocalAssets(kind, market, partners[0]?.name || '', venue?.id || '')
  }

  function openMarketRecord(marketName: string) {
    const local = marketRecord(catalog, marketName)
    const lookup = lookupMarket(lookups, marketName)
    const people = marketPeople(catalog, marketName)
    setSetupKind('market')
    setSetupMode('edit')
    setSetupTab('record')
    setSetupSaved(true)
    setEditKey(marketName)
    setPendingFiles([])
    setSetupError('')
    setForm({
      ...emptyForm(),
      market: marketName,
      marketId: String(local?.jurisdictionId || lookup?.id || ''),
      status: local?.status || lookup?.fieldTrialStatus || 'planned',
      pmm: known(local?.pmm || people.pmm),
      backup: known(local?.backup || people.backup),
      notes: local?.notes || '',
    })
    void refreshLocalAssets('market', marketName, '', '')
    void loadHistory(marketName)
  }

  function openEditPartner(partner: CatalogPartner) {
    setSetupKind('partner')
    setSetupMode('edit')
    setSetupTab('record')
    setSetupSaved(true)
    setEditKey(partner.id)
    setPendingFiles([])
    setSetupError('')
    setForm({
      ...emptyForm(),
      market: partner.market,
      partner: partner.name,
      partnerId: String(partnerDbId(lookups, partner) || ''),
      notes: partner.notes || '',
    })
    void refreshLocalAssets('partner', partner.market, partner.name, '')
  }

  function openEditVenue(venue: FtVenue) {
    setSetupKind('venue')
    setSetupMode('edit')
    setSetupTab('record')
    setSetupSaved(true)
    setEditKey(venue.id)
    setPendingFiles([])
    setSetupError('')
    setForm({
      ...emptyForm(),
      market: venue.market,
      partner: venue.customer,
      venueId: String(venue.venueId || venueDbId(lookups, venue) || ''),
      venue: venue.id,
      pmm: known(venue.pmm),
      backup: known(venue.backup),
      opens: known(venue.opens),
      closes: known(venue.closes),
      goLive: known(venue.goLive),
      contract: venue.contract || 'N/A',
      city: known(venue.city),
      casino: known(venue.casinoBenchmark),
      zone: known(venue.zoneBenchmark),
      frequency: known(venue.frequency),
      dataMode: known(venue.dataMode),
      notes: venue.notes || '',
    })
    void refreshLocalAssets('venue', venue.market, venue.customer, venue.id)
  }

  function openEditInstallation(item: FtInstallation) {
    const period = parsePeriod(item.period || installationPeriod(item, data))
    setSetupKind('installation')
    setSetupMode('edit')
    setSetupTab('record')
    setSetupSaved(true)
    setEditKey(item.id || '')
    setPendingFiles([])
    setSetupError('')
    setForm({
      ...emptyForm(),
      market: item.market,
      venue: item.venue,
      game: item.game,
      year: period.year || '2027',
      quarter: period.quarter || 'Q1',
      units: item.units === undefined || item.units === '' ? '' : String(item.units),
      liveUnits: item.liveUnits === undefined || item.liveUnits === '' ? '' : String(item.liveUnits),
      cabinet: known(item.cabinet),
      serial: known(item.serial),
      status: known(item.status) || 'Live',
      mars: known(item.mars),
      position: known(item.position),
      competitor: known(item.competitor),
      issue: known(item.issue),
      rag: known(item.rag),
      notes: item.notes || '',
    })
    void refreshLocalAssets('installation', item.market, '', item.venue)
  }

  function openEditIssue(issue: FtUpdate) {
    setSetupKind('issue')
    setSetupMode('edit')
    setSetupTab('record')
    setSetupSaved(true)
    setEditKey(issue.id || '')
    setPendingFiles([])
    setSetupError('')
    setForm({
      ...emptyForm(),
      market: issue.market || selectedSetupMarket(),
      location: issue.location || issue.venue || 'All',
      category: known(issue.category),
      description: issue.description || '',
      severity: issue.severity || 'Medium',
      status: issue.status || 'Open',
      owner: known(issue.owner),
      target: known(issue.target),
      game: issue.game || '',
    })
  }

  function openEditPlan(plan: FtPlan) {
    const period = parsePeriod(plan.period)
    setSetupKind('plan')
    setSetupMode('edit')
    setSetupTab('record')
    setSetupSaved(true)
    setEditKey(plan.id || '')
    setPendingFiles([])
    setSetupError('')
    setForm({
      ...emptyForm(),
      market: plan.market,
      game: plan.game,
      venue: plan.venue || '',
      year: period.year || '2027',
      quarter: period.quarter || 'Q1',
      status: plan.status || 'Planned',
    })
  }

  async function persist(next: Catalog): Promise<boolean> {
    try {
      const saved = parseCatalog(await saveFieldTrialCatalog(next))
      setCatalog(saved)
      return true
    } catch {
      setSetupError('The Field Trial record could not be saved in the database.')
      return false
    }
  }

  async function saveSetup(event: FormEvent) {
    event.preventDefault()
    if (!lookups.ready) {
      setSetupError(lookups.error || 'MERKUR database dropdowns are still loading.')
      return
    }
    if (setupKind === 'market') {
      const editing = setupMode === 'edit'
      const marketId = editing ? Number(form.marketId) : Number(form.marketId)
      const lookup = lookups.markets.find((market) => market.id === marketId)
      const name = lookup?.name || form.market
      if (!name) {
        setSetupError('Select a market from the MERKUR database.')
        return
      }
      if (!editing && marketTabs.some((market) => sameName(market, name))) {
        setSetupError('That market is already in Field Trials.')
        return
      }
      const pmm = cleanName(form.pmm) || 'N/A'
      const backup = cleanName(form.backup) || 'N/A'
      if (pmm !== 'N/A' && backup !== 'N/A' && sameName(pmm, backup)) {
        setSetupError('PMM and backup PMM must be different people.')
        return
      }
      const record: CatalogMarket = {
        name,
        jurisdictionId: lookup?.id || marketId,
        marketId: lookup?.marketId || null,
        status: MARKET_PHASES.includes(form.status as typeof MARKET_PHASES[number]) ? form.status : 'planned',
        pmm,
        backup,
        notes: cleanName(form.notes),
        savedAt: new Date().toLocaleString(),
        local: true,
      }
      const marketsNext = [...catalog.markets]
      const existingIndex = marketsNext.findIndex((market) => market.jurisdictionId === record.jurisdictionId || sameName(market.name, name))
      if (existingIndex >= 0) marketsNext[existingIndex] = record
      else marketsNext.push(record)
      if (!await persist({ ...catalog, markets: marketsNext })) return
      try {
        await persistPendingAssets('market', name, '', null)
      } catch {
        setSetupError('The market was saved, but assets could not be stored.')
      }
      setSetupMode('edit')
      setSetupSaved(true)
      setEditKey(name)
      setSetupTab('assets')
      setView('market', name)
      return
    }
    const market = form.market
    if (!marketTabs.includes(market)) {
      setSetupError('Select a Field Trial market.')
      return
    }
    if (setupKind === 'issue') {
      const description = cleanName(form.description)
      if (!description) {
        setSetupError('Enter an issue description.')
        return
      }
      const record: FtUpdate = {
        id: editKey || nextIssueId(catalog),
        market,
        location: cleanName(form.location) || 'All',
        venue: cleanName(form.location) || 'All',
        category: cleanName(form.category) || 'N/A',
        description,
        severity: form.severity || 'Medium',
        owner: cleanName(form.owner) || 'N/A',
        status: form.status || 'Open',
        target: cleanName(form.target) || 'N/A',
        game: cleanName(form.game),
        savedAt: new Date().toLocaleString(),
        local: true,
        source: 'local',
      }
      if (!await persist({ ...catalog, issues: upsertById(catalog.issues, record) })) return
      setSetupSaved(true)
      setEditKey(record.id || '')
      patch({ marketSection: 3 })
      setView('market', market, state.venue !== 'All' ? state.venue : undefined)
      setSetupKind('')
      return
    }
    if (setupKind === 'plan') {
      const game = cleanName(form.game)
      if (!game) {
        setSetupError('Select a game for this plan.')
        return
      }
      const planVenue = form.venue ? venuesForMarket(data, market).find((venue) => venue.id === form.venue) : null
      if (form.venue && !planVenue) {
        setSetupError('Select a venue for this plan, or leave the venue as market level.')
        return
      }
      const period = periodFromParts(form.quarter, form.year)
      if (!parsePeriod(period).year) {
        setSetupError('Select the year and quarter for this plan.')
        return
      }
      const record: FtPlan = {
        id: editKey || `pl-${Date.now()}`,
        game,
        market,
        venue: planVenue?.id || null,
        period,
        status: form.status || 'Planned',
        source: 'Local Field Trial plan',
        scope: planVenue ? 'venue' : 'market',
        savedAt: new Date().toLocaleString(),
        local: true,
      }
      if (!await persist({ ...catalog, plans: upsertById(catalog.plans, record) })) return
      setSetupKind('')
      if (state.view === 'planner') setView('planner', market, record.venue || 'All')
      else {
        patch({ marketSection: 2 })
        setView('market', market, state.venue !== 'All' ? state.venue : undefined)
      }
      return
    }
    if (setupKind === 'performance') {
      const game = cleanName(form.game)
      if (!game) {
        setSetupError('Select a game for this performance record.')
        return
      }
      const record = {
        id: `pf-${Date.now()}`,
        market,
        game,
        vsCasino: cleanName(form.vsCasino) || 'N/A',
        vsZone: cleanName(form.vsZone) || 'N/A',
        units: cleanName(form.units) || 'N/A',
        savedAt: new Date().toLocaleString(),
        local: true,
      }
      const insight = { ...marketInsight(catalog, market) }
      insight.netWin = cleanName(form.netWin) || insight.netWin || ''
      insight.gamesPlayed = cleanName(form.gamesPlayed) || insight.gamesPlayed || ''
      insight.attraction = cleanName(form.attraction) || insight.attraction || ''
      if (!await persist({ ...catalog, performance: [...catalog.performance, record], insights: { ...catalog.insights, [market]: insight } })) return
      setSetupKind('')
      patch({ marketSection: 4 })
      setView('market', market)
      return
    }
    if (setupKind === 'insights') {
      if (!await persist({
        ...catalog,
        insights: {
          ...catalog.insights,
          [market]: {
            ...marketInsight(catalog, market),
            situation: cleanName(form.situation),
            outlook: cleanName(form.outlook),
            player: cleanName(form.player),
            operator: cleanName(form.operator),
            competitor: cleanName(form.competitorInsight),
            highlights: cleanName(form.highlights),
            savedAt: new Date().toLocaleString(),
          },
        },
      })) return
      setSetupKind('')
      setView('market', market, state.venue !== 'All' ? state.venue : undefined)
      return
    }
    if (setupKind === 'installation') {
      const venue = venuesForMarket(data, market).find((item) => item.id === form.venue) || null
      const game = cleanName(form.game)
      if (!venue) {
        setSetupError('Select a venue for this installation.')
        return
      }
      if (!game) {
        setSetupError('Select a game for this installation.')
        return
      }
      const period = periodFromParts(form.quarter, form.year)
      if (!parsePeriod(period).year) {
        setSetupError('Select the year and quarter for this installation.')
        return
      }
      const units = form.units === '' ? '' : Number(form.units)
      const liveUnits = form.liveUnits === '' ? '' : Number(form.liveUnits)
      if (units !== '' && (!Number.isFinite(units) || units < 0)) {
        setSetupError('Trial units must be zero or more.')
        return
      }
      if (liveUnits !== '' && (!Number.isFinite(liveUnits) || liveUnits < 0)) {
        setSetupError('Live units must be zero or more.')
        return
      }
      if (units !== '' && liveUnits !== '' && liveUnits > units) {
        setSetupError('Live units cannot be higher than trial units.')
        return
      }
      if (data.installations.some((item) => item.venue === venue.id && sameName(item.game, game) && item.id !== editKey)) {
        setSetupError('That game is already recorded as an installation for this venue.')
        return
      }
      const record: FtInstallation = {
        id: editKey || `li-${Date.now()}`,
        market,
        venue: venue.id,
        venueName: venue.name,
        game,
        period,
        units,
        liveUnits,
        cabinet: cleanName(form.cabinet) || 'N/A',
        serial: cleanName(form.serial) || 'N/A',
        status: form.status || 'Live',
        mars: cleanName(form.mars) || 'N/A',
        position: cleanName(form.position) || 'N/A',
        competitor: cleanName(form.competitor) || 'N/A',
        issue: cleanName(form.issue) || 'N/A',
        rag: form.rag || 'N/A',
        notes: cleanName(form.notes),
        savedAt: new Date().toLocaleString(),
        local: true,
        source: 'local',
      }
      if (!await persist({ ...catalog, installations: upsertById(catalog.installations, record) })) return
      try {
        await persistPendingAssets('installation', market, venue.customer, venue)
      } catch {
        setSetupError('The installation was saved, but assets could not be stored.')
      }
      setSetupMode('edit')
      setSetupSaved(true)
      setEditKey(record.id || '')
      setSetupTab('assets')
      patch({ marketSection: 1 })
      setView('market', market, venue.id)
      return
    }
    if (setupKind === 'partner') {
      if (setupMode === 'edit') {
        const existing = partnersForMarket(data, market).find((partner) => partner.id === editKey || sameName(partner.name, form.partner))
        if (!existing) {
          setSetupError('That business partner could not be found.')
          return
        }
        const record: CatalogPartner = {
          ...existing,
          notes: cleanName(form.notes),
          savedAt: new Date().toLocaleString(),
          partnerId: existing.partnerId || partnerDbId(lookups, existing),
          local: true,
        }
        if (!await persist(upsertPartner(catalog, record))) return
        try {
          await persistPendingAssets('partner', market, existing.name, null)
        } catch {
          setSetupError('The partner was saved, but assets could not be stored.')
          return
        }
        setSetupSaved(true)
        setSetupTab('assets')
        return
      }
      const lookup = lookupPartnersForMarket(lookups, market).find((partner) => partner.id === Number(form.partnerId))
      const name = lookup?.name || ''
      if (!name) {
        setSetupError('Select a business partner from the MERKUR database.')
        setSetupTab('record')
        return
      }
      if (partnerAlreadyRecorded(data, market, name)) {
        setSetupError('That partner is already recorded for this market.')
        return
      }
      const record: CatalogPartner = {
        id: `lp-${lookup?.id}`,
        partnerId: lookup?.id,
        market,
        name,
        notes: cleanName(form.notes),
        savedAt: new Date().toLocaleString(),
        local: true,
      }
      const nextCatalog = upsertPartner(catalog, record)
      if (!await persist(nextCatalog)) return
      try {
        await persistPendingAssets('partner', market, name, null)
      } catch {
        setSetupError('The partner was saved, but assets could not be stored.')
      }
      setSetupMode('edit')
      setSetupSaved(true)
      setEditKey(record.id)
      patchForm({ partner: name })
      setSetupTab('assets')
      const nextData = buildData(nextCatalog, lookups)
      patch({
        customerIndex: Math.max(0, partnersForMarket(nextData, market).findIndex((partner) => sameName(partner.name, name))),
        marketSection: 0,
      })
      setOpenPartner(name)
      setView('market', market)
      return
    }
    const partner = form.partner
    if (!partner || !partnersForMarket(data, market).some((item) => sameName(item.name, partner))) {
      setSetupError('Select a business partner for this venue.')
      setSetupTab('record')
      return
    }
    if (setupMode === 'edit') {
      const existing = data.venues.find((venue) => venue.id === editKey)
      if (!existing) {
        setSetupError('That venue could not be found.')
        return
      }
      const venue: FtVenue = {
        ...existing,
        city: cleanName(form.city) || existing.city || 'N/A',
        pmm: cleanName(form.pmm) || existing.pmm || 'N/A',
        backup: cleanName(form.backup) || existing.backup || 'N/A',
        contract: form.contract || 'N/A',
        opens: cleanName(form.opens) || 'N/A',
        closes: cleanName(form.closes) || 'N/A',
        goLive: form.goLive || 'N/A',
        casinoBenchmark: cleanName(form.casino) || 'N/A',
        zoneBenchmark: cleanName(form.zone) || 'N/A',
        frequency: cleanName(form.frequency) || 'N/A',
        dataMode: cleanName(form.dataMode) || 'N/A',
        notes: cleanName(form.notes),
        venueId: existing.venueId || venueDbId(lookups, existing),
        savedAt: new Date().toLocaleString(),
      }
      const nextCatalog = saveVenueRecord(catalog, venue)
      if (!await persist(nextCatalog)) return
      try {
        await persistPendingAssets('venue', market, partner, venue)
      } catch {
        setSetupError('The venue was saved, but assets could not be stored.')
        return
      }
      setSetupSaved(true)
      setSetupTab('assets')
      return
    }
    const lookupVenue = lookups.venues.find((venue) => venue.id === Number(form.venueId)) || null
    const allowedVenues = lookupVenuesFor(lookups, data, market, partner)
    if (!lookupVenue || !allowedVenues.some((venue) => venue.id === lookupVenue.id)) {
      setSetupError('Select a venue from the MERKUR database.')
      setSetupTab('record')
      return
    }
    if (venueAlreadyRecorded(data, market, lookupVenue)) {
      setSetupError('That venue is already recorded for this market.')
      return
    }
    const venue: FtVenue = {
      id: `lv-${lookupVenue.id}`,
      venueId: lookupVenue.id,
      market,
      customer: partner,
      name: lookupVenue.name,
      city: cleanName(form.city) || lookupVenue.city || 'N/A',
      pmm: cleanName(form.pmm) || marketPeople(catalog, market).pmm || 'N/A',
      backup: cleanName(form.backup) || marketPeople(catalog, market).backup || 'N/A',
      contract: form.contract || 'N/A',
      opens: cleanName(form.opens) || 'N/A',
      closes: cleanName(form.closes) || 'N/A',
      goLive: form.goLive || 'N/A',
      casinoBenchmark: cleanName(form.casino) || 'N/A',
      zoneBenchmark: cleanName(form.zone) || 'N/A',
      frequency: cleanName(form.frequency) || 'N/A',
      dataMode: cleanName(form.dataMode) || 'N/A',
      notes: cleanName(form.notes),
      savedAt: new Date().toLocaleString(),
      local: true,
    }
    const nextCatalog = { ...catalog, venues: [...catalog.venues, venue] }
    if (!await persist(nextCatalog)) return
    try {
      await persistPendingAssets('venue', market, partner, venue)
    } catch {
      setSetupError('The venue was saved, but assets could not be stored.')
    }
    setSetupMode('edit')
    setSetupSaved(true)
    setEditKey(venue.id)
    setSetupTab('assets')
    const nextData = buildData(nextCatalog, lookups)
    setState((current) => ({
      ...current,
      view: 'market',
      market,
      venue: venue.id,
      game: 'All',
      marketSection: 1,
      customerIndex: Math.max(0, customerTabsFor(nextData, market).findIndex((item) => sameName(item, partner))),
      page: 0,
    }))
    setLastMarket(market)
    setOpenPartner(partner)
  }

  function onTabKeys(event: KeyboardEvent, index: number, count: number, pick: (next: number) => void) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? count - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + count) % count
    pick(next)
  }

  const labels: Record<FtView, string> = {
    overall: 'Overall Field Trial Dashboard',
    market: 'Market Details',
    game: 'Game Details',
    planner: 'Interactive Field Trial Planner',
    upload: 'Data Management & Upload',
  }

  const views: Array<[FtView, ReactNode, string]> = [
    ['overall', <SpeedOutlinedIcon key="o" fontSize="inherit" />, 'Overall Dashboard'],
    ['market', <FlagOutlinedIcon key="m" fontSize="inherit" />, 'Market Details'],
    ['game', <CasinoOutlinedIcon key="g" fontSize="inherit" />, 'Game Details'],
    ['planner', <CalendarMonthOutlinedIcon key="p" fontSize="inherit" />, 'Field Trial Planner'],
    ['upload', <UploadFileOutlinedIcon key="u" fontSize="inherit" />, 'Data Management'],
  ]

  const selectedLookupVenue = lookups.venues.find((venue) => venue.id === Number(form.venueId)) || null
  const availableMarkets = lookups.markets.filter((market) => !marketTabs.some((name) => sameName(name, market.name)))
  const availablePartners = lookupPartnersForMarket(lookups, form.market).filter((partner) => !partnerAlreadyRecorded(data, form.market, partner.name))
  const setupPartners = partnersForMarket(data, form.market)
  const availableVenues = lookupVenuesFor(lookups, data, form.market, form.partner).filter((venue) => !venueAlreadyRecorded(data, form.market, venue))
  const gameOptions = titleOptions(data, lookups, form.game)
  const saveDisabled = setupMode !== 'edit' && (
    !lookups.ready
    || (setupKind === 'market' && !availableMarkets.length)
    || (setupKind === 'partner' && !availablePartners.length)
    || (setupKind === 'venue' && (!setupPartners.length || !availableVenues.length))
    || (setupKind === 'installation' && !venuesForMarket(data, form.market).length)
  )
  const showAssetTabs = ['market', 'partner', 'venue', 'installation', 'issue', 'plan', 'performance', 'insights'].includes(setupKind)
  const showHistoryTab = setupKind === 'market'

  return (
    <PageBackground>
      <AppHeader variant="brand" />
      <Box component="main" sx={{ flex: 1, px: { xs: 2, md: 3, lg: 4 }, py: { xs: 1.5, md: 2 } }}>
        <Box sx={{ maxWidth: 1400, mx: 'auto', width: '100%' }}>
          <div className="ft ft-page" id="ft-app" data-cy="field-trials">
          <nav aria-label={t('common.breadcrumb', 'Breadcrumb')} className="ft-crumb small text-secondary mb-2">
            <button type="button" onClick={() => navigate(APP_PATHS.home)}><CrumbHome /></button>
            <span>/</span>
            <button type="button" onClick={() => navigate(APP_PATHS.reports)}>{t('pages.reports', 'Reports')}</button>
            <span>/</span>
            <span>{t('pages.fieldTrials', 'Field Trials')}</span>
          </nav>

          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2, mb: 2 }}>
            <Box>
              <Typography
                component="h1"
                id="ft-title"
                sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 800, fontSize: { xs: 24, md: 30 }, lineHeight: 1.15, mb: 0.5 }}
              >
                <ScienceOutlinedIcon sx={{ color: 'merkur.pink', fontSize: 28 }} />
                {labels[state.view]}
              </Typography>
              <Typography color="text.secondary" id="ft-subtitle">
                {state.view === 'overall'
                  ? 'Consolidated overview · source-based snapshot'
                  : state.view === 'upload'
                    ? 'Controlled import workflow · demonstration only'
                    : 'Explore markets, venues, games and planning'}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: { xs: 'flex-start', md: 'flex-end' }, gap: 1 }}>
              <span className="ft-snapshot"><AccessTimeOutlinedIcon fontSize="inherit" /> Source snapshot · {SNAPSHOT.snapshot}</span>
              <div className="d-flex flex-wrap gap-2" id="ft-actions">
                <button type="button" className="btn btn-primary btn-sm" data-cy="ft-add-market" onClick={() => openSetup('market')}>Add market</button>
                {state.view === 'market' ? (
                  <>
                    <button type="button" className="btn btn-outline-secondary btn-sm" data-cy="ft-add-partner" onClick={() => openSetup('partner')}>Add partner</button>
                    <button type="button" className="btn btn-outline-secondary btn-sm" data-cy="ft-add-venue" onClick={() => openSetup('venue')}>Add venue</button>
                  </>
                ) : null}
              </div>
            </Box>
          </Box>

          <div className="ft-switch d-flex flex-wrap" id="ft-views" role="tablist" aria-label="Field trial views">
            {views.map(([id, icon, label]) => (
              <button
                key={id}
                type="button"
                data-cy={`ft-view-${id}`}
                className={`btn btn-sm${state.view === id ? ' is-on' : ''}`}
                onClick={() => {
                  if (id === 'game') {
                    patch({ studioIndex: Math.max(0, studioTabs.indexOf('adp')), gameQuery: '' })
                    setView('game', undefined, undefined, 'All')
                  } else {
                    setView(id)
                  }
                }}
              >
                {icon} {label}
              </button>
            ))}
          </div>

          <div id="ft-crumb" className="ft-crumb small text-secondary mb-2">
            {state.view === 'overall' ? null : (
              <>
                <button type="button" onClick={() => setView('overall')}>Overall</button>
                <span> / {labels[state.view]}{state.market !== 'All' ? ` / ${state.market}` : ''}</span>
              </>
            )}
          </div>

          {(state.view === 'market' || state.view === 'planner') ? (
            <div id="ft-market-tabs" className="ft-market-tabs mb-2" role="tablist" aria-label="Markets">
              {visibleMarketTabs().map((market, index) => {
                const selected = market === state.market
                return (
                  <button
                    key={market}
                    type="button"
                    data-cy={`ft-market-${market}`}
                    className={`btn btn-sm ${selected ? 'is-on btn-primary' : 'btn-outline-secondary'}`}
                    role="tab"
                    id={tabId(market)}
                    aria-selected={selected}
                    aria-controls="ft-content"
                    tabIndex={selected ? 0 : -1}
                    onClick={() => pickMarket(market)}
                    onKeyDown={(event) => onTabKeys(event, index, visibleMarketTabs().length, (next) => pickMarket(visibleMarketTabs()[next]))}
                  >
                    {market === 'All' ? 'All Markets' : market}
                  </button>
                )
              })}
              {state.view === 'market' ? <Btn className="btn btn-warning btn-sm" onClick={() => openSetup('market')}>Add market</Btn> : null}
            </div>
          ) : null}

          {state.view === 'market' ? (
            <div id="ft-market-section-tabs" className="ft-section-tabs mb-2" role="tablist" aria-label="Market Details sections">
              {MARKET_SECTIONS.map((label, index) => {
                const active = index === state.marketSection
                return (
                  <button
                    key={label}
                    type="button"
                    className={`btn btn-sm ${active ? 'is-on btn-primary' : 'btn-outline-secondary'}`}
                    role="tab"
                    id={`market-section-${index}`}
                    aria-selected={active}
                    aria-controls="market-section-panel"
                    tabIndex={active ? 0 : -1}
                    onClick={() => {
                      setOpenPartner('')
                      patch({ marketSection: index, venue: 'All', issueSection: 0 })
                      contentRef.current?.scrollTo({ top: 0 })
                    }}
                    onKeyDown={(event) => onTabKeys(event, state.marketSection, MARKET_SECTIONS.length, (next) => {
                      setOpenPartner('')
                      patch({ marketSection: next, venue: 'All', issueSection: 0 })
                    })}
                  >
                    {label}
                  </button>
                )
              })}
            </div>
          ) : null}

          {!['upload', 'market'].includes(state.view) ? (
            <div id="ft-filters" className="ft-filters mb-3">
              <div className="d-flex flex-wrap gap-2 align-items-center">
                {state.view !== 'planner' ? (
                  <label className="d-flex align-items-center gap-2 mb-0">
                    Market
                    <select id="market" className="form-select form-select-sm" value={state.market} onChange={(event) => patch({ market: event.target.value, venue: 'All', page: 0 })}>
                      {['All', ...markets].map((item) => <option key={item} value={item}>{item}</option>)}
                    </select>
                  </label>
                ) : (
                  <label className="d-flex align-items-center gap-2 mb-0">
                    Venue
                    <select id="venue" className="form-select form-select-sm" value={state.venue} onChange={(event) => patch({ venue: event.target.value, page: 0 })}>
                      <option value="All">All</option>
                      {data.venues.filter((venue) => state.market === 'All' || venue.market === state.market).map((venue) => (
                        <option key={venue.id} value={venue.id}>{venue.name}</option>
                      ))}
                    </select>
                  </label>
                )}
                {['game', 'planner'].includes(state.view) ? (
                  <label className="d-flex align-items-center gap-2 mb-0">
                    Game
                    <select id="game" className="form-select form-select-sm" value={state.game} onChange={(event) => patch({ game: event.target.value, page: 0 })}>
                      {['All', ...uniq([...data.games.map((game) => game.name), ...data.installations.map((item) => item.game)]).sort()].map((item) => (
                        <option key={item} value={item}>{item}</option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <Btn onClick={resetFilters}>Reset filters</Btn>
                <Pill>{[state.view !== 'planner' && state.market !== 'All', state.venue !== 'All', state.game !== 'All'].filter(Boolean).length} active filters</Pill>
              </div>
            </div>
          ) : null}

          <div
            id="ft-content"
            ref={contentRef}
            aria-live="polite"
            data-view={state.view}
            role={state.view === 'market' || state.view === 'planner' ? 'tabpanel' : undefined}
            aria-labelledby={state.view === 'market' || state.view === 'planner' ? tabId(state.market) : undefined}
            tabIndex={state.view === 'market' || state.view === 'planner' ? 0 : undefined}
          >
            {state.view === 'overall' ? (
              <OverallView
                data={data}
                catalog={catalog}
                lookups={lookups}
                markets={markets}
                state={state}
                onMarket={(market) => setView('market', market)}
                onPlanner={() => setView('planner')}
                onAddMarket={() => openSetup('market')}
                onVenueDashboard={() => { patch({ marketSection: 1 }); setView('market', state.market) }}
              />
            ) : null}
            {state.view === 'market' ? (
              <MarketView
                data={data}
                catalog={catalog}
                lookups={lookups}
                state={state}
                openPartner={openPartner}
                onAddPartner={() => openSetup('partner')}
                onAddVenue={() => openSetup('venue')}
                onAddInstallation={() => openSetup('installation')}
                onAddIssue={() => openSetup('issue')}
                onAddPlan={() => openSetup('plan')}
                onAddPerformance={() => openSetup('performance')}
                onEditInsights={() => openSetup('insights')}
                onEditMarket={() => openMarketRecord(state.market)}
                onOpenPartner={(name) => { setOpenPartner(name); patch({ marketSection: 0, venue: 'All' }) }}
                onClosePartner={() => setOpenPartner('')}
                onEditPartner={openEditPartner}
                onEditVenue={openEditVenue}
                onEditInstallation={openEditInstallation}
                onEditIssue={openEditIssue}
                onEditPlan={openEditPlan}
                onVenue={(venue) => { setOpenPartner(venue.customer); setView('market', venue.market, venue.id) }}
                onGame={(game) => { patch({ game }); setView('game') }}
                onPlanner={() => setView('planner', state.market)}
                onPlannerVenue={() => { patch({ plannerMode: 'Venues' }); setView('planner', state.market, state.venue) }}
                onBackMarket={() => patch({ venue: 'All' })}
                onCustomer={(index) => patch({ customerIndex: index })}
                onIssueSection={(index) => patch({ issueSection: index })}
                onTabKeys={onTabKeys}
              />
            ) : null}
            {state.view === 'game' ? (
              <GameView
                data={data}
                catalog={catalog}
                games={games}
                studioTabs={studioTabs}
                state={state}
                onQuery={(gameQuery) => patch({ gameQuery })}
                onStudio={(studioIndex) => patch({ studioIndex })}
                onGame={(game) => { patch({ game }); setView('game') }}
                onBack={() => setView('game', undefined, undefined, 'All')}
                onMarket={(market) => setView('market', market)}
                onAddPerformance={() => openSetup('performance')}
                onTabKeys={onTabKeys}
              />
            ) : null}
            {state.view === 'planner' ? (
              <PlannerView
                data={data}
                games={games}
                state={state}
                onPatch={patch}
                onGame={(game) => { patch({ game }); setView('game') }}
                onMarket={(market) => setView('market', market)}
                onVenue={(id) => {
                  const venue = data.venues.find((item) => item.id === id)
                  if (venue) setView('market', venue.market, venue.id)
                }}
                onAddPlan={() => openSetup('plan')}
              />
            ) : null}
            {state.view === 'upload' ? (
              <UploadView
                markets={markets}
                catalog={catalog}
                lookupsReady={lookups.ready}
                fileRef={fileRef}
                notice={uploadNotice}
                onValidate={() => {
                  void (async () => {
                  const files = [...(fileRef.current?.files || [])]
                  const accepted = files.filter((file) => file.name.toLowerCase().endsWith('.xlsx'))
                  if (accepted.length) {
                    const overall = accepted.find((file) => /overall/i.test(file.name))
                    const uploads = [...catalog.uploads]
                    const stamp = new Date().toLocaleString()
                    if (overall) {
                      const index = uploads.findIndex((item) => item.scope === 'overall')
                      const record = { scope: 'overall', names: [overall.name], savedAt: stamp }
                      if (index >= 0) uploads[index] = record
                      else uploads.push(record)
                    }
                    markets.forEach((market) => {
                      const match = accepted.find((file) => file.name.toLowerCase().includes(market.toLowerCase()))
                      if (!match) return
                      const index = uploads.findIndex((item) => item.scope === market)
                      const record = { scope: market, names: [match.name], savedAt: stamp }
                      if (index >= 0) uploads[index] = record
                      else uploads.push(record)
                    })
                    await persist({ ...catalog, uploads })
                  }
                  setUploadNotice(files.length
                    ? files.map((file) => (
                      <div className="ft-note mt-2" key={file.name}>
                        <b>{file.name}</b>
                        {file.name.toLowerCase().endsWith('.xlsx') ? 'Selected · structural parsing not implemented' : 'Rejected · expected .xlsx'} · {Math.round(file.size / 1024)} KB · no data imported
                      </div>
                    ))
                    : <div className="ft-notice mt-2">Select at least one .xlsx file.</div>)
                  })()
                }}
              />
            ) : null}
          </div>

          <p className="small text-secondary mt-3 mb-0">Market, partner, venue, PMM, installation counts, field-trial games and market insights come from the MERKUR database. Records added on this screen are stored in the database. N/A means unavailable or not reliably derivable.</p>
        </div>
        </Box>
      </Box>
      <AppFooter />

      {setupKind ? (
        <div className="ft">
          <div className="ft-modal-backdrop" onClick={() => setSetupKind('')}>
            <div className="ft-modal" id="ft-setup-modal" data-cy="ft-setup-modal" onClick={(event) => event.stopPropagation()}>
              <form id="ft-setup-form" onSubmit={saveSetup}>
                <div className="ft-modal-header">
                  <h2 className="h5 mb-0" id="ft-setup-title">{setupMode === 'edit' ? `Edit ${SETUP_LABELS[setupKind].toLowerCase()}` : `Add ${SETUP_LABELS[setupKind].toLowerCase()}`}</h2>
                  <button type="button" className="btn-close" aria-label="Close" onClick={() => setSetupKind('')}>×</button>
                </div>
                {showAssetTabs ? (
                  <div className="ft-setup-tabs" role="tablist" aria-label="Record sections">
                    <button type="button" className={`btn btn-sm ${setupTab === 'record' ? 'is-on btn-primary' : 'btn-outline-secondary'}`} onClick={() => setSetupTab('record')}>Record</button>
                    <button type="button" className={`btn btn-sm ${setupTab === 'assets' ? 'is-on btn-primary' : 'btn-outline-secondary'}`} onClick={() => setSetupTab('assets')}>Assets</button>
                    {showHistoryTab ? (
                      <button type="button" className={`btn btn-sm ${setupTab === 'history' ? 'is-on btn-primary' : 'btn-outline-secondary'}`} onClick={() => { setSetupTab('history'); void loadHistory(form.market || selectedSetupMarket()) }}>History</button>
                    ) : null}
                  </div>
                ) : null}
                <div className="ft-modal-body" id="ft-setup-body">
                  {setupError ? <div className="ft-setup-error mb-3" role="alert">{setupError}</div> : null}
                  {showAssetTabs && setupTab === 'assets' ? (
                    <AssetPane
                      pendingFiles={pendingFiles}
                      localAssets={localAssets}
                      saved={setupSaved}
                      onPick={(files) => setPendingFiles((current) => [...current, ...files])}
                      onRemovePending={(index) => setPendingFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))}
                      onRemoveSaved={(id) => {
                        void removeLocalAsset(id).then(() => refreshLocalAssets(setupKind, form.market, form.partner, form.venue || editKey))
                      }}
                    />
                  ) : null}
                  {showHistoryTab && setupTab === 'history' ? <HistoryPane revisions={history} error={historyError} /> : null}
                  {setupTab === 'record' && setupKind === 'market' ? (
                    <>
                      <Field label="Market" hint="Markets come from the MERKUR database.">
                        {setupMode === 'edit' ? (
                          <input className="form-control" value={form.market} readOnly />
                        ) : (
                          <select id="ft-setup-market-id" className="form-select" required value={form.marketId} onChange={(event) => {
                            const lookup = lookups.markets.find((market) => market.id === Number(event.target.value))
                            patchForm({ marketId: event.target.value, status: lookup?.fieldTrialStatus || 'planned' })
                          }}>
                            <option value="">{availableMarkets.length ? 'Select a market' : 'No remaining markets'}</option>
                            {availableMarkets.map((market) => <option key={market.id} value={market.id}>{market.flag ? `${market.flag} ${market.name}` : market.name}</option>)}
                          </select>
                        )}
                      </Field>
                      <Field label="Field trial status" hint="Planned, intended, live or stopped.">
                        <select className="form-select" value={form.status} onChange={(event) => patchForm({ status: event.target.value })}>
                          {MARKET_PHASES.map((phase) => <option key={phase} value={phase}>{phase}</option>)}
                        </select>
                      </Field>
                      <Field label="PMM" hint="Optional. People come from the MERKUR database.">
                        <PeopleSelect lookups={lookups} value={form.pmm} onChange={(pmm) => patchForm({ pmm })} />
                      </Field>
                      <Field label="Backup PMM">
                        <PeopleSelect lookups={lookups} value={form.backup} onChange={(backup) => patchForm({ backup })} />
                      </Field>
                      <Field label="Notes" hint="Optional notes for this Field Trial market.">
                        <textarea className="form-control" rows={3} maxLength={500} value={form.notes} onChange={(event) => patchForm({ notes: event.target.value })} />
                      </Field>
                    </>
                  ) : null}
                  {setupTab === 'record' && setupKind === 'partner' ? (
                    <>
                      <Field label="Market" hint="The partner is added to this Field Trial market.">
                        <select id="ft-setup-market" className="form-select" required value={form.market} disabled={setupMode === 'edit'} onChange={(event) => patchForm({ market: event.target.value, partnerId: '' })}>
                          {marketTabs.map((market) => <option key={market} value={market}>{market}</option>)}
                        </select>
                      </Field>
                      <Field label="Business partner" hint="Partners come from the MERKUR database for the selected market.">
                        {setupMode === 'edit' ? (
                          <input className="form-control" value={form.partner} readOnly />
                        ) : (
                          <select id="ft-setup-partner-id" className="form-select" required value={form.partnerId} onChange={(event) => patchForm({ partnerId: event.target.value })}>
                            <option value="">{availablePartners.length ? 'Select a business partner' : 'No remaining partners for this market'}</option>
                            {availablePartners.map((partner) => <option key={partner.id} value={partner.id}>{partner.name}</option>)}
                          </select>
                        )}
                      </Field>
                      <Field label="Notes" hint="Optional notes for this Field Trial partner.">
                        <textarea className="form-control" rows={3} maxLength={500} value={form.notes} onChange={(event) => patchForm({ notes: event.target.value })} />
                      </Field>
                    </>
                  ) : null}
                  {setupTab === 'record' && setupKind === 'venue' ? (
                    <>
                      <Field label="Market">
                        <select id="ft-setup-market" className="form-select" required value={form.market} disabled={setupMode === 'edit'} onChange={(event) => {
                          const market = event.target.value
                          const people = marketPeople(catalog, market)
                          const partners = partnersForMarket(data, market)
                          patchForm({
                            market,
                            partner: partners[0]?.name || '',
                            venueId: '',
                            pmm: na(people.pmm) !== 'N/A' ? people.pmm : '',
                            backup: na(people.backup) !== 'N/A' ? people.backup : '',
                          })
                        }}>
                          {marketTabs.map((market) => <option key={market} value={market}>{market}</option>)}
                        </select>
                      </Field>
                      <Field label="Business partner" hint="A venue belongs to one partner in the selected market.">
                        {setupMode === 'edit' ? (
                          <input className="form-control" value={form.partner} readOnly />
                        ) : setupPartners.length ? (
                          <select id="ft-setup-partner" className="form-select" required value={form.partner} onChange={(event) => patchForm({ partner: event.target.value, venueId: '' })}>
                            {setupPartners.map((partner) => <option key={partner.id} value={partner.name}>{partner.name}</option>)}
                          </select>
                        ) : <div className="ft-empty">Add a business partner for this market before adding a venue.</div>}
                      </Field>
                      <Field label="Venue" hint="Venues come from the MERKUR database.">
                        {setupMode === 'edit' ? (
                          <input className="form-control" value={data.venues.find((venue) => venue.id === editKey)?.name || ''} readOnly />
                        ) : setupPartners.length ? (
                          <select id="ft-setup-venue-id" className="form-select" required value={form.venueId} onChange={(event) => {
                            const lookup = lookups.venues.find((venue) => venue.id === Number(event.target.value))
                            patchForm({ venueId: event.target.value, city: lookup?.city || '' })
                          }}>
                            <option value="">{availableVenues.length ? 'Select a venue' : 'No remaining venues for this partner'}</option>
                            {availableVenues.map((venue) => <option key={venue.id} value={venue.id}>{venue.city ? `${venue.name} · ${venue.city}` : venue.name}</option>)}
                          </select>
                        ) : <div className="ft-empty">Select a partner first.</div>}
                      </Field>
                      <Field label="City / address">
                        <input id="ft-setup-city" className="form-control" maxLength={120} readOnly={setupMode !== 'edit'} value={setupMode === 'edit' ? form.city : (form.city || selectedLookupVenue?.city || '')} onChange={(event) => patchForm({ city: event.target.value })} />
                      </Field>
                      <div className="row">
                        <div className="col-md-6"><Field label="PMM"><PeopleSelect lookups={lookups} value={form.pmm} onChange={(pmm) => patchForm({ pmm })} /></Field></div>
                        <div className="col-md-6"><Field label="Backup PMM"><PeopleSelect lookups={lookups} value={form.backup} onChange={(backup) => patchForm({ backup })} /></Field></div>
                      </div>
                      <div className="row">
                        <div className="col-md-6"><Field label="Opens"><input id="ft-setup-opens" className="form-control" maxLength={20} placeholder="10am" autoComplete="off" value={form.opens} onChange={(event) => patchForm({ opens: event.target.value })} /></Field></div>
                        <div className="col-md-6"><Field label="Closes"><input id="ft-setup-closes" className="form-control" maxLength={20} placeholder="4am" autoComplete="off" value={form.closes} onChange={(event) => patchForm({ closes: event.target.value })} /></Field></div>
                      </div>
                      <div className="row">
                        <div className="col-md-6"><Field label="First FT go-live"><input id="ft-setup-golive" className="form-control" type="date" value={form.goLive} onChange={(event) => patchForm({ goLive: event.target.value })} /></Field></div>
                        <div className="col-md-6">
                          <Field label="Contract">
                            <select id="ft-setup-contract" className="form-select" value={form.contract} onChange={(event) => patchForm({ contract: event.target.value })}>
                              <option value="N/A">N/A</option>
                              <option value="Y">Y</option>
                              <option value="N">N</option>
                            </select>
                          </Field>
                        </div>
                      </div>
                      <div className="row">
                        <div className="col-md-6"><Field label="Casino avg net win/day"><input className="form-control" maxLength={20} value={form.casino} onChange={(event) => patchForm({ casino: event.target.value })} /></Field></div>
                        <div className="col-md-6"><Field label="Zone avg net win/day"><input className="form-control" maxLength={20} value={form.zone} onChange={(event) => patchForm({ zone: event.target.value })} /></Field></div>
                      </div>
                      <div className="row">
                        <div className="col-md-6"><Field label="Data frequency"><input className="form-control" maxLength={40} placeholder="Monthly" value={form.frequency} onChange={(event) => patchForm({ frequency: event.target.value })} /></Field></div>
                        <div className="col-md-6"><Field label="Collection mode"><input className="form-control" maxLength={80} placeholder="Machine Meters + MARS" value={form.dataMode} onChange={(event) => patchForm({ dataMode: event.target.value })} /></Field></div>
                      </div>
                      <Field label="Notes">
                        <textarea className="form-control" rows={3} maxLength={500} value={form.notes} onChange={(event) => patchForm({ notes: event.target.value })} />
                      </Field>
                    </>
                  ) : null}
                  {setupTab === 'record' && setupKind === 'installation' ? (
                    <>
                      <Field label="Market">
                        {setupMode === 'edit' ? <input className="form-control" value={form.market} readOnly /> : (
                          <select className="form-select" value={form.market} onChange={(event) => patchForm({ market: event.target.value, venue: '' })}>
                            {marketTabs.map((market) => <option key={market} value={market}>{market}</option>)}
                          </select>
                        )}
                      </Field>
                      <Field label="Venue">
                        {setupMode === 'edit' ? <input className="form-control" value={data.venues.find((venue) => venue.id === form.venue)?.name || ''} readOnly /> : (
                          <select className="form-select" required value={form.venue} onChange={(event) => {
                            const venue = data.venues.find((item) => item.id === event.target.value)
                            const period = parsePeriod(quarterFromDate(venue?.goLive) || periodFromParts(form.quarter, form.year))
                            patchForm({ venue: event.target.value, year: period.year || form.year, quarter: period.quarter || form.quarter })
                          }}>
                            <option value="">{venuesForMarket(data, form.market).length ? 'Select a venue' : 'No Field Trial venues in this market'}</option>
                            {venuesForMarket(data, form.market).map((venue) => <option key={venue.id} value={venue.id}>{venue.name} · {venue.customer}</option>)}
                          </select>
                        )}
                      </Field>
                      <Field label="Game">
                        <select className="form-select" required value={form.game} onChange={(event) => patchForm({ game: event.target.value })}>
                          <option value="">{gameOptions.length ? 'Select a game' : 'No game titles available'}</option>
                          {gameOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                        </select>
                      </Field>
                      <div className="row">
                        <div className="col-md-6"><Field label="Year"><select className="form-select" value={form.year} onChange={(event) => patchForm({ year: event.target.value })}>{planningYears(data).map((year) => <option key={year} value={year}>{year}</option>)}</select></Field></div>
                        <div className="col-md-6"><Field label="Quarter"><select className="form-select" value={form.quarter} onChange={(event) => patchForm({ quarter: event.target.value })}>{['Q1', 'Q2', 'Q3', 'Q4'].map((quarter) => <option key={quarter} value={quarter}>{quarter}</option>)}</select></Field></div>
                      </div>
                      <div className="row">
                        <div className="col-md-6"><Field label="Trial units"><input className="form-control" type="number" min={0} step={1} value={form.units} onChange={(event) => patchForm({ units: event.target.value })} /></Field></div>
                        <div className="col-md-6"><Field label="Live units"><input className="form-control" type="number" min={0} step={1} value={form.liveUnits} onChange={(event) => patchForm({ liveUnits: event.target.value })} /></Field></div>
                      </div>
                      <Field label="Cabinet">
                        <select className="form-select" value={form.cabinet} onChange={(event) => patchForm({ cabinet: event.target.value })}>
                          <option value="">Select a cabinet</option>
                          {lookups.cabinets.map((cabinet) => <option key={cabinet.id} value={cabinet.name}>{cabinet.formFactor ? `${cabinet.name} · ${cabinet.formFactor}` : cabinet.name}</option>)}
                        </select>
                      </Field>
                      <Field label="Serial"><input className="form-control" maxLength={80} value={form.serial} onChange={(event) => patchForm({ serial: event.target.value })} /></Field>
                      <div className="row">
                        <div className="col-md-6">
                          <Field label="Status">
                            <select className="form-select" value={form.status} onChange={(event) => patchForm({ status: event.target.value })}>
                              {['Planned', 'Test', 'Live', 'Stopped'].map((value) => <option key={value} value={value}>{value}</option>)}
                            </select>
                          </Field>
                        </div>
                        <div className="col-md-6">
                          <Field label="MARS status">
                            <select className="form-select" value={form.mars} onChange={(event) => patchForm({ mars: event.target.value })}>
                              <option value="">Select MARS status</option>
                              {(lookups.marsStatuses.length ? lookups.marsStatuses : ['connection intended', 'installation', 'receiving data', 'issues MARS']).map((value) => <option key={value} value={value}>{value}</option>)}
                            </select>
                          </Field>
                        </div>
                      </div>
                      <Field label="Casino position"><input className="form-control" maxLength={180} value={form.position} onChange={(event) => patchForm({ position: event.target.value })} /></Field>
                      <Field label="Nearby competitor games"><input className="form-control" maxLength={180} value={form.competitor} onChange={(event) => patchForm({ competitor: event.target.value })} /></Field>
                      <div className="row">
                        <div className="col-md-6"><Field label="Issue last"><input className="form-control" maxLength={80} placeholder="+2 weeks" value={form.issue} onChange={(event) => patchForm({ issue: event.target.value })} /></Field></div>
                        <div className="col-md-6">
                          <Field label="RAG">
                            <select className="form-select" value={form.rag} onChange={(event) => patchForm({ rag: event.target.value })}>
                              <option value="">Select RAG</option>
                              {['Green', 'Amber', 'Red'].map((value) => <option key={value} value={value}>{value}</option>)}
                            </select>
                          </Field>
                        </div>
                      </div>
                      <Field label="Notes"><textarea className="form-control" rows={3} maxLength={500} value={form.notes} onChange={(event) => patchForm({ notes: event.target.value })} /></Field>
                    </>
                  ) : null}
                  {setupTab === 'record' && setupKind === 'issue' ? (
                    <>
                      <Field label="Market">
                        {setupMode === 'edit' ? <input className="form-control" value={form.market} readOnly /> : (
                          <select className="form-select" value={form.market} onChange={(event) => patchForm({ market: event.target.value })}>
                            {marketTabs.map((market) => <option key={market} value={market}>{market}</option>)}
                          </select>
                        )}
                      </Field>
                      <Field label="Location">
                        <select className="form-select" value={form.location} onChange={(event) => patchForm({ location: event.target.value })}>
                          <option value="All">All</option>
                          {venuesForMarket(data, form.market).map((venue) => <option key={venue.id} value={venue.name}>{venue.name} · {venue.customer}</option>)}
                        </select>
                      </Field>
                      <Field label="Category"><input className="form-control" maxLength={80} placeholder="Data / MARS" value={form.category} onChange={(event) => patchForm({ category: event.target.value })} /></Field>
                      <Field label="Description"><textarea className="form-control" rows={3} maxLength={500} value={form.description} onChange={(event) => patchForm({ description: event.target.value })} /></Field>
                      <div className="row">
                        <div className="col-md-6">
                          <Field label="Severity">
                            <select className="form-select" value={form.severity} onChange={(event) => patchForm({ severity: event.target.value })}>
                              {['High', 'Medium', 'Low'].map((value) => <option key={value} value={value}>{value}</option>)}
                            </select>
                          </Field>
                        </div>
                        <div className="col-md-6">
                          <Field label="Status">
                            <select className="form-select" value={form.status} onChange={(event) => patchForm({ status: event.target.value })}>
                              {['Open', 'In progress', 'Resolved', 'Closed'].map((value) => <option key={value} value={value}>{value}</option>)}
                            </select>
                          </Field>
                        </div>
                      </div>
                      <div className="row">
                        <div className="col-md-6"><Field label="Owner"><PeopleSelect lookups={lookups} value={form.owner} onChange={(owner) => patchForm({ owner })} /></Field></div>
                        <div className="col-md-6"><Field label="Target"><input className="form-control" maxLength={40} placeholder="06.11" value={form.target} onChange={(event) => patchForm({ target: event.target.value })} /></Field></div>
                      </div>
                      <Field label="Game">
                        <select className="form-select" value={form.game} onChange={(event) => patchForm({ game: event.target.value })}>
                          <option value="">Select a game</option>
                          {gameOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                        </select>
                      </Field>
                    </>
                  ) : null}
                  {setupTab === 'record' && setupKind === 'plan' ? (
                    <>
                      <Field label="Market">
                        {setupMode === 'edit' ? <input className="form-control" value={form.market} readOnly /> : (
                          <select className="form-select" value={form.market} onChange={(event) => patchForm({ market: event.target.value, venue: '' })}>
                            {marketTabs.map((market) => <option key={market} value={market}>{market}</option>)}
                          </select>
                        )}
                      </Field>
                      <Field label="Game">
                        <select className="form-select" required value={form.game} onChange={(event) => patchForm({ game: event.target.value })}>
                          <option value="">Select a game</option>
                          {gameOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                        </select>
                      </Field>
                      <Field label="Venue">
                        <select className="form-select" value={form.venue} onChange={(event) => patchForm({ venue: event.target.value })}>
                          <option value="">Market level</option>
                          {venuesForMarket(data, form.market).map((venue) => <option key={venue.id} value={venue.id}>{venue.name} · {venue.customer}</option>)}
                        </select>
                      </Field>
                      <div className="row">
                        <div className="col-md-6"><Field label="Year"><select className="form-select" value={form.year} onChange={(event) => patchForm({ year: event.target.value })}>{planningYears(data).map((year) => <option key={year} value={year}>{year}</option>)}</select></Field></div>
                        <div className="col-md-6"><Field label="Quarter"><select className="form-select" value={form.quarter} onChange={(event) => patchForm({ quarter: event.target.value })}>{['Q1', 'Q2', 'Q3', 'Q4'].map((quarter) => <option key={quarter} value={quarter}>{quarter}</option>)}</select></Field></div>
                      </div>
                      <Field label="Status">
                        <select className="form-select" value={form.status} onChange={(event) => patchForm({ status: event.target.value })}>
                          {['Planned', 'Installed', 'Cancelled'].map((value) => <option key={value} value={value}>{value}</option>)}
                        </select>
                      </Field>
                    </>
                  ) : null}
                  {setupTab === 'record' && setupKind === 'performance' ? (
                    <>
                      <Field label="Market">
                        <select className="form-select" value={form.market} onChange={(event) => patchForm({ market: event.target.value })}>
                          {marketTabs.map((market) => <option key={market} value={market}>{market}</option>)}
                        </select>
                      </Field>
                      <Field label="Game">
                        <select className="form-select" required value={form.game} onChange={(event) => patchForm({ game: event.target.value })}>
                          <option value="">Select a game</option>
                          {gameOptions.map((name) => <option key={name} value={name}>{name}</option>)}
                        </select>
                      </Field>
                      <Field label="vs casino"><input className="form-control" maxLength={20} placeholder="0.82" value={form.vsCasino} onChange={(event) => patchForm({ vsCasino: event.target.value })} /></Field>
                      <Field label="vs zone"><input className="form-control" maxLength={20} placeholder="0.80" value={form.vsZone} onChange={(event) => patchForm({ vsZone: event.target.value })} /></Field>
                      <Field label="Units"><input className="form-control" type="number" min={0} step={1} value={form.units} onChange={(event) => patchForm({ units: event.target.value })} /></Field>
                      <Field label="Avg net win"><input className="form-control" maxLength={20} value={form.netWin} onChange={(event) => patchForm({ netWin: event.target.value })} /></Field>
                      <Field label="Avg games played"><input className="form-control" maxLength={20} value={form.gamesPlayed} onChange={(event) => patchForm({ gamesPlayed: event.target.value })} /></Field>
                      <Field label="Player attraction"><input className="form-control" maxLength={20} placeholder="→" value={form.attraction} onChange={(event) => patchForm({ attraction: event.target.value })} /></Field>
                    </>
                  ) : null}
                  {setupTab === 'record' && setupKind === 'insights' ? (
                    <>
                      <Field label="Market">
                        <select className="form-select" value={form.market} onChange={(event) => {
                          const market = event.target.value
                          const insight = marketInsight(catalog, market)
                          const facts = marketFacts(lookups, market)
                          patchForm({
                            market,
                            situation: insight.situation || marketSituation(catalog, lookups, market),
                            outlook: insight.outlook || marketOutlook(catalog, lookups, market),
                            player: insight.player || marketUpdate(lookups, market, 'playerFeedback'),
                            operator: insight.operator || marketUpdate(lookups, market, 'operatorFeedback'),
                            competitorInsight: insight.competitor || tableSummary(facts?.topCompetitors, ['Manufacturer', 'Estimated Slots', 'Trend']) || facts?.emergingCompetitors || '',
                            highlights: insight.highlights || facts?.topGamesComment || facts?.opportunities || '',
                          })
                        }}>
                          {marketTabs.map((market) => <option key={market} value={market}>{market}</option>)}
                        </select>
                      </Field>
                      <Field label="Current situation"><textarea className="form-control" rows={3} maxLength={900} value={form.situation} onChange={(event) => patchForm({ situation: event.target.value })} /></Field>
                      <Field label="Outlook & next steps"><textarea className="form-control" rows={3} maxLength={900} value={form.outlook} onChange={(event) => patchForm({ outlook: event.target.value })} /></Field>
                      <Field label="Player feedback"><textarea className="form-control" rows={2} maxLength={700} value={form.player} onChange={(event) => patchForm({ player: event.target.value })} /></Field>
                      <Field label="Operator feedback"><textarea className="form-control" rows={2} maxLength={700} value={form.operator} onChange={(event) => patchForm({ operator: event.target.value })} /></Field>
                      <Field label="Competitor activity"><textarea className="form-control" rows={2} maxLength={700} value={form.competitorInsight} onChange={(event) => patchForm({ competitorInsight: event.target.value })} /></Field>
                      <Field label="Highlights"><textarea className="form-control" rows={2} maxLength={700} value={form.highlights} onChange={(event) => patchForm({ highlights: event.target.value })} /></Field>
                    </>
                  ) : null}
                </div>
                <div className="ft-modal-footer">
                  <button type="button" className="btn btn-outline-secondary" data-cy="ft-setup-cancel" onClick={() => setSetupKind('')}>Cancel</button>
                  <button type="submit" className="btn btn-primary" id="ft-setup-save" data-cy="ft-setup-save" disabled={saveDisabled}>{setupSaved ? 'Save changes' : 'Save'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </PageBackground>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <label className="form-label">{label}</label>
      {children}
      {hint ? <div className="form-text">{hint}</div> : null}
    </div>
  )
}

function PeopleSelect({ lookups, value, onChange }: { lookups: Lookups; value: string; onChange: (value: string) => void }) {
  return (
    <select className="form-select" value={value && value !== 'N/A' ? value : ''} onChange={(event) => onChange(event.target.value)}>
      <option value="">Select a person</option>
      {lookups.people.map((person) => <option key={person.id} value={person.name}>{personLabel(person)}</option>)}
      {value && value !== 'N/A' && !lookups.people.some((person) => person.name === value) ? <option value={value}>{value}</option> : null}
    </select>
  )
}

function AssetPane({
  pendingFiles, localAssets, saved, onPick, onRemovePending, onRemoveSaved,
}: {
  pendingFiles: File[]
  localAssets: LocalAsset[]
  saved: boolean
  onPick: (files: File[]) => void
  onRemovePending: (index: number) => void
  onRemoveSaved: (id: string) => void
}) {
  return (
    <div className="ft-asset-pane">
      <p className="small text-secondary">
        {saved
          ? 'Upload files for this Field Trial record. Files are stored in the database, and are also sent to the MERKUR table when a matching database record exists.'
          : 'Choose files now. They will be stored when you save this record.'}
      </p>
      <label className="btn btn-outline-secondary btn-sm mb-3">
        Choose files
        <input
          type="file"
          multiple
          hidden
          onChange={(event) => {
            const files = [...(event.target.files || [])]
            if (files.length) onPick(files)
            event.target.value = ''
          }}
        />
      </label>
      {pendingFiles.length ? (
        <ul className="ft-asset-list">
          {pendingFiles.map((file, index) => (
            <li key={`${file.name}-${index}`}>
              <span><b>{file.name}</b> · {formatAssetSize(file.size)} · pending save</span>
              <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => onRemovePending(index)}>Remove</button>
            </li>
          ))}
        </ul>
      ) : null}
      {localAssets.length ? (
        <ul className="ft-asset-list">
          {localAssets.map((asset) => (
            <li key={asset.id}>
              <span><b>{asset.name}</b> · {formatAssetSize(asset.size)}</span>
              <span className="d-flex gap-2">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => downloadLocalAsset(asset)}>Download</button>
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => onRemoveSaved(asset.id)}>Remove</button>
              </span>
            </li>
          ))}
        </ul>
      ) : !pendingFiles.length ? <div className="ft-empty">No assets have been uploaded yet.</div> : null}
    </div>
  )
}

function HistoryPane({ revisions, error }: { revisions: TableHistoryRevision[] | null; error: string }) {
  if (error) return <div className="ft-empty">{error}</div>
  if (!revisions) return <div className="ft-empty">Loading history…</div>
  if (!revisions.length) return <div className="ft-empty">There is no history for this item yet.</div>
  return (
    <div className="ft-stack">
      {revisions.map((revision) => (
        <div className="ft-note" key={`${revision.revision}-${revision.modified_at}`}>
          <b>{revision.action} · revision {revision.revision}</b>
          {revision.modified_at || 'N/A'}
          {revision.editor ? ` · ${[revision.editor.firstname, revision.editor.lastname].filter(Boolean).join(' ') || revision.editor.initials || 'Editor'}` : ''}
          {revision.changes.length ? (
            <ul className="mb-0 mt-2">
              {revision.changes.map((change) => <li key={change.key}>{change.label}: {na(change.previous)} → {na(change.current)}</li>)}
            </ul>
          ) : null}
        </div>
      ))}
    </div>
  )
}

function OverallView({
  data, catalog, lookups, markets, state, onMarket, onPlanner, onAddMarket, onVenueDashboard,
}: {
  data: FtData
  catalog: Catalog
  lookups: Lookups
  markets: string[]
  state: PageState
  onMarket: (market: string) => void
  onPlanner: () => void
  onAddMarket: () => void
  onVenueDashboard: () => void
}) {
  const vs = data.venues.filter((venue) => (state.market === 'All' || venue.market === state.market) && (state.venue === 'All' || venue.id === state.venue))
  const ps = data.plans.filter((plan) => (state.market === 'All' || plan.market === state.market) && (state.game === 'All' || plan.game === state.game))
  const scopedMarkets = state.market === 'All' ? markets : markets.filter((market) => market === state.market)
  const partners = data.partners.filter((partner) => scopedMarkets.includes(partner.market))
  const plannedGames = uniq(ps.filter((plan) => plan.status === 'Planned').map((plan) => plan.game))
  const summaries = scopedMarkets.map((market) => ({ market, ...marketLiveSummary(market, data, catalog, lookups) }))
  const live = summaries.reduce((sum, item) => sum + item.liveCount, 0)
  const units = summaries.reduce((sum, item) => sum + item.units, 0)
  const trialGames = uniq(data.installations.filter((item) => scopedMarkets.includes(item.market)).map((item) => item.game).filter((game) => na(game) !== 'N/A'))
  const cabinets = uniq(data.installations.filter((item) => scopedMarkets.includes(item.market)).map((item) => item.cabinet).filter((value) => na(value) !== 'N/A'))
  const marsKnown = summaries.reduce((sum, item) => sum + item.marsKnown, 0)
  const marsReceiving = summaries.reduce((sum, item) => sum + item.marsReceiving, 0)
  const openIssues = scopedMarkets.reduce((sum, market) => sum + marketIssuesList(catalog, lookups, market).filter((issue) => !isClosedIssue(issue)).length, 0)
  return (
    <>
      <div className="ft-kpi-layout mb-3">
        <div className="ft-kpi-group ft-kpi-group--scope" role="group" aria-label="Market scope">
          <Kpi label="Markets" value={scopedMarkets.length} sub="Field Trial markets in the database" onClick={() => onMarket(state.market === 'All' ? markets[0] : state.market)} />
          <Kpi label="Customers / partners" value={partners.length} sub="Distinct within market" />
          <Kpi label="Venues" value={vs.length} sub="Populated venue records" onClick={onVenueDashboard} />
        </div>
        <div className="ft-kpi-group ft-kpi-group--cabinets" role="group" aria-label="Cabinets and MARS">
          <Kpi label="Type of Cabinets" value={cabinets.length || 'N/A'} sub={cabinets.length ? cabinets.slice(0, 3).join(' / ') : 'Cabinet names appear after installations are recorded'} />
          <Kpi label="Cabinets live" value={units ? `${live} / ${units}` : 'N/A'} sub={units ? 'Live / trial units' : 'No verified unit counts'} />
          <Kpi label="MARS coverage" value={marsKnown ? `${Math.round((marsReceiving / marsKnown) * 100)}%` : 'N/A'} sub={marsKnown ? `${marsReceiving} of ${marsKnown} venues receiving data` : 'No verified MARS coverage'} />
        </div>
        <div className="ft-kpi-group ft-kpi-group--games" role="group" aria-label="Game planning and trials">
          <Kpi label="Games in Trials" value={trialGames.length || 'N/A'} sub={trialGames.length ? 'Distinct titles on venue installations' : 'No trial games recorded'} />
          <Kpi label="Planned games" value={plannedGames.length} sub="Distinct planned titles in 2027 market plan" onClick={onPlanner} />
        </div>
      </div>
      <div className="ft-split">
        <section className="ft-panel">
          <div className="ft-toolbar">
            <h2 className="mb-0">Market overview <Pill>Click to drill down</Pill></h2>
            <Btn className="btn btn-warning btn-sm" onClick={onAddMarket}>Add market</Btn>
          </div>
          <p className="small text-secondary">Live units, games in trial, RAG and MARS are calculated from venue installations and Field Trial records. Day is the number of days since the earliest venue go-live in that market.</p>
          <div className="ft-table-wrap">
            <table className="table ft-table">
              <thead><tr><th>Market</th><th>Live units</th><th>Day</th><th>Games in Trial</th><th>Venues listed</th><th>RAG</th><th>MARS</th></tr></thead>
              <tbody>
                {summaries.map((item) => {
                  const fallback = snapshotFallback(item.market, item)
                  return (
                    <tr key={item.market} data-action={`market:${item.market}`} onClick={() => onMarket(item.market)}>
                      <td><button type="button" className="ft-link" onClick={() => onMarket(item.market)}>{item.market}</button></td>
                      <td>{fallback.live}</td>
                      <td>{fallback.day}</td>
                      <td>{fallback.games}</td>
                      <td>{item.venues}</td>
                      <td><StatusBadge value={item.rag} /></td>
                      <td>{item.mars}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
        <section className="ft-panel">
          <h2>Current Key Highlights</h2>
          <div className="ft-stack">
            <div className="ft-note"><b>Operational status</b>{units ? `${live} of ${units} trial units are live across the selected markets.` : 'Installed, live and connected counts appear once venue installations are matched or recorded.'}</div>
            <div className="ft-note"><b>2027 planning</b>{ps.length} populated market-game allocations from the Overall Tracker and local plans. <Btn onClick={onPlanner}>Explore planner</Btn></div>
            <div className="ft-note"><b>Current situation and issues</b>{openIssues ? `${openIssues} open issue${openIssues === 1 ? '' : 's'} recorded across the selected markets.` : 'No open issues are recorded yet. Add issues from Market Details when a situation needs tracking.'}</div>
          </div>
        </section>
      </div>
    </>
  )
}

function MarketView({
  data, catalog, lookups, state, openPartner,
  onAddPartner, onAddVenue, onAddInstallation, onAddIssue, onAddPlan, onAddPerformance, onEditInsights, onEditMarket,
  onOpenPartner, onClosePartner, onEditPartner, onEditVenue, onEditInstallation, onEditIssue, onEditPlan,
  onVenue, onGame, onPlanner, onPlannerVenue, onBackMarket, onCustomer, onIssueSection, onTabKeys,
}: {
  data: FtData
  catalog: Catalog
  lookups: Lookups
  state: PageState
  openPartner: string
  onAddPartner: () => void
  onAddVenue: () => void
  onAddInstallation: () => void
  onAddIssue: () => void
  onAddPlan: () => void
  onAddPerformance: () => void
  onEditInsights: () => void
  onEditMarket: () => void
  onOpenPartner: (name: string) => void
  onClosePartner: () => void
  onEditPartner: (partner: CatalogPartner) => void
  onEditVenue: (venue: FtVenue) => void
  onEditInstallation: (item: FtInstallation) => void
  onEditIssue: (issue: FtUpdate) => void
  onEditPlan: (plan: FtPlan) => void
  onVenue: (venue: FtVenue) => void
  onGame: (game: string) => void
  onPlanner: () => void
  onPlannerVenue: () => void
  onBackMarket: () => void
  onCustomer: (index: number) => void
  onIssueSection: (index: number) => void
  onTabKeys: (event: KeyboardEvent, index: number, count: number, pick: (next: number) => void) => void
}) {
  const vs = data.venues.filter((venue) => venue.market === state.market)
  const ps = data.plans.filter((plan) => plan.market === state.market)
  const ins = data.installations.filter((item) => item.market === state.market)
  const marketMeta = marketRecord(catalog, state.market)
  const pmm = uniq([...vs.map((venue) => venue.pmm), marketMeta?.pmm].filter((value) => na(value) !== 'N/A')).join(', ') || 'N/A'
  const partners = partnersForMarket(data, state.market)
  const current = uniq(ins.map((item) => item.game).filter((game) => na(game) !== 'N/A'))
  const status = marketMeta?.status || lookupMarket(lookups, state.market)?.fieldTrialStatus || 'N/A'
  const metrics = vs.map((venue) => venueMetrics(venue, catalog, lookups))
  const trialUnits = metrics.reduce((sum, item) => sum + (Number(item.units) || 0), 0)
  const marsKnown = metrics.filter((item) => na(item.mars) !== 'N/A')
  const marsReceiving = marsKnown.filter((item) => /receiving/i.test(item.mars)).length
  const ragValues = metrics.map((item) => item.rag).filter((value) => na(value) !== 'N/A')
  const marketRag = ragValues.includes('Red') ? 'Red' : ragValues.includes('Amber') ? 'Amber' : ragValues.includes('Green') ? 'Green' : 'N/A'
  const openIssues = marketIssuesList(catalog, lookups, state.market).filter((issue) => !isClosedIssue(issue))
  const completeVenues = vs.filter((venue) => {
    const item = venueMetrics(venue, catalog, lookups)
    return na(item.units) !== 'N/A' && na(item.mars) !== 'N/A'
  }).length
  const kpis = (
    <div className="ft-kpis mb-3">
      <Kpi label="PMM" value={pmm} sub="From Customer Info" />
      <Kpi label="Field trial status" value={status} sub="Market record" />
      <Kpi label="Partners" value={partners.length} sub="Distinct in selected market" />
      <Kpi label="Venues" value={vs.length} sub="Populated records" />
      <Kpi label="Games in trial" value={current.length || 'N/A'} sub={current.length ? 'From venue installations' : 'No trial games recorded'} />
      <Kpi label="Cabinets" value={trialUnits || 'N/A'} sub={trialUnits ? 'Trial units across venues' : 'No verified unit counts'} />
      <Kpi label="MARS receiving data" value={marsKnown.length ? `${marsReceiving} / ${marsKnown.length}` : 'N/A'} sub={marsKnown.length ? 'Venues with a MARS status' : 'No verified market-level coverage'} />
      <Kpi label="Data completeness" value={vs.length ? `${completeVenues} / ${vs.length}` : 'N/A'} sub="Venues with units and MARS status" />
      <Kpi label="Market RAG" value={marketRag} sub={marketRag === 'N/A' ? 'Rules require sign-off' : 'Worst venue RAG'} />
      <Kpi label="Open issues" value={openIssues.length} sub={openIssues.length ? 'Current market issues' : 'No open issues recorded'} />
    </div>
  )

  let body: ReactNode
  if (state.marketSection === 1) {
    body = state.venue !== 'All'
      ? <VenueDetail data={data} catalog={catalog} lookups={lookups} state={state} onBack={onBackMarket} onGame={onGame} onPlannerVenue={onPlannerVenue} onVenue={onVenue} onEditVenue={onEditVenue} onAddInstallation={onAddInstallation} onAddIssue={onAddIssue} onAddPlan={onAddPlan} onEditInstallation={onEditInstallation} />
      : <>{kpis}<VenueDashboard data={data} catalog={catalog} lookups={lookups} state={state} onAddPartner={onAddPartner} onAddVenue={onAddVenue} onAddInstallation={onAddInstallation} onVenue={onVenue} onEditVenue={onEditVenue} onCustomer={onCustomer} onTabKeys={onTabKeys} /></>
  } else if (state.marketSection === 2) {
    body = (
      <section className="ft-panel">
        <div className="ft-toolbar">
          <h2 className="mb-0">Current games & upcoming market plan</h2>
          <Btn className="btn btn-warning btn-sm" onClick={onAddPlan}>Add plan</Btn>
        </div>
        <p className="small text-secondary">{current.length ? 'Current games come from venue installations in this market.' : `No current games are documented for ${state.market} yet.`} Planned allocations can be market-level or assigned to a venue.</p>
        <p><b>Games recorded on installations:</b> {current.length ? current.map((game) => <button key={game} type="button" className="ft-chip" onClick={() => onGame(game)}>{game}</button>) : 'N/A'}</p>
        <div className="ft-table-wrap">
          <table className="table ft-table">
            <thead><tr><th>Game</th><th>Period</th><th>Status</th><th>Scope</th></tr></thead>
            <tbody>
              {ps.length ? ps.map((plan) => (
                <tr key={`${plan.id || plan.game}-${plan.period}`} data-action={`game:${plan.game}`} onClick={() => onGame(plan.game)}>
                  <td><button type="button" className="ft-link" onClick={() => onGame(plan.game)}>{plan.game}</button></td>
                  <td>{plan.period}</td>
                  <td><StatusBadge value={plan.status} /></td>
                  <td>
                    {plan.venue ? (data.venues.find((venue) => venue.id === plan.venue)?.name || plan.venue) : 'Market'}
                    {plan.local ? <> · <button type="button" className="ft-link" onClick={(event) => { event.stopPropagation(); onEditPlan(plan) }}>Edit</button></> : null}
                  </td>
                </tr>
              )) : <tr><td colSpan={4}>No planned allocations are recorded for this market.</td></tr>}
            </tbody>
          </table>
        </div>
        <Btn className="btn btn-primary btn-sm" onClick={onPlanner}>Open full planner</Btn>
      </section>
    )
  } else if (state.marketSection === 3) {
    body = <MarketIssues catalog={catalog} lookups={lookups} state={state} onIssueSection={onIssueSection} onTabKeys={onTabKeys} onAddIssue={onAddIssue} onEditIssue={onEditIssue} />
  } else if (state.marketSection === 4) {
    body = <MarketPerformance data={data} catalog={catalog} lookups={lookups} market={state.market} onAddPerformance={onAddPerformance} onEditInsights={onEditInsights} />
  } else {
    const selectedPartner = partners.find((partner) => sameName(partner.name, openPartner)) || null
    const situation = marketSituation(catalog, lookups, state.market)
    const outlook = marketOutlook(catalog, lookups, state.market)
    body = selectedPartner ? (
      <PartnerDetail
        data={data}
        market={state.market}
        partner={selectedPartner}
        onBack={onClosePartner}
        onEditPartner={onEditPartner}
        onAddVenue={onAddVenue}
        onVenue={onVenue}
        onEditVenue={onEditVenue}
      />
    ) : (
      <>
        {kpis}
        <MarketSetup data={data} market={state.market} onAddPartner={onAddPartner} onAddVenue={onAddVenue} onOpenPartner={onOpenPartner} onEditPartner={onEditPartner} onEditVenue={onEditVenue} onEditMarket={onEditMarket} onVenue={onVenue} />
        <div className="ft-split">
          <section className="ft-panel">
            <div className="ft-toolbar"><h2 className="mb-0">Current situation</h2><Btn onClick={onEditInsights}>Edit insights</Btn></div>
            {situation ? <div className="ft-note">{situation}</div> : <div className="ft-empty">N/A · No populated situation narratives in Daily Updates yet.</div>}
          </section>
          <section className="ft-panel">
            <div className="ft-toolbar"><h2 className="mb-0">Outlook & next steps</h2><Btn onClick={onEditInsights}>Edit insights</Btn></div>
            {outlook ? <div className="ft-note">{outlook}</div> : <div className="ft-empty">N/A · Awaiting PMM entries, owners and deadlines.</div>}
          </section>
        </div>
      </>
    )
  }

  return <div className="market-section-panel" id="market-section-panel" role="tabpanel" aria-labelledby={`market-section-${state.marketSection}`} tabIndex={0}>{body}</div>
}

function MarketSetup({
  data, market, onAddPartner, onAddVenue, onOpenPartner, onEditPartner, onEditVenue, onEditMarket, onVenue,
}: {
  data: FtData
  market: string
  onAddPartner: () => void
  onAddVenue: () => void
  onOpenPartner: (name: string) => void
  onEditPartner: (partner: CatalogPartner) => void
  onEditVenue: (venue: FtVenue) => void
  onEditMarket: () => void
  onVenue: (venue: FtVenue) => void
}) {
  const partners = partnersForMarket(data, market)
  const venues = venuesForMarket(data, market)
  return (
    <section className="ft-panel mb-3">
      <div className="ft-toolbar">
        <h2 className="mb-0">Business partners & venues</h2>
        <div className="d-flex flex-wrap gap-2">
          <Btn onClick={onEditMarket}>Market record</Btn>
          <Btn onClick={onAddPartner}>Add partner</Btn>
          <Btn className="btn btn-warning btn-sm" onClick={onAddVenue}>Add venue</Btn>
        </div>
      </div>
      <p className="small text-secondary">Open a partner card to see its venues. Use Edit on a partner or venue card to change the Field Trial information.</p>
      {partners.length ? (
        <div className="ft-partner-grid">
          {partners.map((partner) => {
            const count = venues.filter((venue) => sameName(venue.customer, partner.name)).length
            return (
              <div
                className="ft-partner-card is-click"
                key={partner.id}
                role="button"
                tabIndex={0}
                onClick={() => onOpenPartner(partner.name)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onOpenPartner(partner.name) } }}
              >
                <b>{partner.name}</b>
                <span>{count} venue{count === 1 ? '' : 's'}</span>
                <div className="ft-card-actions">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={(event) => { event.stopPropagation(); onEditPartner(partner) }}>Edit</button>
                </div>
              </div>
            )
          })}
        </div>
      ) : <div className="ft-empty">No business partners are recorded for this market yet. Add a partner, then add venues under that partner.</div>}
      {venues.length ? (
        <>
          <h3 className="h6 mt-3">Venues</h3>
          <div className="ft-partner-grid">
            {venues.map((venue) => (
              <div
                className="ft-partner-card ft-venue-card is-click"
                key={venue.id}
                role="button"
                tabIndex={0}
                onClick={() => onVenue(venue)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onVenue(venue) } }}
              >
                <b>{venue.name}</b>
                <span>{venue.customer} · {na(venue.city)}</span>
                <div className="ft-card-actions">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={(event) => { event.stopPropagation(); onEditVenue(venue) }}>Edit</button>
                </div>
              </div>
            ))}
          </div>
        </>
      ) : null}
    </section>
  )
}

function PartnerDetail({
  data, market, partner, onBack, onEditPartner, onAddVenue, onVenue, onEditVenue,
}: {
  data: FtData
  market: string
  partner: CatalogPartner
  onBack: () => void
  onEditPartner: (partner: CatalogPartner) => void
  onAddVenue: () => void
  onVenue: (venue: FtVenue) => void
  onEditVenue: (venue: FtVenue) => void
}) {
  const venues = venuesForMarket(data, market).filter((venue) => sameName(venue.customer, partner.name))
  return (
    <>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <Btn className="btn btn-primary btn-sm" onClick={onBack}>← Back to partners</Btn>
        <Btn onClick={() => onEditPartner(partner)}>Edit partner</Btn>
        <Btn className="btn btn-warning btn-sm" onClick={onAddVenue}>Add venue</Btn>
      </div>
      <section className="ft-panel mb-3">
        <div className="ft-toolbar">
          <h2 className="mb-0">{partner.name}</h2>
          <Pill>{venues.length} venue{venues.length === 1 ? '' : 's'}</Pill>
        </div>
        <p className="small text-secondary mb-2">{market} · Business partner</p>
        {partner.notes ? <p className="mb-0">{partner.notes}</p> : <p className="small text-secondary mb-0">No notes recorded for this partner.</p>}
      </section>
      <section className="ft-panel">
        <h2>Venues</h2>
        {venues.length ? (
          <div className="ft-partner-grid">
            {venues.map((venue) => (
              <div
                className="ft-partner-card ft-venue-card is-click"
                key={venue.id}
                role="button"
                tabIndex={0}
                onClick={() => onVenue(venue)}
                onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onVenue(venue) } }}
              >
                <b>{venue.name}</b>
                <span>{na(venue.city)}</span>
                <div className="ft-card-actions">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={(event) => { event.stopPropagation(); onEditVenue(venue) }}>Edit</button>
                </div>
              </div>
            ))}
          </div>
        ) : <div className="ft-empty">No venues are recorded for this partner yet. Add a venue to list it here.</div>}
      </section>
    </>
  )
}

function VenueDashboard({
  data, catalog, lookups, state, onAddPartner, onAddVenue, onAddInstallation, onVenue, onEditVenue, onCustomer, onTabKeys,
}: {
  data: FtData
  catalog: Catalog
  lookups: Lookups
  state: PageState
  onAddPartner: () => void
  onAddVenue: () => void
  onAddInstallation: () => void
  onVenue: (venue: FtVenue) => void
  onEditVenue: (venue: FtVenue) => void
  onCustomer: (index: number) => void
  onTabKeys: (event: KeyboardEvent, index: number, count: number, pick: (next: number) => void) => void
}) {
  const customers = customerTabsFor(data, state.market)
  const index = state.customerIndex <= customers.length ? state.customerIndex : 0
  const showAll = index === customers.length
  const name = showAll ? 'All' : customers[index]
  const rows = venuesForMarket(data, state.market).filter((venue) => showAll || venue.customer === name)
  return (
    <section className="ft-panel" id="venue-dashboard" tabIndex={-1}>
      <div className="ft-toolbar">
        <h2 className="mb-0">Venue Dashboard</h2>
        <div className="d-flex flex-wrap gap-2">
          <Btn onClick={onAddPartner}>Add partner</Btn>
          <Btn onClick={onAddVenue}>Add venue</Btn>
          <Btn className="btn btn-warning btn-sm" onClick={onAddInstallation}>Add installation</Btn>
        </div>
      </div>
      {!customers.length ? <div className="ft-empty">No business partners or venues are recorded for this market yet. Add a partner first, then add venues for that partner.</div> : (
        <>
          <div id="customer-tabs" className="ft-customer-tabs mb-2" role="tablist" aria-label={`Customers in ${state.market}`}>
            {[...customers, 'Show All'].map((customer, tabIndex) => {
              const selected = tabIndex === index
              return (
                <button
                  key={customer}
                  type="button"
                  className={`btn btn-sm ${selected ? 'is-on btn-primary' : 'btn-outline-secondary'}`}
                  role="tab"
                  id={`customer-tab-${tabIndex}`}
                  aria-selected={selected}
                  aria-controls="customer-venues"
                  tabIndex={selected ? 0 : -1}
                  onClick={() => onCustomer(tabIndex)}
                  onKeyDown={(event) => onTabKeys(event, index, customers.length + 1, onCustomer)}
                >
                  {customer}
                </button>
              )
            })}
          </div>
          <div id="customer-venues" role="tabpanel" aria-labelledby={`customer-tab-${index}`} tabIndex={0}>
            {rows.length ? (
              <div className="ft-table-wrap">
                <table className="table ft-table ft-venue-table" aria-label={`${name} venues`}>
                  <thead><tr><th>Location</th><th>Partner</th><th>Trial units</th><th>Live</th><th>Trial Games</th><th>Positioning & Competitors</th><th>MARS status</th><th>Issue last</th><th>RAG</th><th>Edit</th></tr></thead>
                  <tbody>
                    {rows.map((venue) => {
                      const status = venueMetrics(venue, catalog, lookups)
                      const rag = status.rag
                      const mars = status.mars
                      const installations = data.installations.filter((item) => item.venue === venue.id && item.market === venue.market && na(item.game) !== 'N/A')
                      const trialGames = uniq(installations.map((item) => item.game.trim()).filter(Boolean)).sort((a, b) => a.localeCompare(b))
                      return (
                        <tr key={venue.id}>
                          <td><button type="button" className="ft-link" title="Open venue details" onClick={() => onVenue(venue)}>{venue.name.trim()}</button></td>
                          <td>{na(venue.customer)}</td>
                          <td>{na(status.units)}</td>
                          <td>{na(status.live)}</td>
                          <td>{trialGames.length ? <ul className="ft-game-list">{trialGames.map((game) => <li key={game}>{game}</li>)}</ul> : 'N/A'}</td>
                          <td>
                            {trialGames.length ? (
                              <details className="ft-positioning">
                                <summary>View details</summary>
                                {trialGames.map((gameName) => (
                                  <div className="mt-1" key={gameName}>
                                    <strong>{gameName}</strong>
                                    {uniq(installations.filter((item) => item.game.trim() === gameName).map((item) => `${na(item.position)}|${na(item.competitor)}`)).map((entry) => {
                                      const [position, competitor] = entry.split('|')
                                      return <div className="ft-placement" key={entry}><b>Casino position:</b> {position}<br /><b>Nearby competitor games:</b> {competitor}</div>
                                    })}
                                  </div>
                                ))}
                              </details>
                            ) : 'N/A'}
                          </td>
                          <td className={/issue/i.test(mars) ? 'ft-mars-issue' : undefined}>{mars}</td>
                          <td>{na(status.issue)}</td>
                          <td><Pill tone={rag === 'Green' ? 'is-green' : rag === 'Amber' ? 'is-amber' : rag === 'Red' ? 'is-red' : undefined}>{rag}</Pill></td>
                          <td><button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => onEditVenue(venue)}>Edit</button></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : <div className="ft-empty">No venues are recorded for {name} yet. Add a venue for this partner.</div>}
            <p className="small text-secondary mb-0">Trial units, live counts and game titles come from MERKUR installations and field-trial games when the venue can be matched. Positioning, MARS, issue and RAG use Field Trial records first, then the Mexico screenshot values where no live value exists. N/A means no value is available.</p>
          </div>
        </>
      )}
    </section>
  )
}

function VenueDetail({
  data, catalog, lookups, state, onBack, onGame, onPlannerVenue, onVenue, onEditVenue, onAddInstallation, onAddIssue, onAddPlan, onEditInstallation,
}: {
  data: FtData
  catalog: Catalog
  lookups: Lookups
  state: PageState
  onBack: () => void
  onGame: (game: string) => void
  onPlannerVenue: () => void
  onVenue: (venue: FtVenue) => void
  onEditVenue: (venue: FtVenue) => void
  onAddInstallation: () => void
  onAddIssue: () => void
  onAddPlan: () => void
  onEditInstallation: (item: FtInstallation) => void
}) {
  const vs = data.venues.filter((venue) => venue.market === state.market)
  const venue = vs.find((item) => item.id === state.venue)
  if (!venue) {
    return (
      <section className="ft-panel">
        <h2>Select a venue</h2>
        <div className="ft-triple">
          {vs.map((item) => (
            <div className="ft-partner-card ft-venue-card" key={item.id}>
              <button type="button" className="ft-link" onClick={() => onVenue(item)}>{item.name}</button>
              <span className="small text-secondary">{item.market} · {item.customer}</span>
              <div className="ft-card-actions">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => onEditVenue(item)}>Edit</button>
              </div>
            </div>
          ))}
        </div>
      </section>
    )
  }
  const installations = data.installations.filter((item) => item.venue === venue.id && item.market === state.market)
  const metrics = venueMetrics(venue, catalog, lookups)
  const games = uniq(installations.map((item) => item.game).filter((game) => na(game) !== 'N/A'))
  const venueIssues = marketIssuesList(catalog, lookups, venue.market).filter((issue) => !isClosedIssue(issue) && (sameName(issue.location || issue.venue, venue.name) || sameName(issue.location || issue.venue, 'All')))
  const venuePlans = data.plans.filter((plan) => plan.market === venue.market && (!plan.venue || plan.venue === venue.id))
  const lookupVenue = lookups.venues.find((item) => item.id === venueDbId(lookups, venue))
  const facts: Array<[string, unknown]> = [
    ['City / address', venue.city],
    ['Operating hours', `${na(venue.opens)} – ${na(venue.closes)}`],
    ['First FT go-live', venue.goLive],
    ['Contract', venue.contract],
    ['PMM', venue.pmm],
    ['Backup PMM', venue.backup],
    ['Casino avg net win/day', venue.casinoBenchmark],
    ['Zone avg net win/day', venue.zoneBenchmark],
    ['Customer data frequency', venue.frequency],
    ['Collection mode', venue.dataMode],
    ['Trial contact', lookupVenue?.trialContact],
    ['Venue trial status', lookupVenue?.fieldTrialStatus],
  ]
  return (
    <>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <Btn className="btn btn-primary btn-sm" onClick={onBack}>← Back to market details</Btn>
        <Btn onClick={() => onEditVenue(venue)}>Edit venue</Btn>
        <Btn className="btn btn-warning btn-sm" onClick={onAddInstallation}>Add installation</Btn>
        <Pill>Venue drill-down within Market Details</Pill>
      </div>
      <div className="ft-kpis mb-3">
        <Kpi label="Customer" value={venue.customer} sub="Partner" />
        <Kpi label="Market" value={venue.market} sub="Location" />
        <Kpi label="Installed cabinets" value={metrics.units === 'N/A' ? 'N/A' : metrics.units} sub={metrics.live === 'N/A' ? 'No verified unit counts' : `Live ${metrics.live}`} />
        <Kpi label="MARS connection" value={metrics.mars} sub={metrics.mars === 'N/A' ? 'No populated connection state' : 'Venue MARS status'} />
      </div>
      <div className="ft-split mb-3">
        <section className="ft-panel">
          <h2>{venue.name} · venue facts</h2>
          <div className="ft-facts">
            {facts.map(([label, value]) => <div className="ft-fact" key={label}><b>{label}</b><span>{na(value)}</span></div>)}
          </div>
        </section>
        <section className="ft-panel">
          <div className="ft-toolbar"><h2 className="mb-0">Installation & operational status</h2><Btn className="btn btn-warning btn-sm" onClick={onAddInstallation}>Add installation</Btn></div>
          {installations.length ? installations.map((item) => (
            <div className="ft-note mb-2" key={item.id || `${item.game}-${item.slot || item.venue}`}>
              <div className="d-flex justify-content-between gap-2">
                <b><button type="button" className="ft-link" onClick={() => onGame(item.game)}>{item.game}</button></b>
                {item.source === 'local' ? <Btn onClick={() => onEditInstallation(item)}>Edit</Btn> : null}
              </div>
              Cabinet {na(item.cabinet)} · Serial {na(item.serial)}<br />
              Units: {na(item.units)} · Live: {na(item.liveUnits)}<br />
              Period: {na(installationPeriod(item, data))}<br />
              Status: <StatusBadge value={item.status} /> · MARS: <StatusBadge value={item.mars} /><br />
              <span className="small text-secondary">Position: {na(item.position)} · Competitors: {na(item.competitor)}</span>
            </div>
          )) : <div className="ft-empty">No installation rows are recorded for this venue yet. Add an installation to capture trial units, games, MARS and positioning.</div>}
        </section>
      </div>
      <div className="ft-split mb-3">
        <section className="ft-panel">
          <div className="ft-toolbar"><h2 className="mb-0">Games for this venue</h2><Btn className="btn btn-warning btn-sm" onClick={onAddInstallation}>Add installation</Btn></div>
          {games.length ? <ul className="ft-game-list">{games.map((game) => <li key={game}><button type="button" className="ft-link" onClick={() => onGame(game)}>{game}</button></li>)}</ul> : <div className="ft-empty">No trial games are recorded for {venue.name} yet.</div>}
        </section>
        <section className="ft-panel">
          <div className="ft-toolbar"><h2 className="mb-0">Issues / situation</h2><Btn onClick={onAddIssue}>Add issue</Btn></div>
          {venueIssues.length ? venueIssues.map((issue) => (
            <div className="ft-note mb-2" key={issue.id}><b>{issue.id} · {na(issue.severity)}</b>{issue.description}<br /><span className="small text-secondary">{na(issue.status)} · {na(issue.owner)} · {na(issue.target)}</span></div>
          )) : (metrics.issue === 'N/A' ? <div className="ft-empty">No populated issue entries.</div> : <div className="ft-note"><b>Issue last</b>{metrics.issue}</div>)}
        </section>
      </div>
      <div className="ft-split">
        <section className="ft-panel">
          <div className="ft-toolbar"><h2 className="mb-0">Upcoming changes</h2><Btn onClick={onAddPlan}>Add plan</Btn></div>
          {venuePlans.length ? venuePlans.map((plan) => (
            <div className="ft-note mb-2" key={`${plan.id || plan.game}-${plan.period}`}><b>{plan.game}</b>{plan.period} · {plan.status} · {plan.venue ? 'Venue' : 'Market'}</div>
          )) : <div className="ft-empty">No upcoming market or venue plans are recorded.</div>}
          <Btn className="btn btn-primary btn-sm mt-2" onClick={onPlannerVenue}>Open venue planner</Btn>
        </section>
      </div>
    </>
  )
}

function MarketIssues({
  catalog, lookups, state, onIssueSection, onTabKeys, onAddIssue, onEditIssue,
}: {
  catalog: Catalog
  lookups: Lookups
  state: PageState
  onIssueSection: (index: number) => void
  onTabKeys: (event: KeyboardEvent, index: number, count: number, pick: (next: number) => void) => void
  onAddIssue: () => void
  onEditIssue: (issue: FtUpdate) => void
}) {
  const resolved = state.issueSection === 1
  const records = marketIssuesList(catalog, lookups, state.market)
  const rows = resolved ? records.filter(isClosedIssue) : records.filter((item) => !isClosedIssue(item))
  const reference = rows.some((issue) => issue.source === 'snapshot')
  return (
    <section className="ft-panel">
      <div className="ft-toolbar">
        <h2 className="mb-0">Issues & Escalations</h2>
        <Btn className="btn btn-warning btn-sm" onClick={onAddIssue}>Add issue</Btn>
      </div>
      <div className="ft-subtabs mb-2" id="issue-tabs" role="tablist" aria-label="Issue status">
        {ISSUE_SECTIONS.map((label, index) => {
          const active = index === state.issueSection
          return (
            <button
              key={label}
              type="button"
              className={`btn btn-sm ${active ? 'is-on btn-primary' : 'btn-outline-secondary'}`}
              role="tab"
              id={`issue-section-${index}`}
              aria-selected={active}
              aria-controls="issue-section-panel"
              tabIndex={active ? 0 : -1}
              onClick={() => onIssueSection(index)}
              onKeyDown={(event) => onTabKeys(event, state.issueSection, ISSUE_SECTIONS.length, onIssueSection)}
            >
              {label}
            </button>
          )
        })}
      </div>
      <div id="issue-section-panel" role="tabpanel" aria-labelledby={`issue-section-${state.issueSection}`} tabIndex={0}>
        {reference ? <p className="small text-secondary">Mexico status report snapshot · CW44. These are historical examples until a current issue is recorded.</p> : null}
        <div className={`ft-issue-layout${resolved ? ' is-resolved' : ''}`}>
          {resolved ? null : (
            <div className="ft-issue-severity">
              {['High', 'Medium', 'Low'].map((level) => (
                <Kpi
                  key={level}
                  label={`Open – ${level} severity`}
                  value={rows.length ? rows.filter((item) => String(item.severity).toLowerCase() === level.toLowerCase()).length : 'N/A'}
                  sub={rows.length ? 'Open issues in this market' : 'No verified records'}
                />
              ))}
            </div>
          )}
          <div className="ft-table-wrap">
            <table className="table ft-table" aria-label={resolved ? 'Resolved issues' : 'Current issues'}>
              <thead><tr>{['ID', 'Location', 'Category', 'Description', 'Sev.', 'Owner', 'Status', 'Target'].map((header) => <th key={header}>{header}</th>)}</tr></thead>
              <tbody>
                {rows.length ? rows.map((item) => (
                  <tr key={item.id}>
                    <td>{item.source === 'local' ? <button type="button" className="ft-link" onClick={() => onEditIssue(item)}>{na(item.id)}</button> : na(item.id)}</td>
                    <td>{na(item.location || item.venue)}</td>
                    <td>{na(item.category)}</td>
                    <td>{na(item.description)}</td>
                    <td><Pill tone={item.severity === 'High' ? 'is-red' : item.severity === 'Medium' ? 'is-amber' : undefined}>{na(item.severity)}</Pill></td>
                    <td>{na(item.owner)}</td>
                    <td>{na(item.status)}</td>
                    <td>{na(item.target || item.dueDate)}</td>
                  </tr>
                )) : <tr><td colSpan={8}>{resolved ? 'No resolved issues are documented for this market.' : 'No verified current issues are documented for this market.'}</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
        {reference ? <div className="ft-note mt-2"><b>Current note in the reference report</b>No data available in Atizapan since 15/10; the FT light report was not delivered on 23/10.</div> : null}
      </div>
    </section>
  )
}

function MarketPerformance({
  data, catalog, lookups, market, onAddPerformance, onEditInsights,
}: {
  data: FtData
  catalog: Catalog
  lookups: Lookups
  market: string
  onAddPerformance: () => void
  onEditInsights: () => void
}) {
  const mexico = market === 'Mexico'
  const localRows = catalog.performance.filter((item) => item.market === market)
  const snapshotRows = mexico && !localRows.length ? [['Paw Link', 'TBC', 'TBC', '6'], ['Dimension Link', '0.82', '0.80', '6'], ['Glory of Giza', '0.6', '0.60', '6']] : []
  const installationRows = uniq(data.installations.filter((item) => item.market === market).map((item) => item.game)).map((game) => {
    const units = data.installations.filter((item) => item.market === market && sameName(item.game, game)).reduce((sum, item) => sum + (Number(item.units) || Number(item.liveUnits) || 0), 0)
    const recorded = localRows.find((item) => sameName(item.game, game))
    return recorded ? null : [game, 'N/A', 'N/A', units || 'N/A']
  }).filter((row): row is Array<string | number> => Boolean(row))
  const recordedGames = new Set(localRows.map((item) => cleanName(item.game).toLowerCase()))
  const rows = localRows.length
    ? [...localRows.map((item) => [item.game, item.vsCasino, item.vsZone, item.units]), ...installationRows.filter((row) => !recordedGames.has(cleanName(row[0]).toLowerCase()))]
    : (snapshotRows.length ? snapshotRows : installationRows)
  const insight = marketInsight(catalog, market)
  const facts = marketFacts(lookups, market)
  const mexicoSnapshot = mexico && !localRows.length
  const netWin = insight.netWin || (mexicoSnapshot ? '196' : '') || perfMetric(lookups, market, /revenue per unit/i) || 'N/A'
  const gamesPlayed = insight.gamesPlayed || (mexicoSnapshot ? '2.350' : '') || perfMetric(lookups, market, /games\/day/i) || 'N/A'
  const attraction = insight.attraction || (mexicoSnapshot ? '→' : 'N/A')
  const metrics = [
    ['Avg Net win / d/ds', netWin, insight.netWin ? 'Field Trial record' : mexicoSnapshot ? 'Reported / live' : perfMetric(lookups, market, /revenue per unit/i) ? 'Market report' : 'No verified data'],
    ['Avg Games Played', gamesPlayed, insight.gamesPlayed ? 'Field Trial record' : mexicoSnapshot ? 'Reported / live' : perfMetric(lookups, market, /games\/day/i) ? 'Market report' : 'No verified data'],
    ['Player attraction', attraction, insight.attraction ? 'Field Trial record' : mexicoSnapshot ? 'Interest in Games' : 'No verified data'],
  ]
  const player = insight.player || lookups.updates.find((item) => sameName(item.market, market) && item.playerFeedback)?.playerFeedback || ''
  const operator = insight.operator || lookups.updates.find((item) => sameName(item.market, market) && item.operatorFeedback)?.operatorFeedback || ''
  const competitor = insight.competitor || tableSummary(facts?.topCompetitors, ['Manufacturer', 'Estimated Slots', 'Trend']) || facts?.emergingCompetitors || ''
  const highlights = insight.highlights || facts?.topGamesComment || facts?.opportunities || ''
  return (
    <section className="ft-panel">
      <div className="ft-toolbar">
        <h2 className="mb-0">Performance & Market Insights</h2>
        <div className="d-flex flex-wrap gap-2">
          <Btn onClick={onAddPerformance}>Add performance</Btn>
          <Btn className="btn btn-warning btn-sm" onClick={onEditInsights}>Edit insights</Btn>
        </div>
      </div>
      <p className="small text-secondary">{mexico && !localRows.length ? 'Mexico status report snapshot · CW44. Reference values stay until Field Trial performance is recorded.' : 'Game indices use Field Trial records when available. Market report figures come from the MERKUR land-based market record.'}</p>
      <div className="ft-split">
        <section>
          <h3 className="h6">Index by game</h3>
          <div className="ft-table-wrap">
            <table className="table ft-table" aria-label="Index by game">
              <thead><tr><th>Game/Avg</th><th>vs casino</th><th>vs zone</th><th>Units</th></tr></thead>
              <tbody>
                {rows.length ? rows.map((row) => <tr key={String(row[0])}>{row.map((cell) => <td key={String(cell)}>{cell}</td>)}</tr>) : <tr><td colSpan={4}>No verified game indices available.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="ft-triple mt-2">
            {metrics.map((metric) => <Kpi key={metric[0]} label={metric[0]} value={metric[1]} sub={metric[2]} />)}
          </div>
        </section>
        <section>
          <h3 className="h6">Validated insights</h3>
          <div className="ft-stack">
            {[['Player feedback', player], ['Operator feedback', operator], ['Competitor activity', competitor]].map(([label, value]) => <div className="ft-note" key={label}><b>{label}</b>{value || 'No validated findings available.'}</div>)}
          </div>
        </section>
      </div>
      <div className="ft-note mt-2"><b>Highlights</b>{highlights || 'No validated highlights available.'}</div>
    </section>
  )
}

function GameView({
  data, catalog, games, studioTabs, state, onQuery, onStudio, onGame, onBack, onMarket, onAddPerformance, onTabKeys,
}: {
  data: FtData
  catalog: Catalog
  games: FtGame[]
  studioTabs: Array<string | null>
  state: PageState
  onQuery: (value: string) => void
  onStudio: (index: number) => void
  onGame: (game: string) => void
  onBack: () => void
  onMarket: (market: string) => void
  onAddPerformance: () => void
  onTabKeys: (event: KeyboardEvent, index: number, count: number, pick: (next: number) => void) => void
}) {
  if (state.game === 'All') {
    const chosen = studioTabs[state.studioIndex]
    const query = state.gameQuery.trim().toLowerCase()
    const found = games.filter((game) => (!chosen || studioOf(game) === chosen) && game.name.toLowerCase().includes(query))
    return (
      <section className="ft-panel">
        <h2>Game portfolio</h2>
        <label className="ft-search mb-3" htmlFor="game-search">
          Search games
          <input id="game-search" className="form-control" type="search" placeholder="Enter a game title" value={state.gameQuery} onChange={(event) => onQuery(event.target.value)} />
        </label>
        <div id="studio-tabs" className="ft-studio-tabs mb-3" role="tablist" aria-label="Game Design Studios">
          {studioTabs.map((studio, index) => {
            const active = index === state.studioIndex
            return (
              <button
                key={studio || 'all'}
                type="button"
                role="tab"
                className={`btn btn-sm ${active ? 'is-on btn-primary' : 'btn-outline-secondary'}`}
                id={`studio-tab-${index}`}
                aria-selected={active}
                aria-controls="portfolio-results"
                tabIndex={active ? 0 : -1}
                onClick={() => onStudio(index)}
                onKeyDown={(event) => onTabKeys(event, state.studioIndex, studioTabs.length, onStudio)}
              >
                {studio || 'All studios'}
              </button>
            )
          })}
        </div>
        <div id="portfolio-results" role="tabpanel" aria-labelledby={`studio-tab-${state.studioIndex}`} tabIndex={0} aria-live="polite">
          {!found.length ? <p className="ft-empty">No games found. Try a different search or studio.</p> : (
            <>
              <p className="small text-secondary">{found.length}{found.length === 1 ? ' game' : ' games'}</p>
              {studioTabs.filter((studio) => studio && found.some((game) => studioOf(game) === studio)).map((studio) => (
                <section className="ft-studio-block" key={studio}>
                  <h3 className="h6">{studio}</h3>
                  {SCREENS.map((screen) => {
                    const screenGames = found.filter((game) => studioOf(game) === studio && (SCREENS.slice(0, 2).includes(game.cabinetType) ? game.cabinetType : SCREENS[2]) === screen)
                    return screenGames.length ? (
                      <div className="mb-2" key={screen}>
                        <h4>{screen}</h4>
                        <div className="ft-triple">
                          {screenGames.map((game) => <button key={game.name} type="button" className="btn btn-outline-secondary text-start" onClick={() => onGame(game.name)}>{game.name}</button>)}
                        </div>
                      </div>
                    ) : null
                  })}
                </section>
              ))}
            </>
          )}
        </div>
      </section>
    )
  }

  const game = data.games.find((item) => item.name === state.game) || { name: state.game, studio: 'N/A', cabinetType: 'N/A' }
  const plans = data.plans.filter((plan) => plan.game === state.game && (state.market === 'All' || plan.market === state.market))
  const installations = data.installations.filter((item) => item.game === state.game && (state.market === 'All' || item.market === state.market))
  const perf = catalog.performance.filter((item) => sameName(item.game, state.game) && (state.market === 'All' || item.market === state.market))
  const latest = perf[perf.length - 1]
  const issues = catalog.issues.filter((item) => sameName(item.game, state.game) || String(item.description || '').toLowerCase().includes(String(state.game).toLowerCase()))
  const best = perf.map((item) => Number(item.vsCasino)).filter((value) => Number.isFinite(value)).sort((a, b) => b - a)[0]
  const rows = [
    ...installations.map((item) => ({ market: item.market, venue: item.venueName, period: installationPeriod(item, data) || 'N/A', status: na(item.status) })),
    ...plans.map((plan) => ({ market: plan.market, venue: plan.venue ? (data.venues.find((venue) => venue.id === plan.venue)?.name || plan.venue) : 'Market level', period: plan.period, status: plan.status })),
  ]
  return (
    <>
      <div className="mb-3"><Btn onClick={onBack}>← Back to game portfolio</Btn></div>
      <div className="ft-kpis mb-3">
        <Kpi label="Game" value={game.name} sub="Selected title" />
        <Kpi label="Studio" value={game.studio} sub="Source: game plan" />
        <Kpi label="Cabinet type" value={game.cabinetType} sub="Planned type" />
        <Kpi label="Performance index" value={latest?.vsCasino || 'N/A'} sub={latest ? 'Recorded vs casino' : 'SAC integration pending'} />
      </div>
      <div className="ft-split mb-3">
        <section className="ft-panel">
          <h2>Market allocation & installation</h2>
          <div className="ft-table-wrap">
            <table className="table ft-table">
              <thead><tr><th>Market</th><th>Venue</th><th>Period</th><th>Status</th></tr></thead>
              <tbody>
                {rows.length ? rows.map((row, index) => (
                  <tr key={`${row.market}-${row.venue}-${index}`} data-action={`market:${row.market}`} onClick={() => onMarket(row.market)}>
                    <td>{row.market}</td><td>{row.venue}</td><td>{row.period}</td><td><StatusBadge value={row.status} /></td>
                  </tr>
                )) : <tr><td colSpan={4}>N/A · No allocation in supplied records</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
        <section className="ft-panel">
          <div className="ft-toolbar"><h2 className="mb-0">SAC performance integration · future</h2><Btn onClick={onAddPerformance}>Add performance</Btn></div>
          <div className="ft-facts">
            {[['Latest index', latest?.vsCasino], ['Best recorded index', best ?? 'N/A'], ['vs casino benchmark', latest?.vsCasino], ['vs zone benchmark', latest?.vsZone]].map(([label, value]) => <div className="ft-fact" key={String(label)}><b>{label}</b><span>{na(value)}</span></div>)}
          </div>
          <p className="small text-secondary mt-2">{latest ? 'Indices come from Field Trial performance records. A live SAC connection is not configured.' : 'No live SAC connection or verified index history in the supplied Excel data.'}</p>
          <Btn onClick={() => window.alert('SAC integration is a future dependency. No link is configured.')}>SAC report · not connected</Btn>
        </section>
      </div>
      <section className="ft-panel">
        <h2>Operational issues and product validation</h2>
        {issues.length ? issues.map((issue) => <div className="ft-note mb-2" key={issue.id}><b>{issue.id} · {issue.market}</b>{issue.description}</div>) : <div className="ft-empty">N/A · No validated game-linked operational issue or performance insight available.</div>}
      </section>
    </>
  )
}

function PlannerView({
  data, games, state, onPatch, onGame, onMarket, onVenue, onAddPlan,
}: {
  data: FtData
  games: FtGame[]
  state: PageState
  onPatch: (next: Partial<PageState>) => void
  onGame: (game: string) => void
  onMarket: (market: string) => void
  onVenue: (id: string) => void
  onAddPlan: () => void
}) {
  const gamesView = state.plannerMode === 'Games'
  const studioFor = (name: string) => studioOf(games.find((game) => game.name === name) || { name, studio: 'N/A', cabinetType: 'N/A' })
  const screenFor = (name: string) => games.find((game) => game.name === name)?.cabinetType
  const studioOptions = ['All studios', ...uniq(data.plans.map((plan) => studioFor(plan.game))).sort((a, b) => a === 'Studio not assigned' ? 1 : b === 'Studio not assigned' ? -1 : a.localeCompare(b))]
  let plans = data.plans.filter((plan) => (state.market === 'All' || plan.market === state.market) && (state.game === 'All' || plan.game === state.game) && periodMatchesFilter(plan.period, state.year, state.quarter))
  let installations = data.installations.filter((item) => {
    const period = installationPeriod(item, data)
    if (!periodMatchesFilter(period, state.year, state.quarter)) return false
    if (state.market !== 'All' && item.market !== state.market) return false
    if (state.game !== 'All' && item.game !== state.game) return false
    if (state.venue !== 'All' && state.plannerMode === 'Venues' && item.venue !== state.venue) return false
    return na(item.game) !== 'N/A'
  })
  if (gamesView && state.plannerStudio !== 'All studios') {
    plans = plans.filter((plan) => studioFor(plan.game) === state.plannerStudio)
    installations = installations.filter((item) => studioFor(item.game) === state.plannerStudio)
  }
  if (gamesView && state.plannerScreen !== 'All screen types') {
    plans = plans.filter((plan) => screenFor(plan.game) === state.plannerScreen)
    installations = installations.filter((item) => screenFor(item.game) === state.plannerScreen)
  }
  const quarters = ['Q1', 'Q2', 'Q3', 'Q4']
  const key = state.plannerMode === 'Games' ? 'game' : state.plannerMode === 'Markets' ? 'market' : 'venue'
  let groups = state.plannerMode === 'Venues'
    ? data.venues.filter((venue) => (state.market === 'All' || venue.market === state.market) && (state.venue === 'All' || venue.id === state.venue)).map((venue) => ({ id: venue.id, label: venue.name }))
    : uniq([...plans.map((plan) => plan[key]), ...installations.map((item) => item[key])]).map((title) => ({ id: String(title), label: String(title) }))
  if (gamesView) {
    const direction = state.plannerSort === 'Z–A' ? -1 : 1
    groups = [...groups].sort((a, b) => direction * a.label.localeCompare(b.label, 'en', { numeric: true, sensitivity: 'base' }))
  }
  const visible = gamesView ? groups : groups.slice(state.page * 7, state.page * 7 + 7)
  const pages = Math.max(1, Math.ceil(groups.length / 7))
  const installedStatus = (status: string) => /live|installed|test/i.test(status) ? 'Installed' : status
  return (
    <section className="ft-panel">
      <div className="d-flex flex-wrap justify-content-between gap-2 mb-2">
        <div>
          <h2>Interactive planning timeline</h2>
          <p className="small text-secondary mb-0">Plans and installations appear in the year and quarter chosen on the form. Venue rows also show go-live dates.</p>
        </div>
        <div className="d-flex flex-wrap gap-2">
          <div className="ft-toggle d-flex flex-wrap gap-1">
            {(['Games', 'Markets', 'Venues'] as const).map((mode) => (
              <button key={mode} type="button" className={`btn btn-sm ${state.plannerMode === mode ? 'is-on btn-primary' : 'btn-outline-secondary'}`} aria-pressed={state.plannerMode === mode} onClick={() => onPatch({ plannerMode: mode, page: 0 })}>{mode}</button>
            ))}
          </div>
          <Btn className="btn btn-warning btn-sm" onClick={onAddPlan}>Add plan</Btn>
        </div>
      </div>
      <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <label className="d-flex align-items-center gap-2 mb-0">Year
          <select id="year" className="form-select form-select-sm" value={state.year} onChange={(event) => onPatch({ year: event.target.value, page: 0 })}>
            {[...planningYears(data), 'All'].map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="d-flex align-items-center gap-2 mb-0">Quarter
          <select id="quarter" className="form-select form-select-sm" value={state.quarter} onChange={(event) => onPatch({ quarter: event.target.value, page: 0 })}>
            {['All', 'Q1', 'Q2', 'Q3', 'Q4'].map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </label>
        {gamesView ? (
          <>
            <label className="d-flex align-items-center gap-2 mb-0">Sort by title
              <select id="plannerSort" className="form-select form-select-sm" value={state.plannerSort} onChange={(event) => onPatch({ plannerSort: event.target.value })}>
                {['A–Z', 'Z–A'].map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="d-flex align-items-center gap-2 mb-0">Game Design Studio
              <select id="plannerStudio" className="form-select form-select-sm" value={state.plannerStudio} onChange={(event) => onPatch({ plannerStudio: event.target.value, page: 0 })}>
                {studioOptions.map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
            <label className="d-flex align-items-center gap-2 mb-0">Screen Type
              <select id="plannerScreen" className="form-select form-select-sm" value={state.plannerScreen} onChange={(event) => onPatch({ plannerScreen: event.target.value, page: 0 })}>
                {['All screen types', 'Portrait Screen', 'Multi Screen'].map((item) => <option key={item} value={item}>{item}</option>)}
              </select>
            </label>
          </>
        ) : null}
        <Btn onClick={() => onPatch({ quarter: 'All', year: '2027', plannerStudio: 'All studios', plannerScreen: 'All screen types', plannerSort: 'A–Z', page: 0 })}>Reset timeline</Btn>
      </div>
      <div className="ft-table-wrap">
        <div className="ft-planner">
          <div className="ft-pcell ft-phead">{state.plannerMode} / period</div>
          {quarters.map((quarter) => <div className="ft-pcell ft-phead" key={quarter}>{quarter} {state.year === 'All' ? '' : state.year}</div>)}
          {visible.map((group) => (
            <div key={group.id} style={{ display: 'contents' }}>
              <div className="ft-pcell">
                <button type="button" className="ft-link" onClick={() => state.plannerMode === 'Games' ? onGame(group.id) : state.plannerMode === 'Markets' ? onMarket(group.id) : onVenue(group.id)}>{group.label}</button>
              </div>
              {quarters.map((quarter) => {
                const entries: Array<{ key: string; label: string; status: string; action: () => void }> = []
                if (state.plannerMode === 'Venues') {
                  const venue = data.venues.find((item) => item.id === group.id)
                  data.plans.filter((plan) => plan.venue === group.id && plan.period.startsWith(quarter) && (state.year === 'All' || plan.period.endsWith(state.year))).forEach((plan) => {
                    entries.push({ key: `plan-${plan.id || plan.game}-${plan.period}`, label: `${plan.game} · ${plan.status}`, status: plan.status, action: () => onGame(plan.game) })
                  })
                  installations.filter((item) => item.venue === group.id && installationPeriod(item, data).startsWith(quarter)).forEach((item) => {
                    entries.push({ key: `ins-${item.id || item.game}`, label: `${item.game} · ${na(item.status)}`, status: installedStatus(item.status), action: () => onGame(item.game) })
                  })
                  const goLiveQuarter = quarterFromDate(venue?.goLive)
                  if (goLiveQuarter.startsWith(quarter) && (state.year === 'All' || goLiveQuarter.endsWith(state.year))) {
                    entries.push({ key: `golive-${group.id}`, label: `Go-live · ${venue?.goLive}`, status: 'Installed', action: () => onVenue(group.id) })
                  }
                } else {
                  plans.filter((plan) => plan[key] === group.id && plan.period.startsWith(quarter)).forEach((plan) => {
                    entries.push({
                      key: `plan-${plan.id || plan.game}-${plan.market}-${plan.period}`,
                      label: `${state.plannerMode === 'Games' ? plan.market : plan.game} · ${plan.status}`,
                      status: plan.status,
                      action: () => state.plannerMode === 'Games' ? onGame(plan.game) : onMarket(plan.market),
                    })
                  })
                  installations.filter((item) => item[key] === group.id && installationPeriod(item, data).startsWith(quarter)).forEach((item) => {
                    entries.push({
                      key: `ins-${item.id || item.game}-${item.venue}`,
                      label: `${state.plannerMode === 'Games' ? `${item.market} · ${item.venueName || ''}` : item.game} · ${na(item.status)}`,
                      status: installedStatus(item.status),
                      action: () => state.plannerMode === 'Games' ? onVenue(item.venue) : onGame(item.game),
                    })
                  })
                }
                return (
                  <div className="ft-pcell" key={`${group.id}-${quarter}`}>
                    {entries.map((entry) => (
                      <button
                        key={entry.key}
                        type="button"
                        className={`ft-event${entry.status === 'Installed' ? ' is-inst' : entry.status === 'Cancelled' ? ' is-cancel' : ''}`}
                        title={entry.label}
                        onClick={entry.action}
                      >
                        {entry.label}
                      </button>
                    ))}
                  </div>
                )
              })}
            </div>
          ))}
        </div>
      </div>
      {gamesView && !groups.length ? <p className="ft-empty mt-2">No games match the selected filters.</p> : null}
      {state.plannerMode === 'Games' ? null : (
        <div className="d-flex gap-2 align-items-center mt-2">
          <Btn onClick={() => onPatch({ page: Math.max(0, state.page - 1) })}>Previous</Btn>
          <span className="small text-secondary">Page {state.page + 1} / {pages}</span>
          <Btn onClick={() => onPatch({ page: Math.min(pages - 1, state.page + 1) })}>Next</Btn>
        </div>
      )}
      {state.plannerMode === 'Venues' ? <div className="ft-notice mt-2">Venue rows show go-live dates, recorded installations and any venue-level plans added on this screen.</div> : null}
      <div className="ft-legend mt-2">
        <Pill>Planned · blue</Pill>
        <Pill tone="is-green">Installed · green</Pill>
        <Pill tone="is-red">Cancelled · red</Pill>
        <Pill>Month-level data: N/A</Pill>
      </div>
    </section>
  )
}

function UploadView({
  markets, catalog, lookupsReady, fileRef, notice, onValidate,
}: {
  markets: string[]
  catalog: Catalog
  lookupsReady: boolean
  fileRef: RefObject<HTMLInputElement | null>
  notice: ReactNode
  onValidate: () => void
}) {
  const lastUpload = (scope: string) => catalog.uploads.find((item) => item.scope === scope)
  return (
    <>
      <div className="ft-split mb-3">
        <section className="ft-panel">
          <h2>Upload operational trackers</h2>
          <div className="ft-upload">
            <h3 className="h6">Choose Excel workbooks</h3>
            <p className="small text-secondary">One Overall Tracker and one Market Tracker per Field Trial market: {markets.join(', ')} (.xlsx)</p>
            <input ref={fileRef} id="files" className="form-control" type="file" accept=".xlsx" multiple aria-label="Choose Excel files" />
            <p className="mt-3 mb-0"><Btn className="btn btn-primary btn-sm" onClick={onValidate}>Validate selected files</Btn></p>
          </div>
          <p className="small text-secondary mt-2">Selected workbook names are stored in the database as the latest source check. Worksheet parsing is still a later ingestion step, so the dashboard continues to use MERKUR data, the snapshot and Field Trial records.</p>
          <div id="uploadResult" aria-live="polite">{notice}</div>
        </section>
        <section className="ft-panel">
          <h2>Ingestion workflow · target design</h2>
          <div className="ft-stack">
            {['1 · Identify Overall vs Market workbook', '2 · Validate required worksheets and headers', '3 · Normalize venues, games and status codes', '4 · Match IDs and flag duplicates / conflicts', '5 · Preview changes and exceptions', '6 · Authorized commit, audit and rollback'].map((step) => <div className="ft-note" key={step}>{step}</div>)}
          </div>
        </section>
      </div>
      <section className="ft-panel">
        <h2>Source registry and freshness</h2>
        <div className="ft-table-wrap">
          <table className="table ft-table">
            <thead><tr><th>Source</th><th>Scope</th><th>Last successful upload</th><th>Data mode</th></tr></thead>
            <tbody>
              <tr><td>Overall Tracker</td><td>Global customer / 2027 game plan</td><td>{lastUpload('overall')?.savedAt || 'N/A · local source snapshot 17 Dec 2026'}</td><td>Manual</td></tr>
              {markets.map((market) => (
                <tr key={market}>
                  <td>{market} Market Tracker</td>
                  <td>{market}</td>
                  <td>{lastUpload(market)?.savedAt || 'Awaiting market file'}</td>
                  <td>Manual</td>
                </tr>
              ))}
              <tr><td>MERKUR installations</td><td>Matched Field Trial venues</td><td>{lookupsReady ? 'Live lookup' : 'Waiting for database'}</td><td>Database</td></tr>
            </tbody>
          </table>
        </div>
      </section>
    </>
  )
}
