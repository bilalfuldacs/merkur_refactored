import { useCallback, useEffect, useMemo, useState } from 'react'
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined'
import ChevronRightOutlinedIcon from '@mui/icons-material/ChevronRightOutlined'
import ExpandMoreOutlinedIcon from '@mui/icons-material/ExpandMoreOutlined'
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Paper from '@mui/material/Paper'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { ApiError, getStoredUser } from '@/api'
import type { AuthUser } from '@/api'
import { deleteIceDraft, getIceQuestionnaire, saveIceQuestionnaire } from '@/api/ice2027'
import type { IceBootstrap, IceCompetitor, IceCoveredFolder, IceCoveredGame, IceDraftCard, IceDraftShortcut, IceFieldLocation, IceGame, IceQuestionnaireHistory, IceScoutProduct } from '@/api/ice2027'
import { IceEventPicker, IceHero, IceOfflineBar, IcePhotosButton, IceTabs, iceCrumbSx } from '@/components/ice2027'
import { IceQuestionnaireForm, emptyProducts } from '@/components/ice2027/IceQuestionnaireForm'
import { AppFooter, AppHeader, CrumbHome, PageBackground } from '@/components/layout'
import { useI18n } from '@/i18n'
import { AppButton } from '@/components/ui'
import { loadIceHub, loadIceOpenQuestionnaire, loadIceQuestionnaire, persistIceOpenQuestionnaire, persistIceQuestionnaire, syncIcePending } from '@/offline/iceOffline'
import { APP_PATHS, eventSlugFromSearch, ice2027EvaluationPath, ice2027HubPath, ice2027OpenQuestionnairePath, ice2027QuestionnairePath, useAppPath } from '@/routing'

function competitorIdFromSearch(search: string): number | null {
  const id = Number(new URLSearchParams(search).get('c'))
  return Number.isInteger(id) && id > 0 ? id : null
}

function openFromSearch(search: string): boolean {
  return new URLSearchParams(search).get('open') === '1'
}

function fillFromSearch(search: string): boolean {
  return new URLSearchParams(search).get('fill') === '1'
}

function queryValue(search: string, key: string): string {
  return new URLSearchParams(search).get(key) ?? ''
}

function listTabFromSearch(search: string): 'mine' | 'covered' {
  return new URLSearchParams(search).get('tab') === 'covered' ? 'covered' : 'mine'
}

function gameLabel(count: number): string {
  return count === 1 ? '1 game' : `${count} games`
}

function statusChip(kind: 'done' | 'started' | 'todo', label: string) {
  const color = kind === 'done' ? 'success' : kind === 'started' ? 'warning' : 'error'
  return <Chip size="small" label={label} color={color} sx={{ fontWeight: 700 }} />
}

type CoveredFolder = IceCoveredFolder & {
  folderDrafts: Array<IceDraftShortcut & { resume: IceDraftCard['resume']; competitorId: number }>
}

function buildCoveredFolders(folders: IceCoveredFolder[], draftCards: IceDraftCard[]): CoveredFolder[] {
  const next: CoveredFolder[] = folders.map((folder) => ({ ...folder, folderDrafts: [] }))
  const byId = new Map(next.map((folder) => [folder.ID, folder]))
  const byName = new Map(next.map((folder) => [folder.name.trim().toLowerCase(), folder]))
  const seen = new Set<string>()
  let loose = 0
  for (const card of draftCards) {
    let id = card.ID
    if (id < 1) {
      id = byName.get(card.name.trim().toLowerCase())?.ID ?? 0
    }
    let folder = id > 0 ? byId.get(id) : undefined
    if (!folder) {
      loose -= 1
      folder = { ID: loose, name: card.name || 'Competitor', team_ID: 0, games: [], folderDrafts: [] }
      next.push(folder)
      byId.set(folder.ID, folder)
    }
    for (const draft of card.drafts) {
      const gameName = draft.game_name.trim() || 'Unfinished game'
      const seenKey = `${folder.ID}:${gameName.toLowerCase()}`
      if (seen.has(seenKey)) {
        continue
      }
      seen.add(seenKey)
      folder.folderDrafts.push({
        ...draft,
        game_name: gameName,
        resume: card.resume,
        competitorId: folder.ID > 0 ? folder.ID : card.ID,
      })
    }
  }
  return next
}

function CoveredBoard({
  folders,
  draftCards,
  teamId,
  userId,
  eventSlug,
  onOpen,
}: {
  folders: IceCoveredFolder[]
  draftCards: IceDraftCard[]
  teamId: number
  userId: number
  eventSlug: string
  onOpen: (path: string) => void
}) {
  const [query, setQuery] = useState('')
  const [closed, setClosed] = useState<Record<number, boolean>>({})
  const built = useMemo(() => buildCoveredFolders(folders, draftCards), [folders, draftCards])
  const needle = query.trim().toLowerCase()
  const visible = built.filter((folder) => {
    if (needle === '') {
      return true
    }
    const hay = [folder.name, ...folder.games.map((game) => game.name), ...folder.folderDrafts.map((draft) => draft.game_name)]
      .join(' ')
      .toLowerCase()
    return hay.includes(needle)
  })
  const scoutedCount = built.reduce((sum, folder) => sum + folder.games.length, 0)

  function addProduct(folder: CoveredFolder) {
    const owns = teamId > 0 && folder.team_ID === teamId
    if (folder.ID < 1) {
      onOpen(ice2027OpenQuestionnairePath(eventSlug, { add: true, competitor: folder.name }))
      return
    }
    if (owns) {
      onOpen(ice2027QuestionnairePath(folder.ID, eventSlug, { add: true }))
      return
    }
    if (folder.team_ID > 0) {
      onOpen(ice2027QuestionnairePath(folder.ID, eventSlug, { fill: true, add: true }))
      return
    }
    onOpen(ice2027OpenQuestionnairePath(eventSlug, { add: true, competitor: folder.name }))
  }

  function continueDraft(draft: CoveredFolder['folderDrafts'][number]) {
    if (draft.resume === 'own' && draft.competitorId > 0) {
      onOpen(ice2027QuestionnairePath(draft.competitorId, eventSlug, { draft: draft.draft_key }))
      return
    }
    if (draft.resume === 'help' && draft.competitorId > 0) {
      onOpen(ice2027QuestionnairePath(draft.competitorId, eventSlug, { fill: true, draft: draft.draft_key }))
      return
    }
    onOpen(ice2027OpenQuestionnairePath(eventSlug, { draft: draft.draft_key }))
  }

  function editGame(folder: CoveredFolder, game: IceCoveredGame) {
    const edit = game.game_ID > 0 ? String(game.game_ID) : game.name
    const owns = teamId > 0 && folder.team_ID === teamId
    onOpen(ice2027QuestionnairePath(folder.ID, eventSlug, { edit, fill: !owns }))
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, mb: 2 }}>
        <AppButton data-cy="ice-add-product" onClick={() => onOpen(ice2027OpenQuestionnairePath(eventSlug, { add: true }))}>Add product</AppButton>
        <Typography sx={{ color: 'text.secondary', fontSize: 13 }}>
          Choose the competitor first, and type the name if it is not listed.
        </Typography>
      </Box>
      <TextField
        data-cy="ice-search"
        fullWidth
        size="small"
        type="search"
        label="Search"
        placeholder="Competitor or game"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        sx={{ mb: 1 }}
      />
      <Typography sx={{ color: 'text.secondary', fontSize: 13, mb: 2 }}>
        {scoutedCount} scouted {scoutedCount === 1 ? 'game' : 'games'} across {built.length} {built.length === 1 ? 'competitor' : 'competitors'}.
      </Typography>
      {visible.length === 0 ? (
        <Typography sx={{ color: 'text.secondary' }}>
          {needle === '' ? 'No competitors yet.' : 'No competitor matches that search.'}
        </Typography>
      ) : (
        visible.map((folder) => {
          const hasRows = folder.games.length > 0 || folder.folderDrafts.length > 0
          const open = needle !== '' ? true : hasRows && !closed[folder.ID]
          const nameMatches = needle !== '' && folder.name.toLowerCase().includes(needle)
          const rowMatches = (label: string) => needle === '' || nameMatches || label.toLowerCase().includes(needle)
          return (
            <Paper key={folder.ID} elevation={0} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, mb: 1, overflow: 'hidden' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 1 }}>
                <Box
                  component="button"
                  type="button"
                  aria-expanded={open}
                  onClick={() => setClosed((current) => ({ ...current, [folder.ID]: open }))}
                  sx={{ ...iceCrumbSx, display: 'flex', alignItems: 'center', gap: 1, flex: 1, textAlign: 'left', color: 'text.primary' }}
                >
                  {open ? <ExpandMoreOutlinedIcon fontSize="small" /> : <ChevronRightOutlinedIcon fontSize="small" />}
                  <FolderOutlinedIcon fontSize="small" />
                  <Typography sx={{ fontWeight: 800 }}>{folder.name}</Typography>
                  <Chip size="small" label={`${folder.games.length} scouted`} />
                  {teamId > 0 && folder.team_ID === teamId ? <Chip size="small" color="primary" label="Your team" /> : null}
                </Box>
                <AppButton size="small" onClick={() => addProduct(folder)}>
                  Add
                </AppButton>
              </Box>
              {open ? (
                <Box sx={{ px: 2, pb: 1.5, display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {folder.folderDrafts.map((draft) => rowMatches(draft.game_name) ? (
                    <Box key={draft.draft_key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, py: 0.5 }}>
                      <Box>
                        <Typography sx={{ fontWeight: 700 }}>{draft.game_name}</Typography>
                        <Chip size="small" color="warning" label="Draft" sx={{ fontWeight: 700, mt: 0.5 }} />
                        {draft.by ? <Typography sx={{ color: 'text.secondary', fontSize: 12 }}>Started by {draft.by}</Typography> : null}
                      </Box>
                      <AppButton size="small" color="warning" onClick={() => continueDraft(draft)}>
                        Continue
                      </AppButton>
                    </Box>
                  ) : null)}
                  {folder.games.length === 0 && folder.folderDrafts.length === 0 ? (
                    <Typography sx={{ color: 'text.secondary', m: 0 }}>No games have been scouted yet.</Typography>
                  ) : null}
                  {folder.games.map((game) => {
                    if (!rowMatches(game.name)) {
                      return null
                    }
                    const owns = teamId > 0 && folder.team_ID === teamId
                    const canEdit = owns || game.filled_by.includes(userId)
                    const edit = game.game_ID > 0 ? String(game.game_ID) : game.name
                    return (
                      <Box key={`${game.game_ID}:${game.name}`} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, py: 0.5 }}>
                        <Typography sx={{ fontWeight: 700 }}>{game.name}</Typography>
                        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                          <IcePhotosButton photos={game.photos} title={`${folder.name} · ${game.name}`} />
                          {canEdit ? (
                            <AppButton size="small" variant="outlined" onClick={() => editGame(folder, game)}>
                              Edit
                            </AppButton>
                          ) : (
                            <AppButton
                              size="small"
                              variant="outlined"
                              onClick={() => onOpen(ice2027QuestionnairePath(folder.ID, eventSlug, { edit, view: true }))}
                            >
                              View
                            </AppButton>
                          )}
                          <AppButton
                            size="small"
                            variant="outlined"
                            onClick={() =>
                              onOpen(
                                ice2027EvaluationPath(folder.ID, eventSlug, {
                                  gameId: game.game_ID > 0 ? game.game_ID : undefined,
                                  gameName: game.game_ID > 0 ? undefined : game.name,
                                }),
                              )
                            }
                          >
                            Evaluation
                          </AppButton>
                        </Box>
                      </Box>
                    )
                  })}
                </Box>
              ) : null}
            </Paper>
          )
        })
      )}
    </Box>
  )
}

export default function Ice2027Page() {
  const { t } = useI18n()
  const { navigate, search } = useAppPath()
  const competitorId = useMemo(() => competitorIdFromSearch(search), [search])
  const extraOpen = useMemo(() => openFromSearch(search), [search])
  const fillRequested = useMemo(() => fillFromSearch(search), [search])
  const resumeDraftKey = useMemo(() => queryValue(search, 'draft'), [search])
  const resumeEdit = useMemo(() => queryValue(search, 'edit'), [search])
  const resumeAdd = useMemo(() => queryValue(search, 'add') === '1', [search])
  const preferredCompetitor = useMemo(() => queryValue(search, 'competitor'), [search])
  const listTab = useMemo(() => listTabFromSearch(search), [search])
  const eventSlug = useMemo(() => eventSlugFromSearch(search), [search])
  const [bootstrap, setBootstrap] = useState<IceBootstrap | null>(null)
  const [failed, setFailed] = useState('')
  const [flash, setFlash] = useState('')
  const [competitor, setCompetitor] = useState<IceCompetitor | null>(null)
  const [products, setProducts] = useState<IceScoutProduct[]>([])
  const [drafts, setDrafts] = useState<IceScoutProduct[]>([])
  const [games, setGames] = useState<IceGame[]>([])
  const [teamMembers, setTeamMembers] = useState<string[]>([])
  const [updatedBy, setUpdatedBy] = useState<string | null>(null)
  const [updatedAt, setUpdatedAt] = useState<string | null>(null)
  const [history, setHistory] = useState<IceQuestionnaireHistory[]>([])
  const [openMode, setOpenMode] = useState(false)
  const [forceNewProduct, setForceNewProduct] = useState(false)
  const [allCompetitors, setAllCompetitors] = useState<IceCompetitor[]>([])
  const [themeWorlds, setThemeWorlds] = useState<string[]>([])
  const [fieldLocations, setFieldLocations] = useState<IceFieldLocation[]>([])
  const [mechanicsOptions, setMechanicsOptions] = useState<Record<string, string> | undefined>()
  const [mechanicsHelp, setMechanicsHelp] = useState<Record<string, string> | undefined>()
  const [helping, setHelping] = useState(false)
  const [canEdit, setCanEdit] = useState(true)
  const [editScope, setEditScope] = useState<'all' | 'own' | 'none'>('all')
  const [mineCompetitor, setMineCompetitor] = useState('')

  const loadHub = useCallback(async () => {
    if (!eventSlug) {
      setBootstrap(null)
      return
    }
    try {
      setFailed('')
      const result = await loadIceHub()
      setBootstrap(result.data)
    } catch (error) {
      setFailed(error instanceof ApiError ? error.message : 'Scouting could not be loaded.')
    }
  }, [eventSlug, search])

  const eventName = bootstrap?.event?.name ?? 'Exhibition'

  useEffect(() => {
    document.title = competitorId || extraOpen
      ? `${eventName} ${t('pages.questionnaire', 'Questionnaire')} | MERKURflow`
      : `${eventName} | MERKURflow`
    return () => {
      document.title = 'MERKURflow'
    }
  }, [competitorId, extraOpen, eventName, t])

  useEffect(() => {
    void loadHub()
  }, [loadHub])

  useEffect(() => {
    if (!eventSlug) {
      setCompetitor(null)
      setProducts([])
      setGames([])
      setHistory([])
      setOpenMode(false)
      setHelping(false)
      return
    }
    const loadOpen = extraOpen || (listTab !== 'covered' && Boolean(bootstrap?.me?.attendant && bootstrap.competitors.length === 0))
    if (!competitorId && !loadOpen) {
      setCompetitor(null)
      setProducts([])
      setGames([])
      setHistory([])
      setOpenMode(false)
      setHelping(false)
      return
    }
    let cancelled = false
    const useHelp = Boolean(competitorId && !extraOpen && fillRequested)
    const loader = useHelp
      ? getIceQuestionnaire(competitorId as number, { fill: true }).then((data) => ({ data, pending: false }))
      : competitorId && !extraOpen
        ? loadIceQuestionnaire(competitorId)
        : loadIceOpenQuestionnaire()
    const pendingId = competitorId && !extraOpen ? competitorId : 0
    void loader
      .then(async (result) => {
        if (cancelled) {
          return
        }
        setCompetitor(result.data.competitor)
        setProducts(emptyProducts(result.data.products))
        setDrafts(result.data.drafts ?? [])
        setGames(result.data.games ?? result.data.all_games ?? [])
        setTeamMembers(result.data.team_members ?? [])
        setUpdatedBy(result.data.updated_by ?? null)
        setUpdatedAt(result.data.updated_at ?? null)
        setHistory(result.data.history ?? [])
        setOpenMode(Boolean(result.data.open || extraOpen || !competitorId))
        setHelping(Boolean(result.data.helping))
        setCanEdit(result.data.can_edit !== false)
        setEditScope(result.data.edit_scope ?? 'all')
        setForceNewProduct(Boolean(result.data.force_new_product))
        setAllCompetitors(result.data.all_competitors ?? bootstrap?.all_competitors ?? [])
        setThemeWorlds(result.data.theme_worlds ?? bootstrap?.theme_worlds ?? [])
        setFieldLocations(result.data.field_locations ?? [])
        setMechanicsOptions(result.data.mechanics_options ?? bootstrap?.mechanics_options)
        setMechanicsHelp(result.data.mechanics_help ?? bootstrap?.mechanics_help)
        setFailed('')
        if (result.pending && navigator.onLine && !useHelp) {
          const sync = await syncIcePending()
          if (cancelled || sync.uploaded < 1) {
            return
          }
          const refreshed =
            pendingId > 0 ? await loadIceQuestionnaire(pendingId, { preferServer: true }) : await loadIceOpenQuestionnaire({ preferServer: true })
          if (cancelled) {
            return
          }
          setCompetitor(refreshed.data.competitor)
          setProducts(emptyProducts(refreshed.data.products))
          setDrafts(refreshed.data.drafts ?? [])
          setGames(refreshed.data.games ?? refreshed.data.all_games ?? [])
          setTeamMembers(refreshed.data.team_members ?? [])
          setUpdatedBy(refreshed.data.updated_by ?? null)
          setUpdatedAt(refreshed.data.updated_at ?? null)
          setHistory(refreshed.data.history ?? [])
          setOpenMode(Boolean(refreshed.data.open || extraOpen || !competitorId))
          setHelping(Boolean(refreshed.data.helping))
          setCanEdit(refreshed.data.can_edit !== false)
          setEditScope(refreshed.data.edit_scope ?? 'all')
          setForceNewProduct(Boolean(refreshed.data.force_new_product))
          setAllCompetitors(refreshed.data.all_competitors ?? bootstrap?.all_competitors ?? [])
          setThemeWorlds(refreshed.data.theme_worlds ?? bootstrap?.theme_worlds ?? [])
          setFieldLocations(refreshed.data.field_locations ?? [])
          setMechanicsOptions(refreshed.data.mechanics_options ?? bootstrap?.mechanics_options)
          setMechanicsHelp(refreshed.data.mechanics_help ?? bootstrap?.mechanics_help)
          setFlash(
            sync.uploaded === 1
              ? 'Uploaded 1 saved form to the server.'
              : `Uploaded ${sync.uploaded} saved forms to the server.`,
          )
          await loadHub()
        }
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setFailed(error instanceof ApiError ? error.message : 'Questionnaire could not be loaded.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [competitorId, eventSlug, extraOpen, fillRequested, listTab, search, bootstrap, loadHub])

  if (!eventSlug) {
    return <IceEventPicker buildPath={(slug) => ice2027HubPath(slug)} />
  }

  async function save(next = products, silent = false) {
    const useOpen = openMode || extraOpen || !competitorId
    if (!useOpen && !competitorId) {
      return
    }
    if (!silent) {
      setFlash('')
    }
    try {
      const useHelp = helping && !useOpen && Boolean(competitorId)
      const result = useHelp
        ? await saveIceQuestionnaire(competitorId as number, next, { fill: true })
        : useOpen
          ? await persistIceOpenQuestionnaire(next)
          : await persistIceQuestionnaire(competitorId as number, next)
      const loaded = useHelp
        ? { data: await getIceQuestionnaire(competitorId as number, { fill: true }) }
        : useOpen
          ? await loadIceOpenQuestionnaire()
          : await loadIceQuestionnaire(competitorId as number)
      setCompetitor(loaded.data.competitor)
      setProducts(emptyProducts(loaded.data.products))
      setDrafts(loaded.data.drafts ?? [])
      setGames(loaded.data.games ?? loaded.data.all_games ?? [])
      setTeamMembers(loaded.data.team_members ?? [])
      setUpdatedBy(loaded.data.updated_by ?? null)
      setUpdatedAt(loaded.data.updated_at ?? null)
      setHistory(loaded.data.history ?? [])
      setOpenMode(Boolean(loaded.data.open || useOpen))
      setHelping(Boolean(loaded.data.helping))
      setCanEdit(loaded.data.can_edit !== false)
      setEditScope(loaded.data.edit_scope ?? 'all')
      setForceNewProduct(Boolean(loaded.data.force_new_product))
      setAllCompetitors(loaded.data.all_competitors ?? [])
      setThemeWorlds(loaded.data.theme_worlds ?? [])
      setFieldLocations(loaded.data.field_locations ?? [])
      if (!silent) {
        setFlash(result.message)
      }
      await loadHub()
    } catch (error) {
      setFailed(error instanceof ApiError ? error.message : 'Questionnaire could not be saved.')
      throw error
    }
  }

  async function discardDraft(storageId: number, draftKey: string) {
    try {
      setFailed('')
      await deleteIceDraft(storageId, draftKey)
      setFlash('Draft discarded.')
      await loadHub()
    } catch (error) {
      setFailed(error instanceof ApiError ? error.message : 'Draft could not be discarded.')
    }
  }

  const me = bootstrap?.me
  const evalProgress = me?.evaluation_progress
  const evalKind = evalProgress?.complete ? 'done' : evalProgress?.started ? 'started' : 'todo'
  const evalLabel = evalProgress?.complete
    ? `Done · ${evalProgress.rows}/${evalProgress.required}`
    : evalProgress?.started
      ? evalProgress.label
      : 'Not started'
  const evalButton = evalProgress?.complete ? t('common.edit', 'Edit') : evalProgress?.started ? t('ice.continue', 'Continue') : t('ice.begin', 'Start')
  const lists = bootstrap?.lists
  const assignedDraftCards = lists?.assigned_drafts ?? []
  const outsideDrafts = lists?.outside_drafts ?? []
  const outsideFilled = lists?.outside_filled ?? []
  const openBucket = lists?.open_bucket ?? []
  const coveredFolders = lists?.covered ?? []
  const userId = getStoredUser<AuthUser>()?.ID ?? 0
  const hasOutsideRows = outsideDrafts.length > 0 || outsideFilled.length > 0 || openBucket.length > 0
  const showingList = !competitorId && !extraOpen && !openMode

  return (
    <PageBackground>
      <AppHeader variant="brand" />
      <Box component="main" sx={{ flex: 1, px: { xs: 2, md: 3, lg: 4 }, py: { xs: 1.5, md: 2 } }}>
        <Box sx={{ maxWidth: 1100, mx: 'auto', width: '100%' }}>
          <Box component="nav" aria-label={t('common.breadcrumb', 'Breadcrumb')} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: { xs: 2, md: 3 }, fontSize: 13 }}>
            <Box component="button" type="button" onClick={() => navigate(APP_PATHS.home)} sx={iceCrumbSx}>
              <CrumbHome />
            </Box>
            <Box component="span" color="text.secondary">/</Box>
            {competitor ? (
              <>
                <Box component="button" type="button" onClick={() => navigate(ice2027HubPath(eventSlug))} sx={iceCrumbSx}>
                  {eventName}
                </Box>
                <Box component="span" color="text.secondary">/</Box>
                <Box component="button" type="button" onClick={() => navigate(ice2027HubPath(eventSlug))} sx={iceCrumbSx}>
                  Questionnaire
                </Box>
                <Box component="span" color="text.secondary">/</Box>
                <Box component="span">{competitor.name}</Box>
              </>
            ) : (
              <>
                <Box component="span">{eventName}</Box>
                <Box component="span" color="text.secondary">/</Box>
                <Box component="span">{t('pages.questionnaire', 'Questionnaire')}</Box>
              </>
            )}
          </Box>

          <IceHero
            kicker={
              competitor
                ? t('pages.scouting', 'Scouting questionnaire')
                : listTab === 'covered'
                  ? 'Games already scouted'
                  : t('pages.myTasksFor', 'My {name} tasks', { name: eventName })
            }
            title={competitor ? (openMode ? 'Any competitor' : competitor.name) : eventName}
          >
            {competitor
              ? 'Add each product in a dialog. The questionnaire, your 1–5 rating, and the photos for a game are one form. New products get a name; existing ones are chosen from this competitor’s games.'
              : listTab === 'covered'
                ? 'Each competitor lists the games that already have a questionnaire. Evaluation next to a game opens that competitor so you can rate it. Add product opens the questionnaire for that competitor.'
                : me?.scout
                  ? 'Open your assigned competitor, or use Any competitor for a game that is not on your list.'
                  : 'You can evaluate games and fill a questionnaire for any competitor.'}
          </IceHero>

          <IceOfflineBar onUploaded={loadHub} />

          {me ? (
            <IceTabs
              current="questionnaire"
              attendant={me.attendant}
              admin={me.admin}
              scout={me.scout}
              showTasks={Boolean(competitorId)}
            />
          ) : null}

          {me?.attendant ? (
            <Box sx={{ display: 'flex', gap: 2, borderBottom: '1px solid', borderColor: 'divider', mb: 3 }}>
              <Box
                component="button"
                type="button"
                onClick={() => navigate(ice2027HubPath(eventSlug, 'mine'))}
                sx={{
                  border: 0,
                  borderBottom: '2px solid',
                  borderColor: listTab === 'mine' && showingList ? 'secondary.main' : 'transparent',
                  bgcolor: 'transparent',
                  color: listTab === 'mine' && showingList ? 'secondary.main' : 'text.secondary',
                  font: 'inherit',
                  fontWeight: 700,
                  px: 0.5,
                  pb: 1,
                  cursor: 'pointer',
                }}
              >
                My questionnaires
              </Box>
              <Box
                component="button"
                type="button"
                onClick={() => navigate(ice2027HubPath(eventSlug, 'covered'))}
                sx={{
                  border: 0,
                  borderBottom: '2px solid',
                  borderColor: listTab === 'covered' && showingList ? 'secondary.main' : 'transparent',
                  bgcolor: 'transparent',
                  color: listTab === 'covered' && showingList ? 'secondary.main' : 'text.secondary',
                  font: 'inherit',
                  fontWeight: 700,
                  px: 0.5,
                  pb: 1,
                  cursor: 'pointer',
                }}
              >
                Competitors data
              </Box>
            </Box>
          ) : null}

          {failed ? (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {failed}
            </Alert>
          ) : null}
          {flash ? (
            <Alert severity="success" sx={{ mb: 2 }} onClose={() => setFlash('')}>
              {flash}
            </Alert>
          ) : null}

          {!competitorId && bootstrap && me && !me.attendant ? (
            <Alert severity="info">
              {eventName} questionnaires and evaluation are only available to attendants. Use Admin to mark attendants.
            </Alert>
          ) : null}

          {showingList && listTab === 'mine' && bootstrap && me?.attendant && me.scout ? (
            <>
              <Typography sx={{ color: 'text.secondary', mb: 2 }}>
                Your team: <Box component="strong" sx={{ color: 'secondary.main' }}>{me.team?.name}</Box>
                {me.team_members && me.team_members.length > 0 ? (
                  <Box component="span" sx={{ ml: 1.5, color: 'text.secondary', fontSize: 13 }}>
                    {me.team_members.join(' & ')}
                  </Box>
                ) : null}
                <Box component="span" sx={{ mx: 1.5 }}>
                  Questionnaires <strong>{me.questionnaires_started ?? me.questionnaires_done}/{me.questionnaires_total}</strong> started
                  {me.questionnaires_done ? ` · ${me.questionnaires_done} done` : ''}
                </Box>
                Ratings {statusChip(evalKind, evalLabel)}
                <AppButton
                  size="small"
                  variant="outlined"
                  color="secondary"
                  sx={{ ml: 1 }}
                  onClick={() => navigate(ice2027EvaluationPath(undefined, eventSlug))}
                >
                  {t('ice.evaluationTable', 'Evaluation table')} · {evalButton}
                </AppButton>
              </Typography>
              {evalProgress?.started && !evalProgress.complete ? (
                <Alert severity="warning" sx={{ mb: 2 }}>
                  {evalProgress.detail}{' '}
                  <Box component="button" type="button" onClick={() => navigate(ice2027EvaluationPath(undefined, eventSlug))} sx={{ ...iceCrumbSx, display: 'inline' }}>
                    Continue evaluation
                  </Box>
                </Alert>
              ) : null}
              {bootstrap.competitors.length === 0 && !hasOutsideRows ? (
                <Alert severity="info">No competitors are assigned to your team yet.</Alert>
              ) : (
                <Tabs
                  value={mineCompetitor || (bootstrap.competitors[0] ? String(bootstrap.competitors[0].ID) : 'any')}
                  onChange={(_event, value: string) => setMineCompetitor(value)}
                  variant="scrollable"
                  scrollButtons="auto"
                  sx={{ mb: 2, borderBottom: '1px solid', borderColor: 'divider' }}
                >
                  {bootstrap.competitors.map((item) => (
                    <Tab key={item.ID} value={String(item.ID)} label={item.name} />
                  ))}
                  <Tab value="any" label="Any competitor" />
                </Tabs>
              )}
              {(mineCompetitor || (bootstrap.competitors[0] ? String(bootstrap.competitors[0].ID) : 'any')) !== 'any' && bootstrap.competitors.length > 0 ? (
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr', gap: 2 }}>
                  {bootstrap.competitors.filter((item) => String(item.ID) === (mineCompetitor || String(bootstrap.competitors[0]?.ID ?? ''))).map((item) => {
                    const qKind = item.questionnaire_done ? 'done' : item.questionnaire_started ? 'started' : 'todo'
                    const qLabel = item.questionnaire_done ? t('ice.done', 'Done') : item.questionnaire_started ? t('ice.started', 'Started') : t('ice.notStarted', 'Not started')
                    const qButton = item.questionnaire_done ? t('common.edit', 'Edit') : item.questionnaire_started ? t('ice.continue', 'Continue') : t('ice.begin', 'Start')
                    return (
                      <Paper
                        key={item.ID}
                        elevation={0}
                        sx={{
                          border: '1px solid',
                          borderColor: 'divider',
                          borderLeft: '4px solid',
                          borderLeftColor: 'primary.main',
                          borderRadius: 2,
                          p: 2.5,
                        }}
                      >
                        <Typography component="h2" sx={{ fontWeight: 800, fontSize: 22, mb: 0.5 }}>
                          {item.name}
                        </Typography>
                        <Typography sx={{ color: 'text.secondary', mb: 1.5 }}>{gameLabel(item.game_count)}</Typography>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
                          <Box>
                            <Typography sx={{ fontWeight: 700 }}>
                              Questionnaire &amp; rating{' '}
                              <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400, fontSize: 13 }}>
                                (shared)
                              </Box>
                            </Typography>
                            {statusChip(qKind, qLabel)}
                            <Typography sx={{ color: 'text.secondary', fontSize: 12, mt: 0.5 }}>
                              Your 1–5 rating is saved with each game and stays yours.
                            </Typography>
                          </Box>
                          <AppButton
                            size="small"
                            variant={item.questionnaire_done ? 'outlined' : 'contained'}
                            onClick={() => navigate(ice2027QuestionnairePath(item.ID, eventSlug))}
                          >
                            {qButton}
                          </AppButton>
                        </Box>
                        {(coveredFolders.find((folder) => folder.ID === item.ID)?.games ?? []).map((game) => (
                          <Typography key={`${item.ID}:${game.game_ID}:${game.name}`} sx={{ fontWeight: 700, pt: 1.5 }}>
                            {game.name}
                          </Typography>
                        ))}
                        {(assignedDraftCards.find((card) => card.ID === item.ID)?.drafts ?? []).map((draft) => (
                          <Box key={draft.draft_key} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pt: 1.5, mt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
                            <Box>
                              <Typography sx={{ fontWeight: 700 }}>{draft.game_name || 'Unfinished game'}</Typography>
                              <Chip size="small" color="warning" label="Draft" sx={{ fontWeight: 700, mt: 0.5 }} />
                              {draft.by ? <Typography sx={{ color: 'text.secondary', fontSize: 12 }}>Started by {draft.by}</Typography> : null}
                            </Box>
                            <AppButton size="small" color="warning" onClick={() => navigate(ice2027QuestionnairePath(item.ID, eventSlug, { draft: draft.draft_key }))}>
                              Continue
                            </AppButton>
                          </Box>
                        ))}
                      </Paper>
                    )
                  })}
                </Box>
              ) : null}
            </>
          ) : null}

          {showingList && listTab === 'mine' && bootstrap && me?.attendant && me.scout && (mineCompetitor === 'any' || (bootstrap.competitors.length === 0 && hasOutsideRows)) ? (
            <Paper
              elevation={0}
              sx={{
                mt: 2,
                border: '1px solid',
                borderColor: 'divider',
                borderLeft: '4px solid',
                borderLeftColor: 'merkur.yellow',
                borderRadius: 2,
                p: 2.5,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Box>
                  <Typography component="h2" sx={{ fontWeight: 800, fontSize: 22, mb: 0.5 }}>
                    Any competitor
                  </Typography>
                  <Typography sx={{ color: 'text.secondary', mb: 1 }}>
                    New product or any catalog game
                  </Typography>
                  {statusChip(
                    me.extra_questionnaire?.complete ? 'done' : me.extra_questionnaire?.started ? 'started' : 'todo',
                    me.extra_questionnaire?.complete ? t('ice.done', 'Done') : me.extra_questionnaire?.started ? t('ice.started', 'Started') : t('ice.optional', 'Optional'),
                  )}
                </Box>
                <AppButton
                  size="small"
                  variant={me.extra_questionnaire?.complete ? 'outlined' : 'contained'}
                  onClick={() => navigate(ice2027OpenQuestionnairePath(eventSlug))}
                >
                  {me.extra_questionnaire?.complete ? t('common.edit', 'Edit') : me.extra_questionnaire?.started ? t('ice.continue', 'Continue') : t('ice.begin', 'Start')}
                </AppButton>
              </Box>
              {outsideDrafts.map((card) =>
                card.drafts.map((draft) => {
                  const storageId = draft.storage_ID || card.storage_ID || card.ID
                  const href = card.resume === 'help' && card.ID > 0
                    ? ice2027QuestionnairePath(card.ID, eventSlug, { fill: true, draft: draft.draft_key })
                    : ice2027OpenQuestionnairePath(eventSlug, { draft: draft.draft_key })
                  return (
                    <Box key={`${card.ID}:${draft.draft_key}`} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pt: 1.5, mt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
                      <Box>
                        <Typography sx={{ fontWeight: 800 }}>{card.name}</Typography>
                        <Typography>{draft.game_name || 'Unfinished game'}</Typography>
                        <Chip size="small" color="warning" label="Draft" sx={{ fontWeight: 700, mt: 0.5 }} />
                      </Box>
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                        <AppButton size="small" color="warning" onClick={() => navigate(href)}>
                          Continue
                        </AppButton>
                        <AppButton size="small" variant="outlined" color="secondary" onClick={() => void discardDraft(storageId, draft.draft_key)}>
                          Discard
                        </AppButton>
                      </Box>
                    </Box>
                  )
                }),
              )}
              {outsideFilled.map((card) => (
                <Box key={`${card.ID}:${card.game_ID}:${card.game_name}`} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pt: 1.5, mt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
                  <Box>
                    <Typography sx={{ fontWeight: 800 }}>{card.name}</Typography>
                    <Typography>{card.game_name}</Typography>
                    <Chip size="small" color="success" label="Saved" sx={{ fontWeight: 700, mt: 0.5 }} />
                  </Box>
                  <AppButton
                    size="small"
                    variant="outlined"
                    onClick={() => navigate(ice2027QuestionnairePath(card.ID, eventSlug, { fill: true, edit: card.game_ID > 0 ? String(card.game_ID) : card.game_name }))}
                  >
                    Edit
                  </AppButton>
                </Box>
              ))}
              {openBucket.map((card) => (
                <Box key={`${card.name}:${card.edit}`} sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pt: 1.5, mt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
                  <Box>
                    <Typography sx={{ fontWeight: 800 }}>{card.name}</Typography>
                    <Typography>{card.game_name}</Typography>
                    <Chip size="small" color="success" label="Saved" sx={{ fontWeight: 700, mt: 0.5 }} />
                  </Box>
                  <AppButton size="small" variant="outlined" onClick={() => navigate(ice2027OpenQuestionnairePath(eventSlug, { edit: card.edit }))}>
                    Edit
                  </AppButton>
                </Box>
              ))}
            </Paper>
          ) : null}

          {showingList && listTab === 'covered' && bootstrap && me?.attendant ? (
            <CoveredBoard
              folders={coveredFolders}
              draftCards={[...outsideDrafts, ...assignedDraftCards]}
              teamId={me.team?.ID ?? 0}
              userId={userId}
              eventSlug={eventSlug}
              onOpen={(path) => navigate(path)}
            />
          ) : null}

          {showingList && listTab === 'mine' && bootstrap && me?.attendant && !me.scout ? (
            <Alert severity="info" sx={{ mb: 2 }}>
              You are not on a scouting team. You can still add products for any competitor, and evaluation is optional.
            </Alert>
          ) : null}

          {(competitorId || extraOpen || openMode) && competitor ? (
            <>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mb: 2 }}>
                <AppButton
                  size="small"
                  variant="outlined"
                  color="secondary"
                  startIcon={<ArrowBackOutlinedIcon />}
                  onClick={() => navigate(helping ? ice2027HubPath(eventSlug, 'covered') : ice2027HubPath(eventSlug))}
                >
                  {helping ? 'Competitors data' : 'My tasks'}
                </AppButton>
                {statusChip(
                  competitor.questionnaire_done || (openMode && products.length > 0 && extraOpen && me?.extra_questionnaire?.complete)
                    ? 'done'
                    : competitor.questionnaire_started || products.length > 0
                      ? 'started'
                      : 'todo',
                  competitor.questionnaire_done || me?.extra_questionnaire?.complete
                    ? 'Done'
                    : competitor.questionnaire_started || products.length > 0
                      ? 'Started'
                      : 'Not started',
                )}
                {openMode ? (
                  <Typography sx={{ color: 'text.secondary', fontSize: 13 }}>
                    {me?.scout
                      ? 'This is extra to your assigned competitors. Pick any competitor, then a catalog game or New product.'
                      : 'You are not on a scouting team. Use Add product for each game and select the competitor.'}
                  </Typography>
                ) : (competitor.questionnaire_started || products.length > 0) && !competitor.questionnaire_done ? (
                  <Typography sx={{ color: 'text.secondary', fontSize: 13 }}>Your teammate can see this questionnaire as started too.</Typography>
                ) : null}
              </Box>
              <IceQuestionnaireForm
                products={products}
                drafts={drafts}
                games={games}
                competitorId={competitor.ID}
                competitorName={openMode ? '' : competitor.name}
                teamMembers={openMode ? [] : teamMembers}
                updatedBy={updatedBy}
                updatedAt={updatedAt}
                history={history}
                allCompetitors={allCompetitors}
                themeWorlds={themeWorlds}
                fieldLocations={fieldLocations}
                mechanicsOptions={mechanicsOptions}
                mechanicsHelp={mechanicsHelp}
                openMode={openMode}
                canEdit={canEdit}
                editScope={editScope}
                userId={userId}
                forceNewProduct={forceNewProduct}
                resumeDraftKey={resumeDraftKey}
                resumeEdit={resumeEdit}
                resumeAdd={resumeAdd}
                preferredCompetitor={preferredCompetitor}
                onChange={setProducts}
                onDraftsChange={setDrafts}
                onPersist={(next) => save(next, true)}
              />
            </>
          ) : null}
        </Box>
      </Box>
      <AppFooter />
    </PageBackground>
  )
}
