import { useMemo, useState } from 'react'
import KeyboardArrowDownOutlinedIcon from '@mui/icons-material/KeyboardArrowDownOutlined'
import KeyboardArrowUpOutlinedIcon from '@mui/icons-material/KeyboardArrowUpOutlined'
import RestartAltOutlinedIcon from '@mui/icons-material/RestartAltOutlined'
import SearchIcon from '@mui/icons-material/Search'
import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import Collapse from '@mui/material/Collapse'
import IconButton from '@mui/material/IconButton'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import ToggleButton from '@mui/material/ToggleButton'
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup'
import Typography from '@mui/material/Typography'
import type { InstallationJurisdiction } from '@/api'
import { AppButton, AppTextField } from '@/components/ui'
import { UserAvatar } from '@/components/user'
import { tableBrowsePath } from '@/config/tablePages'
import { useI18n } from '@/i18n'
import { useAppPath } from '@/routing'
import { PERF_SLICES } from './chartConfig'

type StatusFilter = 'all' | 'live' | 'test' | 'planned'

const headerSx = {
  bgcolor: 'grey.50',
  fontWeight: 800,
  whiteSpace: 'nowrap',
} as const

function parseCount(value: string): number | null {
  const trimmed = value.trim()
  if (trimmed === '') {
    return null
  }
  const n = Number(trimmed)
  return Number.isFinite(n) && n >= 0 ? n : null
}

export function JurisdictionTable({
  rows,
  decolorize = false,
}: {
  rows: InstallationJurisdiction[]
  decolorize?: boolean
}) {
  const { navigate } = useAppPath()
  const { t, locale } = useI18n()
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [query, setQuery] = useState('')
  const [installedFrom, setInstalledFrom] = useState('')
  const [installedTo, setInstalledTo] = useState('')
  const [minLive, setMinLive] = useState('')
  const [minTest, setMinTest] = useState('')
  const [minPlanned, setMinPlanned] = useState('')
  const [openId, setOpenId] = useState<number | null>(null)

  const filtersDirty =
    filter !== 'all' ||
    query.trim() !== '' ||
    installedFrom !== '' ||
    installedTo !== '' ||
    minLive !== '' ||
    minTest !== '' ||
    minPlanned !== ''

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const from = installedFrom.trim()
    const to = installedTo.trim()
    const liveMin = parseCount(minLive)
    const testMin = parseCount(minTest)
    const plannedMin = parseCount(minPlanned)

    return rows.filter((row) => {
      if (filter === 'live' && row.live <= 0) {
        return false
      }
      if (filter === 'test' && row.test <= 0) {
        return false
      }
      if (filter === 'planned' && row.planned <= 0) {
        return false
      }
      if (liveMin !== null && row.live < liveMin) {
        return false
      }
      if (testMin !== null && row.test < testMin) {
        return false
      }
      if (plannedMin !== null && row.planned < plannedMin) {
        return false
      }
      const first = typeof row.first_installed === 'string' ? row.first_installed.slice(0, 10) : ''
      if (from && (!first || first < from)) {
        return false
      }
      if (to && (!first || first > to)) {
        return false
      }
      if (needle === '') {
        return true
      }
      return [row.name, row.name_english, row.iso3166, row.short_name, row.segment_name]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(needle)
    })
  }, [filter, installedFrom, installedTo, minLive, minPlanned, minTest, query, rows])

  function resetFilters() {
    setFilter('all')
    setQuery('')
    setInstalledFrom('')
    setInstalledTo('')
    setMinLive('')
    setMinTest('')
    setMinPlanned('')
  }

  return (
    <Box
      sx={{
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 2,
        bgcolor: 'background.paper',
        overflow: 'hidden',
      }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, p: 2 }}>
        <Box sx={{ flex: 1, minWidth: 180 }}>
          <Typography sx={{ fontWeight: 800, fontSize: 18 }}>{t('reports.installedBy', 'Installed by jurisdiction')}</Typography>
          <Typography color="text.secondary" sx={{ fontSize: 13 }}>
            {visible.length === 1
              ? t('reports.oneJurisdictionShown', '1 jurisdiction shown')
              : t('reports.manyJurisdictionsShown', '{count} jurisdictions shown', { count: visible.length })}
          </Typography>
        </Box>
        <ToggleButtonGroup
          exclusive
          size="small"
          value={filter}
          onChange={(_event, value: StatusFilter | null) => {
            if (value) {
              setFilter(value)
            }
          }}
        >
          <ToggleButton value="all">{t('reports.all', 'All')}</ToggleButton>
          <ToggleButton value="live">{t('reports.live', 'Live')}</ToggleButton>
          <ToggleButton value="test">{t('reports.test', 'Test')}</ToggleButton>
          <ToggleButton value="planned">{t('reports.planned', 'Planned')}</ToggleButton>
        </ToggleButtonGroup>
        <AppTextField
          size="small"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t('reports.searchJurisdictions', 'Country, market or code')}
          aria-label={t('reports.searchJurisdictionsLabel', 'Search jurisdictions')}
          startIcon={<SearchIcon />}
          sx={{ width: { xs: '100%', sm: 240 } }}
        />
        <AppButton
          size="small"
          variant="outlined"
          color="inherit"
          disabled={!filtersDirty}
          startIcon={<RestartAltOutlinedIcon />}
          onClick={resetFilters}
        >
          {t('common.resetFilters', 'Reset')}
        </AppButton>
      </Box>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: '1fr 1fr',
            md: 'repeat(5, minmax(0, 1fr))',
          },
          gap: 1.25,
          px: 2,
          pb: 2,
        }}
      >
        <AppTextField
          size="small"
          type="date"
          label={t('reports.firstInstalledFrom', 'First installed from')}
          value={installedFrom}
          onChange={(event) => setInstalledFrom(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <AppTextField
          size="small"
          type="date"
          label={t('reports.firstInstalledTo', 'First installed to')}
          value={installedTo}
          onChange={(event) => setInstalledTo(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <AppTextField
          size="small"
          type="number"
          label={t('reports.minLive', 'Min live')}
          value={minLive}
          onChange={(event) => setMinLive(event.target.value)}
          slotProps={{ htmlInput: { min: 0 } }}
        />
        <AppTextField
          size="small"
          type="number"
          label={t('reports.minTest', 'Min test')}
          value={minTest}
          onChange={(event) => setMinTest(event.target.value)}
          slotProps={{ htmlInput: { min: 0 } }}
        />
        <AppTextField
          size="small"
          type="number"
          label={t('reports.minPlanned', 'Min planned')}
          value={minPlanned}
          onChange={(event) => setMinPlanned(event.target.value)}
          slotProps={{ htmlInput: { min: 0 } }}
        />
      </Box>

      <Box sx={{ overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ ...headerSx, width: 48 }} />
              <TableCell sx={headerSx}>{t('reports.jurisdiction', 'Jurisdiction')}</TableCell>
              <TableCell sx={headerSx}>{t('reports.firstInstalled', 'First installed')}</TableCell>
              <TableCell sx={{ ...headerSx, textAlign: 'right' }}>{t('reports.live', 'Live')}</TableCell>
              <TableCell sx={{ ...headerSx, textAlign: 'right' }}>{t('reports.test', 'Test')}</TableCell>
              <TableCell sx={{ ...headerSx, textAlign: 'right' }}>{t('reports.planned', 'Planned')}</TableCell>
              <TableCell sx={{ ...headerSx, textAlign: 'center' }}>{t('reports.performance', 'Performance')}</TableCell>
              <TableCell sx={{ ...headerSx, textAlign: 'center' }}>{t('reports.technical', 'Technical')}</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visible.length === 0 ? (
              <TableRow>
                <TableCell colSpan={8}>
                  <Typography color="text.secondary" sx={{ py: 2, textAlign: 'center' }}>
                    {t('reports.noJurisdictions', 'No jurisdictions match this view.')}
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              visible.map((row) => {
                const open = openId === row.ID
                return (
                  <JurisdictionRows
                    key={row.ID}
                    row={row}
                    open={open}
                    decolorize={decolorize}
                    onToggle={() => setOpenId(open ? null : row.ID)}
                    onOpenSite={(id) => navigate(`${tableBrowsePath('installations')}?id=${id}`)}
                    locale={locale}
                  />
                )
              })
            )}
          </TableBody>
        </Table>
      </Box>
    </Box>
  )
}

function JurisdictionRows({
  row,
  open,
  decolorize,
  onToggle,
  onOpenSite,
  locale,
}: {
  row: InstallationJurisdiction
  open: boolean
  decolorize: boolean
  onToggle: () => void
  onOpenSite: (id: number) => void
  locale: string
}) {
  const { t } = useI18n()
  return (
    <>
      <TableRow hover sx={{ '& td': { borderBottom: open ? 0 : undefined } }}>
        <TableCell>
          <IconButton size="small" aria-label={open ? t('reports.hideVenues', 'Hide venues') : t('reports.showVenues', 'Show venues')} onClick={onToggle}>
            {open ? <KeyboardArrowUpOutlinedIcon /> : <KeyboardArrowDownOutlinedIcon />}
          </IconButton>
        </TableCell>
        <TableCell>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ display: 'flex' }}>
              {row.people.slice(0, 4).map((person) => (
                <Box key={person.ID} sx={{ mr: '-6px' }}>
                  <UserAvatar user={person} decolorize={decolorize} />
                </Box>
              ))}
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 800 }}>
                {row.flag ? `${row.flag} ` : ''}
                {row.name}
              </Typography>
              <Typography color="text.secondary" sx={{ fontSize: 12 }}>
                {[row.iso3166, row.segment_name].filter(Boolean).join(' · ')}
              </Typography>
            </Box>
          </Box>
        </TableCell>
        <TableCell>{formatDate(row.first_installed, locale, t('reports.notRecorded', 'Not recorded'))}</TableCell>
        <TableCell align="right" sx={{ fontWeight: 800 }}>
          {row.live}
        </TableCell>
        <TableCell align="right" sx={{ fontWeight: 800 }}>
          {row.test}
        </TableCell>
        <TableCell align="right" sx={{ fontWeight: 800 }}>
          {row.planned}
        </TableCell>
        <TableCell align="center">
          <PerfBadge value={row.performance} />
        </TableCell>
        <TableCell align="center">
          <TechCell red={row.tech.red} yellow={row.tech.yellow} green={row.tech.green} reports={row.tech.reports} />
        </TableCell>
      </TableRow>
      <TableRow>
        <TableCell colSpan={8} sx={{ py: 0, borderBottom: open ? undefined : 0 }}>
          <Collapse in={open} unmountOnExit>
            <Box sx={{ px: 2, pb: 2, pl: { md: 8 } }}>
              {row.sites.map((site) => (
                <Box
                  key={site.ID}
                  sx={{
                    display: 'grid',
                    gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.4fr) 90px 70px 70px 70px 90px 90px' },
                    gap: 1,
                    alignItems: 'center',
                    py: 1,
                    borderTop: '1px solid',
                    borderColor: 'divider',
                  }}
                >
                  <Box>
                    <Box
                      component="button"
                      type="button"
                      onClick={() => onOpenSite(site.ID)}
                      sx={{
                        border: 0,
                        p: 0,
                        bgcolor: 'transparent',
                        color: 'info.main',
                        font: 'inherit',
                        fontWeight: 800,
                        cursor: 'pointer',
                        textAlign: 'left',
                        '&:hover': { textDecoration: 'underline' },
                      }}
                    >
                      {site.venue}
                    </Box>
                    <Typography color="text.secondary" sx={{ fontSize: 12.5 }}>
                      {[site.first_install_type, site.rtp ? `RTP ${site.rtp}` : null, site.comment]
                        .filter(Boolean)
                        .join(' · ') || t('reports.noNotes', 'No extra notes')}
                    </Typography>
                  </Box>
                  <Typography color="text.secondary">{formatDate(site.date, locale, t('reports.notRecorded', 'Not recorded'))}</Typography>
                  <Typography sx={{ fontWeight: 700 }}>{t('reports.liveCount', '{count} live', { count: site.live })}</Typography>
                  <Typography>{t('reports.testCount', '{count} test', { count: site.test })}</Typography>
                  <Typography>{t('reports.plannedCount', '{count} planned', { count: site.planned })}</Typography>
                  <PerfBadge value={site.perf_label} />
                  <TechDot rating={site.tech_rating} />
                </Box>
              ))}
            </Box>
          </Collapse>
        </TableCell>
      </TableRow>
    </>
  )
}

function PerfBadge({ value }: { value: string | null }) {
  const { t } = useI18n()
  if (!value) {
    return (
      <Typography color="text.secondary" sx={{ fontSize: 13 }}>
        {t('reports.noData', 'No data')}
      </Typography>
    )
  }
  if (value === 'mixed') {
    return <Chip size="small" label={t('reports.mixed', 'Mixed')} />
  }
  const slice = PERF_SLICES.find((item) => item.label === value)
  return (
    <Box
      sx={{
        width: 28,
        height: 28,
        mx: 'auto',
        borderRadius: '50%',
        bgcolor: slice?.color ?? 'merkur.cyan',
        color: value === 'B' || value === 'C' ? '#022052' : '#fff',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 800,
        fontSize: 12,
      }}
    >
      {value}
    </Box>
  )
}

function TechCell({
  red,
  yellow,
  green,
  reports,
}: {
  red: number
  yellow: number
  green: number
  reports: number
}) {
  const { t } = useI18n()
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.75 }}>
      <TechDot rating="red" dim={red === 0} />
      <TechDot rating="yellow" dim={yellow === 0} />
      <TechDot rating="green" dim={green === 0} />
      <Typography color="text.secondary" sx={{ fontSize: 12 }}>
        {reports === 1 ? t('reports.oneReport', '1 report') : t('reports.manyReports', '{count} reports', { count: reports })}
      </Typography>
    </Box>
  )
}

function TechDot({ rating, dim = false }: { rating: 'red' | 'yellow' | 'green' | null; dim?: boolean }) {
  const color = rating === 'red' ? '#EB0000' : rating === 'yellow' ? '#FFCC00' : rating === 'green' ? '#A2C617' : 'grey.300'
  return (
    <Box
      sx={{
        width: 10,
        height: 10,
        borderRadius: '50%',
        bgcolor: color,
        opacity: dim || !rating ? 0.25 : 1,
        display: 'inline-block',
      }}
    />
  )
}

function formatDate(value: string | null, locale: string, empty: string): string {
  if (!value) {
    return empty
  }
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }
  return date.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
}
