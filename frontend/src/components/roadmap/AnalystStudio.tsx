import { useMemo, useRef, useState } from 'react'
import BoltOutlinedIcon from '@mui/icons-material/BoltOutlined'
import Accordion from '@mui/material/Accordion'
import AccordionDetails from '@mui/material/AccordionDetails'
import AccordionSummary from '@mui/material/AccordionSummary'
import Box from '@mui/material/Box'
import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import Dialog from '@mui/material/Dialog'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import type { RoadmapGame } from '@/api'
import { AppButton } from '@/components/ui'
import { useI18n } from '@/i18n'

type Perspective = 'pry-design-target-mkt' | 'studio' | 'studio-segment'
type ChartType = 'default' | 'bar' | 'column' | 'pie' | 'donut'

type Slice = { label: string; count: number; color: string }

const DEFAULT_COLORS = ['#009FE3', '#022052', '#E83181', '#A2C617', '#F07E26', '#EB0000', '#FFCC00', '#566A8C']

function slicesFromGames(games: RoadmapGame[], perspective: Perspective, emptyLabel: string): Slice[] {
  const buckets = new Map<string, Slice>()
  games.forEach((game) => {
    const studio = game.studio || emptyLabel
    const market = game.target_market?.name || game.target_market?.iso3166 || emptyLabel
    const segment = game.segment || emptyLabel
    const label =
      perspective === 'studio'
        ? studio
        : perspective === 'studio-segment'
          ? `${studio} × ${segment}`
          : market
    const color =
      perspective === 'pry-design-target-mkt'
        ? game.target_market?.color || DEFAULT_COLORS[buckets.size % DEFAULT_COLORS.length]
        : DEFAULT_COLORS[buckets.size % DEFAULT_COLORS.length]
    const current = buckets.get(label) ?? { label, count: 0, color }
    current.count += 1
    buckets.set(label, current)
  })
  return [...buckets.values()].sort((a, b) => b.count - a.count)
}

const clickableSx = {
  cursor: 'pointer',
  border: 0,
  p: 0,
  bgcolor: 'transparent',
  font: 'inherit',
  color: 'inherit',
  textAlign: 'inherit' as const,
} as const

const chosenOutlineSx = { outline: '2px solid', outlineColor: 'merkur.pink', outlineOffset: 1 } as const

function isChosen(label: string, search: string): boolean {
  const chosen = search.trim().toLowerCase()
  return chosen !== '' && label.trim().toLowerCase() === chosen
}

type SliceHandlers = {
  search: string
  emptyLabel: string
  onSelect: (label: string) => void
}

export function AnalystStudio({
  games,
  search = '',
  onFilterChange,
}: {
  games: RoadmapGame[]
  /** Current games roadmap search value; the matching category is highlighted. */
  search?: string
  /** Called with a category label (studio / target market) to filter the games roadmap; empty string clears. */
  onFilterChange?: (label: string) => void
}) {
  const { t } = useI18n()
  const [perspective, setPerspective] = useState<Perspective>('pry-design-target-mkt')
  const [chartType, setChartType] = useState<ChartType>('default')
  const [percent, setPercent] = useState(false)
  const [heading, setHeading] = useState(true)
  const [legend, setLegend] = useState(true)
  const [dataLabels, setDataLabels] = useState(true)
  const [nameLabels, setNameLabels] = useState(true)
  const [thirdsGrid, setThirdsGrid] = useState(true)
  const [axisTitles, setAxisTitles] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const chartRef = useRef<HTMLDivElement | null>(null)
  const emptyLabel = t('roadmap.emptyNull', '∅ (NULL)')
  const slices = useMemo(() => slicesFromGames(games, perspective, emptyLabel), [games, perspective, emptyLabel])
  const total = slices.reduce((sum, slice) => sum + slice.count, 0)
  const resolvedType: Exclude<ChartType, 'default'> =
    chartType === 'default' ? (perspective === 'pry-design-target-mkt' ? 'column' : 'bar') : chartType
  const handlers: SliceHandlers | null = onFilterChange
    ? {
        search,
        emptyLabel,
        onSelect: (label) => {
          if (label === emptyLabel) {
            return
          }
          onFilterChange(isChosen(label, search) ? '' : label)
        },
      }
    : null
  const title =
    perspective === 'studio'
      ? t('roadmap.studio', 'Studio')
      : perspective === 'studio-segment'
        ? 'Studio × Segment'
        : t('roadmap.targetMarketTitle', 'Primary Design Target Market')

  function saveSvg() {
    const svg = chartRef.current?.querySelector('svg')
    const markup = svg
      ? svg.outerHTML
      : `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="${Math.max(80, slices.length * 28)}">${slices
          .map((slice, index) => {
            const value = percent && total ? Math.round((slice.count / total) * 100) : slice.count
            return `<text x="8" y="${24 + index * 28}" font-size="14">${slice.label}: ${value}${percent ? '%' : ''}</text>`
          })
          .join('')}</svg>`
    const blob = new Blob([markup], { type: 'image/svg+xml' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'analyst-studio.svg'
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Accordion sx={{ mb: 2, background: 'linear-gradient(90deg, rgba(232,49,129,0.08), rgba(0,159,227,0.08))' }}>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1 }}>
          <BoltOutlinedIcon sx={{ color: 'merkur.pink' }} />
          {t('roadmap.analyst', 'Analyst Studio')}
        </Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 2fr' }, gap: 2 }}>
          <Box>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t('roadmap.perspective', '1 Perspective')}</Typography>
            <RadioGroup value={perspective} onChange={(event) => setPerspective(event.target.value as Perspective)}>
              <FormControlLabel value="pry-design-target-mkt" control={<Radio size="small" />} label={t('roadmap.targetMarket', 'Pry Design Target Mkt')} />
              <FormControlLabel value="studio" control={<Radio size="small" />} label={t('roadmap.studio', 'Studio')} />
              <FormControlLabel value="studio-segment" control={<Radio size="small" />} label="Studio × Segment" />
            </RadioGroup>
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t('roadmap.parameters', '2 Parameters')}</Typography>
            <RadioGroup value={chartType} onChange={(event) => setChartType(event.target.value as ChartType)}>
              <FormControlLabel value="default" control={<Radio size="small" />} label="Default for Perspective" />
              <FormControlLabel value="bar" control={<Radio size="small" />} label={t('roadmap.bar', 'Bar')} />
              <FormControlLabel value="column" control={<Radio size="small" />} label={t('roadmap.column', 'Column')} />
              <FormControlLabel value="pie" control={<Radio size="small" />} label={t('roadmap.pie', 'Pie')} />
              <FormControlLabel value="donut" control={<Radio size="small" />} label={t('roadmap.donut', 'Donut')} />
            </RadioGroup>
            <FormControlLabel control={<Switch size="small" checked={dataLabels} onChange={(event) => setDataLabels(event.target.checked)} />} label="Data Labels" />
            {resolvedType === 'bar' || resolvedType === 'column' ? (
              <FormControlLabel control={<Switch size="small" checked={nameLabels} onChange={(event) => setNameLabels(event.target.checked)} />} label="Name Labels" />
            ) : null}
            <FormControlLabel control={<Switch size="small" checked={percent} onChange={(event) => setPercent(event.target.checked)} />} label={t('roadmap.percent', 'Calculate percentage')} />
            <FormControlLabel control={<Switch size="small" checked={thirdsGrid} onChange={(event) => setThirdsGrid(event.target.checked)} />} label="Thirds Grid" />
            {resolvedType === 'bar' || resolvedType === 'column' ? (
              <FormControlLabel control={<Switch size="small" checked={axisTitles} onChange={(event) => setAxisTitles(event.target.checked)} />} label="Axis Titles" />
            ) : null}
            <FormControlLabel control={<Switch size="small" checked={heading} onChange={(event) => setHeading(event.target.checked)} />} label={t('roadmap.heading', 'Heading')} />
            <FormControlLabel control={<Switch size="small" checked={legend} onChange={(event) => setLegend(event.target.checked)} />} label={t('roadmap.legend', 'Legend')} />
          </Box>
          <Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
              <Typography sx={{ fontWeight: 800 }}>{t('roadmap.output', '3 Output')}</Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <AppButton size="small" variant="outlined" onClick={() => setExpanded(true)}>Expand</AppButton>
                <AppButton size="small" variant="outlined" onClick={saveSvg}>Save as SVG</AppButton>
              </Box>
            </Box>
            {heading ? (
              <Typography sx={{ fontWeight: 800, mb: 1.5 }}>{title}</Typography>
            ) : null}
            {axisTitles && (resolvedType === 'bar' || resolvedType === 'column') ? (
              <Typography sx={{ color: 'text.secondary', fontSize: 12, mb: 1 }}>{title} · {percent ? 'Percent' : 'Games'}</Typography>
            ) : null}
            <Box ref={chartRef} sx={thirdsGrid ? { backgroundImage: 'linear-gradient(to right, rgba(0,0,0,0.06) 1px, transparent 1px)', backgroundSize: '33.33% 100%' } : undefined}>
            {slices.length === 0 ? (
              <Typography color="text.secondary">{t('roadmap.noGamesPeriod', 'No games in the current period.')}</Typography>
            ) : resolvedType === 'bar' || resolvedType === 'column' ? (
              <BarChart slices={slices} total={total} percent={percent} columns={resolvedType === 'column'} handlers={handlers} dataLabels={dataLabels} nameLabels={nameLabels} />
            ) : (
              <PieChart slices={slices} total={total} percent={percent} donut={resolvedType === 'donut'} handlers={handlers} />
            )}
            </Box>
            {legend ? (
              <Box sx={{ mt: 1.5, display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {slices.map((slice) => {
                  const interactive = Boolean(handlers) && slice.label !== emptyLabel
                  const chosen = isChosen(slice.label, search)
                  return (
                    <Typography
                      key={slice.label}
                      component={interactive ? 'button' : 'p'}
                      type={interactive ? 'button' : undefined}
                      onClick={interactive ? () => handlers?.onSelect(slice.label) : undefined}
                      aria-pressed={interactive ? chosen : undefined}
                      sx={{
                        fontSize: 13,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                        m: 0,
                        px: 0.5,
                        borderRadius: 1,
                        fontWeight: chosen ? 800 : 400,
                        ...(interactive ? { ...clickableSx, '&:hover': { textDecoration: 'underline' } } : {}),
                        ...(chosen ? chosenOutlineSx : {}),
                      }}
                    >
                      <Box component="span" sx={{ width: 10, height: 10, bgcolor: slice.color, display: 'inline-block', borderRadius: 0.5 }} />
                      {slice.label} ({percent && total ? `${Math.round((slice.count / total) * 100)}%` : slice.count})
                    </Typography>
                  )
                })}
              </Box>
            ) : null}
          </Box>
        </Box>
        <Dialog open={expanded} onClose={() => setExpanded(false)} fullScreen>
          <DialogTitle>{title}</DialogTitle>
          <DialogContent>
            {resolvedType === 'bar' || resolvedType === 'column' ? (
              <BarChart slices={slices} total={total} percent={percent} columns={resolvedType === 'column'} handlers={handlers} dataLabels={dataLabels} nameLabels={nameLabels} />
            ) : (
              <PieChart slices={slices} total={total} percent={percent} donut={resolvedType === 'donut'} handlers={handlers} />
            )}
            <AppButton sx={{ mt: 2 }} onClick={() => setExpanded(false)}>Close</AppButton>
          </DialogContent>
        </Dialog>
      </AccordionDetails>
    </Accordion>
  )
}

function BarChart({
  slices,
  total,
  percent,
  columns,
  handlers,
  dataLabels = true,
  nameLabels = true,
}: {
  slices: Slice[]
  total: number
  percent: boolean
  columns: boolean
  handlers: SliceHandlers | null
  dataLabels?: boolean
  nameLabels?: boolean
}) {
  const max = Math.max(...slices.map((slice) => slice.count), 1)
  if (columns) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'flex-end', gap: 1, height: 180 }}>
        {slices.map((slice) => {
          const value = percent && total ? Math.round((slice.count / total) * 100) : slice.count
          const interactive = Boolean(handlers) && slice.label !== handlers?.emptyLabel
          const chosen = isChosen(slice.label, handlers?.search ?? '')
          return (
            <Box
              key={slice.label}
              {...sliceInteraction(slice.label, interactive, handlers)}
              sx={{ flex: 1, textAlign: 'center', borderRadius: 1, ...(interactive ? { cursor: 'pointer' } : {}), ...(chosen ? chosenOutlineSx : {}) }}
            >
              {dataLabels ? <Typography sx={{ fontSize: 12, fontWeight: chosen ? 800 : 700 }}>{value}{percent ? '%' : ''}</Typography> : null}
              <Box sx={{ height: `${Math.max(8, (slice.count / max) * 140)}px`, bgcolor: slice.color, borderRadius: 1 }} />
              {nameLabels ? <Typography sx={{ fontSize: 11, fontWeight: chosen ? 800 : 500, mt: 0.25, wordBreak: 'break-word' }}>{slice.label}</Typography> : null}
            </Box>
          )
        })}
      </Box>
    )
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      {slices.map((slice) => {
        const value = percent && total ? Math.round((slice.count / total) * 100) : slice.count
        const interactive = Boolean(handlers) && slice.label !== handlers?.emptyLabel
        const chosen = isChosen(slice.label, handlers?.search ?? '')
        return (
          <Box
            key={slice.label}
            {...sliceInteraction(slice.label, interactive, handlers)}
            sx={{
              display: 'grid',
              gridTemplateColumns: 'minmax(80px, 140px) 1fr auto',
              alignItems: 'center',
              gap: 1,
              borderRadius: 1,
              ...(interactive ? { cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } } : {}),
              ...(chosen ? chosenOutlineSx : {}),
            }}
          >
            {nameLabels ? <Typography sx={{ fontSize: 13, fontWeight: chosen ? 800 : 700 }}>{slice.label}</Typography> : <Box />}
            <Box sx={{ height: 18, bgcolor: 'grey.200', borderRadius: 1, overflow: 'hidden' }}>
              <Box sx={{ width: `${(slice.count / max) * 100}%`, height: '100%', bgcolor: slice.color }} />
            </Box>
            {dataLabels ? <Typography sx={{ fontSize: 13, fontWeight: 800 }}>{value}{percent ? '%' : ''}</Typography> : <Box />}
          </Box>
        )
      })}
    </Box>
  )
}

function PieChart({
  slices,
  total,
  percent,
  donut,
  handlers,
}: {
  slices: Slice[]
  total: number
  percent: boolean
  donut: boolean
  handlers: SliceHandlers | null
}) {
  let offset = 0
  const segments = slices.map((slice) => {
    const sweep = total ? (slice.count / total) * 360 : 0
    const start = offset
    offset += sweep
    return { ...slice, start, sweep }
  })

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center' }}>
      <svg viewBox="0 0 120 120" width="180" height="180">
        {segments.map((segment) => {
          const interactive = Boolean(handlers) && segment.label !== handlers?.emptyLabel
          const chosen = isChosen(segment.label, handlers?.search ?? '')
          return (
            <path
              key={segment.label}
              {...sliceInteraction(segment.label, interactive, handlers)}
              d={arcPath(60, 60, donut ? 28 : 0, chosen ? 56 : 52, segment.start, segment.sweep)}
              fill={segment.color}
              stroke={chosen ? '#E83181' : 'none'}
              strokeWidth={chosen ? 2 : 0}
              style={interactive ? { cursor: 'pointer' } : undefined}
            >
              <title>
                {segment.label}: {percent && total ? `${Math.round((segment.count / total) * 100)}%` : segment.count}
              </title>
            </path>
          )
        })}
      </svg>
    </Box>
  )
}

function sliceInteraction(label: string, interactive: boolean, handlers: SliceHandlers | null) {
  if (!interactive || !handlers) {
    return {}
  }
  return {
    role: 'button' as const,
    tabIndex: 0,
    onClick: () => handlers.onSelect(label),
    onKeyDown: (event: { key: string; preventDefault: () => void }) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        handlers.onSelect(label)
      }
    },
  }
}

function arcPath(cx: number, cy: number, inner: number, outer: number, start: number, sweep: number): string {
  if (sweep <= 0) {
    return ''
  }
  const startAngle = ((start - 90) * Math.PI) / 180
  const endAngle = ((start + sweep - 90) * Math.PI) / 180
  const large = sweep > 180 ? 1 : 0
  const x1 = cx + outer * Math.cos(startAngle)
  const y1 = cy + outer * Math.sin(startAngle)
  const x2 = cx + outer * Math.cos(endAngle)
  const y2 = cy + outer * Math.sin(endAngle)
  if (inner <= 0) {
    return `M ${cx} ${cy} L ${x1} ${y1} A ${outer} ${outer} 0 ${large} 1 ${x2} ${y2} Z`
  }
  const ix1 = cx + inner * Math.cos(endAngle)
  const iy1 = cy + inner * Math.sin(endAngle)
  const ix2 = cx + inner * Math.cos(startAngle)
  const iy2 = cy + inner * Math.sin(startAngle)
  return `M ${x1} ${y1} A ${outer} ${outer} 0 ${large} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${inner} ${inner} 0 ${large} 0 ${ix2} ${iy2} Z`
}
