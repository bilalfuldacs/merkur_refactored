import { useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import EditOutlinedIcon from '@mui/icons-material/EditOutlined'
import ExpandLessIcon from '@mui/icons-material/ExpandLess'
import ExpandMoreIcon from '@mui/icons-material/ExpandMore'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import Box from '@mui/material/Box'
import Collapse from '@mui/material/Collapse'
import FormControl from '@mui/material/FormControl'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Table from '@mui/material/Table'
import TableBody from '@mui/material/TableBody'
import TableCell from '@mui/material/TableCell'
import TableHead from '@mui/material/TableHead'
import TableRow from '@mui/material/TableRow'
import Typography from '@mui/material/Typography'
import type { MarketReportMatrix, MarketReportMatrixCell, MarketReportProperty } from '@/api'
import { UserAvatar } from '@/components/user'
import { AppButton } from '@/components/ui'
import { renderLiteMarkdown } from './liteMarkdown'
import { tableBrowsePath } from '@/config/tablePages'
import { useI18n } from '@/i18n'
import { useAppPath } from '@/routing'
import { useReportSnippet } from './ReportSnippetContext'
import { TopicEditDialog } from './TopicEditDialog'

export function emptyLabel(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return '—'
  }
  return String(value)
}

export function MatrixTable({ matrix }: { matrix: MarketReportMatrix | null | undefined }) {
  if (!matrix) {
    return (
      <Typography color="text.secondary" sx={{ py: 1 }}>
        —
      </Typography>
    )
  }

  return (
    <Box sx={{ overflowX: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'common.white', mb: 2 }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell sx={headSx} />
            {matrix.col_headers.map((header, index) => (
              <TableCell key={`h-${index}`} sx={headSx}>
                {header}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {matrix.row_headers.map((header, rowIndex) => (
            <TableRow key={`r-${rowIndex}`}>
              <TableCell sx={{ fontWeight: 700, bgcolor: 'grey.50', whiteSpace: 'pre-line' }}>{header}</TableCell>
              {(matrix.data[rowIndex] ?? []).map((cell, cellIndex) => (
                <TableCell key={`c-${rowIndex}-${cellIndex}`} sx={{ whiteSpace: 'pre-line' }}>
                  <MatrixCell cell={cell} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  )
}

function MatrixCell({ cell }: { cell: MarketReportMatrixCell }) {
  if (cell && typeof cell === 'object' && 'color' in cell) {
    return <Box sx={{ width: 14, height: 14, bgcolor: cell.color, borderRadius: 0.3, mx: 'auto' }} />
  }
  return <>{emptyLabel(cell)}</>
}

export function PropertyTable({
  rows,
  execOnly = false,
}: {
  rows: MarketReportProperty[]
  execOnly?: boolean
}) {
  const visible = execOnly ? rows.filter((row) => row.in_exec_summary) : rows
  return (
    <Box sx={{ overflowX: 'auto', border: '1px solid', borderColor: 'divider', borderRadius: 1, bgcolor: 'common.white', mb: 2 }}>
      <Table size="small">
        <TableBody>
          {visible.map((row) => (
            <TableRow key={row.key} sx={execOnly || row.in_exec_summary ? undefined : execHiddenSx}>
              <TableCell sx={{ width: '25%', fontWeight: 700, bgcolor: 'grey.50' }}>{row.label}</TableCell>
              <TableCell
                sx={{ whiteSpace: 'pre-wrap' }}
                dangerouslySetInnerHTML={{ __html: row.value ? renderLiteMarkdown(row.value) : emptyLabel(row.value) }}
              />
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  )
}

export function ReportSection({
  id,
  icon,
  title,
  cadence,
  exec = true,
  editableRows,
  notesKey,
  notesValue,
  meta,
  children,
}: {
  id: string
  icon: ReactNode
  title: string
  cadence: string
  exec?: boolean
  /** Property rows that can be edited in a focused topic dialog. */
  editableRows?: MarketReportProperty[]
  notesKey?: string
  notesValue?: string | null
  meta?: { source: string | null; reliability: string | null; period: string | null; comment: string | null } | null
  children: ReactNode
}) {
  const { t } = useI18n()
  const { navigate } = useAppPath()
  const snippet = useReportSnippet()
  const [editing, setEditing] = useState(false)
  const expanded = snippet ? snippet.expandedId === id : true
  const ownerId = snippet?.owners[id] ?? null
  const owner = useMemo(
    () => snippet?.stakeholders.find((person) => person.ID === ownerId) ?? null,
    [ownerId, snippet?.stakeholders],
  )
  const canTopicEdit = Boolean(
    snippet?.canEdit && snippet.marketTable && snippet.marketId && (editableRows?.length || notesKey),
  )

  function toggle() {
    if (!snippet) {
      return
    }
    snippet.setExpandedId(expanded ? null : id)
  }

  function handleEdit() {
    if (!snippet) {
      return
    }
    snippet.openSnippet(id)
    if (canTopicEdit) {
      setEditing(true)
      return
    }
    if (snippet.canEdit && snippet.marketTable && snippet.marketId) {
      navigate(`${tableBrowsePath(snippet.marketTable)}?id=${snippet.marketId}`)
    }
  }

  return (
    <Box id={id} sx={{ mb: 2, ...(!exec ? execHiddenSx : null) }}>
      <Box
        sx={{
          border: '1px solid',
          borderColor: expanded ? 'secondary.main' : 'divider',
          borderRadius: 2,
          bgcolor: 'common.white',
          boxShadow: expanded ? 2 : 0,
          overflow: 'hidden',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            gap: 1,
            px: { xs: 1.5, md: 2 },
            py: 1.25,
            bgcolor: expanded ? 'rgba(0, 159, 227, 0.06)' : 'grey.50',
            borderBottom: expanded ? '1px solid' : 0,
            borderColor: 'divider',
          }}
        >
          <Box
            component="button"
            type="button"
            onClick={toggle}
            aria-expanded={expanded}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1,
              flex: 1,
              minWidth: 200,
              border: 0,
              p: 0,
              bgcolor: 'transparent',
              cursor: 'pointer',
              textAlign: 'left',
              font: 'inherit',
              color: 'inherit',
            }}
          >
            {expanded ? <ExpandLessIcon color="action" /> : <ExpandMoreIcon color="action" />}
            <Typography
              component="h2"
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                fontWeight: 800,
                fontSize: { xs: 16, md: 18 },
                counterIncrement: 'report',
                m: 0,
                '&::before': { content: 'counter(report, upper-roman) ". "', fontSize: '0.88em' },
              }}
            >
              {icon}
              {title}
            </Typography>
          </Box>

          <Box
            component="span"
            sx={{
              px: 1,
              py: 0.25,
              borderRadius: 1,
              bgcolor: 'info.main',
              color: 'common.white',
              fontSize: 11,
              fontWeight: 800,
              flexShrink: 0,
            }}
          >
            {cadence}
          </Box>
          {meta?.period || meta?.reliability || meta?.source ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, fontSize: 12, color: 'text.secondary' }}>
              {meta.reliability ? (
                <Box
                  sx={{
                    width: 10,
                    height: 10,
                    borderRadius: '50%',
                    bgcolor: meta.reliability === 'green' ? 'success.main' : meta.reliability === 'yellow' ? 'warning.main' : 'error.main',
                  }}
                />
              ) : null}
              {meta.period ? <Box component="span">{meta.period}</Box> : null}
              {meta.source ? <Box component="span">{meta.source}</Box> : null}
            </Box>
          ) : null}

          {snippet ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
              {owner ? <UserAvatar user={owner} size="sm" decolorize={snippet.decolorize} /> : <PersonOutlineOutlinedIcon sx={{ color: 'text.secondary', fontSize: 20 }} />}
              <FormControl size="small" sx={{ minWidth: 140 }}>
                <Select
                  displayEmpty
                  value={ownerId ?? ''}
                  onChange={(event) => {
                    const value = String(event.target.value)
                    snippet.setOwner(id, value === '' ? null : Number(value))
                  }}
                  renderValue={(selected) => {
                    if (String(selected ?? '') === '') {
                      return t('market.owner', 'Owner')
                    }
                    const person = snippet.stakeholders.find((entry) => entry.ID === Number(selected))
                    return person
                      ? [person.firstname, person.lastname].filter(Boolean).join(' ') || person.initials || t('market.owner', 'Owner')
                      : t('market.owner', 'Owner')
                  }}
                  sx={{ bgcolor: 'common.white', fontSize: 13, height: 36 }}
                >
                  <MenuItem value="">
                    <em>{t('market.unassigned', 'Unassigned')}</em>
                  </MenuItem>
                  {snippet.stakeholders.map((person) => (
                    <MenuItem key={person.ID} value={person.ID}>
                      {[person.firstname, person.lastname].filter(Boolean).join(' ') || person.initials || `#${person.ID}`}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Box>
          ) : null}

          {snippet?.canEdit ? (
            <AppButton size="small" variant="outlined" color="secondary" startIcon={<EditOutlinedIcon />} onClick={handleEdit}>
              {t('common.edit', 'Edit')}
            </AppButton>
          ) : (
            <IconButton size="small" onClick={toggle} aria-label={expanded ? t('common.collapse', 'Collapse') : t('common.expand', 'Expand')}>
              {expanded ? <ExpandLessIcon /> : <ExpandMoreIcon />}
            </IconButton>
          )}
        </Box>

        <Collapse in={expanded} timeout="auto" unmountOnExit={false}>
          <Box sx={{ p: { xs: 1.5, md: 2.5 } }}>{children}</Box>
        </Collapse>
      </Box>

      {canTopicEdit && snippet?.marketTable && snippet.marketId ? (
        <TopicEditDialog
          open={editing}
          title={title}
          table={snippet.marketTable}
          recordId={snippet.marketId}
          rows={editableRows}
          notesKey={notesKey}
          notesValue={notesValue}
          onClose={() => setEditing(false)}
          onSaved={snippet.onTopicSaved}
        />
      ) : null}
    </Box>
  )
}

export const execHiddenSx = {
  '.exec-summary &': { display: 'none' },
} as const

const headSx = {
  fontWeight: 800,
  bgcolor: 'grey.50',
  whiteSpace: 'pre-line',
} as const
