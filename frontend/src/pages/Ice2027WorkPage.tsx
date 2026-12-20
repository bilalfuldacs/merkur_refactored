import { useEffect, useMemo, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import Paper from '@mui/material/Paper'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import { ApiError } from '@/api'
import { getIce2027, getIceWork } from '@/api/ice2027'
import type { IceBootstrap, IceWorkBoard } from '@/api/ice2027'
import { IceEventPicker, IceHero, IcePhotosButton, IceTabs, iceCrumbSx } from '@/components/ice2027'
import { AppFooter, AppHeader, CrumbHome, PageBackground } from '@/components/layout'
import { AppTextField } from '@/components/ui'
import { useI18n } from '@/i18n'
import { APP_PATHS, eventSlugFromSearch, ice2027HubPath, ice2027WorkPath, useAppPath } from '@/routing'

function StatusBadge({ state }: { state: 'done' | 'open' }) {
  return (
    <Chip
      size="small"
      color={state === 'done' ? 'success' : 'error'}
      label={state === 'done' ? 'Done' : 'Not started'}
    />
  )
}

export default function Ice2027WorkPage() {
  const { t } = useI18n()
  const { navigate, search } = useAppPath()
  const eventSlug = useMemo(() => eventSlugFromSearch(search), [search])
  const [bootstrap, setBootstrap] = useState<IceBootstrap | null>(null)
  const [board, setBoard] = useState<IceWorkBoard | null>(null)
  const [competitor, setCompetitor] = useState('')
  const [gameQuery, setGameQuery] = useState('')
  const [failed, setFailed] = useState('')
  const eventName = board?.event?.name ?? bootstrap?.event?.name ?? 'Competitive Intelligence'

  useEffect(() => {
    document.title = `${eventName} ${t('ice.teamsWork', 'Teams work')} | MERKURflow`
    return () => {
      document.title = 'MERKURflow'
    }
  }, [eventName, t])

  useEffect(() => {
    if (!eventSlug) {
      setBootstrap(null)
      setBoard(null)
      return
    }
    let cancelled = false
    void Promise.all([getIce2027(), getIceWork()])
      .then(([hub, work]) => {
        if (cancelled) return
        setBootstrap(hub)
        setBoard(work)
        setFailed('')
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setFailed(error instanceof ApiError ? error.message : 'Teams work could not be loaded.')
        }
      })
    return () => {
      cancelled = true
    }
  }, [eventSlug, search])

  const query = gameQuery.trim().toLowerCase()
  const groups = (board?.competitors ?? [])
    .map((group) => {
      if (competitor !== '' && group.competitor !== competitor) {
        return null
      }
      const games = group.games.filter((game) => query === '' || game.name.toLowerCase().includes(query))
      if (query !== '' && games.length === 0) {
        return null
      }
      return { ...group, games }
    })
    .filter((group): group is NonNullable<typeof group> => group !== null)
  const shownGames = groups.reduce((total, group) => total + group.games.length, 0)

  if (!eventSlug) {
    return <IceEventPicker buildPath={(slug) => ice2027WorkPath(slug)} />
  }

  return (
    <PageBackground>
      <AppHeader variant="brand" />
      <Box component="main" sx={{ flex: 1, px: { xs: 2, md: 3, lg: 4 }, py: { xs: 1.5, md: 2 } }}>
        <Box sx={{ maxWidth: 1100, mx: 'auto', width: '100%' }}>
          <Box component="nav" aria-label={t('common.breadcrumb', 'Breadcrumb')} sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 3, fontSize: 13 }}>
            <Box component="button" type="button" onClick={() => navigate(APP_PATHS.home)} sx={iceCrumbSx}>
              <CrumbHome />
            </Box>
            <Box component="span" color="text.secondary">/</Box>
            <Box component="button" type="button" onClick={() => navigate(ice2027HubPath(eventSlug))} sx={iceCrumbSx}>
              {eventName}
            </Box>
            <Box component="span" color="text.secondary">/</Box>
            <Box component="span">{t('ice.teamsWork', 'Teams work')}</Box>
          </Box>

          <IceHero kicker={t('ice.teamsWork', 'Teams work')} title={t('ice.competitorsAndGames', 'Competitors and games')}>
            {t(
              'ice.teamsWorkIntro',
              'See which games have a questionnaire, an evaluation, and pictures. {done} games are done on both. {open} are still open.',
              { done: board?.done ?? 0, open: board?.open ?? 0 },
            )}
          </IceHero>

          <IceTabs
            current="work"
            attendant={Boolean(bootstrap?.me.attendant)}
            admin={Boolean(bootstrap?.me.admin)}
            scout={Boolean(bootstrap?.me.scout)}
          />

          {failed ? (
            <Alert severity="warning" sx={{ mb: 2 }}>
              {failed}
            </Alert>
          ) : null}

          {!board && !failed ? <Typography sx={{ color: 'text.secondary' }}>Loading…</Typography> : null}

          {board && board.competitors.length === 0 ? (
            <Alert severity="info">No competitors yet.</Alert>
          ) : null}

          {board && board.competitors.length > 0 ? (
            <Paper elevation={0} sx={{ overflow: 'hidden', border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
              <Box sx={{ p: 2.5, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.2fr 1.6fr auto' }, gap: 2, alignItems: 'end' }}>
                <AppTextField
                  select
                  label="Competitor"
                  value={competitor}
                  onChange={(event) => setCompetitor(event.target.value)}
                >
                  <MenuItem value="">All competitors</MenuItem>
                  {board.competitors.map((group) => (
                    <MenuItem key={group.competitor} value={group.competitor}>
                      {group.competitor}
                    </MenuItem>
                  ))}
                </AppTextField>
                <AppTextField
                  label="Game"
                  value={gameQuery}
                  placeholder="Type a game name"
                  onChange={(event) => setGameQuery(event.target.value)}
                />
                <Typography sx={{ color: 'text.secondary', fontSize: 13, pb: 1 }}>
                  {shownGames} {shownGames === 1 ? 'game' : 'games'}
                </Typography>
              </Box>
              <Box sx={{ overflowX: 'auto' }}>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Game</TableCell>
                      <TableCell align="center" sx={{ width: 150 }}>Questionnaire</TableCell>
                      <TableCell align="center" sx={{ width: 150 }}>Evaluation</TableCell>
                      <TableCell align="center" sx={{ width: 160 }}>Pictures</TableCell>
                    </TableRow>
                  </TableHead>
                  {groups.map((group) => {
                    const total = group.done + group.open
                    return (
                      <TableBody key={group.competitor}>
                        <TableRow sx={{ bgcolor: 'action.hover' }}>
                          <TableCell colSpan={4}>
                            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
                              <Typography sx={{ fontWeight: 700 }}>{group.competitor}</Typography>
                              <Typography sx={{ color: 'text.secondary', fontSize: 13 }}>
                                {total > 0 ? `${group.done}/${total} done` : 'No games yet'}
                              </Typography>
                            </Box>
                          </TableCell>
                        </TableRow>
                        {group.games.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={4} sx={{ color: 'text.secondary', pl: 4 }}>
                              No games yet
                            </TableCell>
                          </TableRow>
                        ) : null}
                        {group.games.map((game) => (
                          <TableRow key={`${group.competitor}-${game.name}`}>
                            <TableCell sx={{ pl: 4 }}>
                              {game.name}
                              {game.is_new ? <Chip size="small" label="New" sx={{ ml: 1 }} /> : null}
                            </TableCell>
                            <TableCell align="center">
                              <StatusBadge state={game.questionnaire} />
                            </TableCell>
                            <TableCell align="center">
                              <StatusBadge state={game.evaluation} />
                            </TableCell>
                            <TableCell align="center">
                              <IcePhotosButton photos={game.photos} title={`${group.competitor} · ${game.name}`} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    )
                  })}
                </Table>
              </Box>
              {groups.length === 0 ? (
                <Typography sx={{ color: 'text.secondary', p: 2.5 }}>No games match this filter.</Typography>
              ) : null}
            </Paper>
          ) : null}
        </Box>
      </Box>
      <AppFooter />
    </PageBackground>
  )
}
