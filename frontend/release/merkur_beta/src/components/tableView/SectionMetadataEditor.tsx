import Box from '@mui/material/Box'
import FormControlLabel from '@mui/material/FormControlLabel'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Typography from '@mui/material/Typography'
import { AppTextField } from '@/components/ui'

type MetaRow = {
  id: string
  source: string
  reliability: string
  period: string
  comment: string
}

const DEFAULT_IDS = ['BMI', 'TCMS', 'SWOT', 'TGPI', 'AGT', 'GMM', 'TCP', 'CM', 'KPM', 'PS', 'KLI', 'RL', 'SR', 'N']

function parseMeta(value: unknown): MetaRow[] {
  const decoded = typeof value === 'string' ? safeJson(value) : value
  if (!decoded || typeof decoded !== 'object') {
    return DEFAULT_IDS.map((id) => ({ id, source: '', reliability: '', period: '', comment: '' }))
  }
  const record = decoded as { row_headers?: unknown; data?: unknown }
  const headers = Array.isArray(record.row_headers) ? record.row_headers : DEFAULT_IDS
  const rows = Array.isArray(record.data) ? record.data : []
  return headers.map((header, index) => {
    const row = Array.isArray(rows[index]) ? rows[index] : []
    return {
      id: String(header ?? ''),
      source: String(row[0] ?? ''),
      reliability: String(row[1] ?? ''),
      period: String(row[2] ?? ''),
      comment: String(row[3] ?? ''),
    }
  }).filter((row) => row.id !== '')
}

function safeJson(value: string): unknown {
  try {
    return JSON.parse(value)
  } catch {
    return null
  }
}

function writeMeta(rows: MetaRow[]): string {
  return JSON.stringify({
    row_headers: rows.map((row) => row.id),
    col_headers: ['Source(s)', 'Reliability', 'Reporting Period', 'Comment'],
    data: rows.map((row) => [row.source, row.reliability, row.period, row.comment]),
  })
}

export function SectionMetadataEditor({
  value,
  readOnly,
  onChange,
}: {
  value: unknown
  readOnly: boolean
  onChange: (next: string) => void
}) {
  const rows = parseMeta(value)

  function patch(index: number, patchRow: Partial<MetaRow>) {
    const next = rows.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patchRow } : row))
    onChange(writeMeta(next))
  }

  return (
    <Box sx={{ mt: 2, p: 1.5, border: '1px solid', borderColor: 'divider', borderRadius: 1 }}>
      <Typography sx={{ fontWeight: 800, mb: 1 }}>Section metadata</Typography>
      {rows.map((row, index) => (
        <Box key={row.id} sx={{ mb: 1.5, pb: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontWeight: 700, mb: 0.75 }}>{row.id}</Typography>
          <AppTextField
            size="small"
            label="Source(s)"
            value={row.source}
            disabled={readOnly}
            onChange={(event) => patch(index, { source: event.target.value })}
            sx={{ mb: 1 }}
          />
          <RadioGroup
            row
            value={row.reliability}
            onChange={(event) => patch(index, { reliability: event.target.value })}
          >
            {['red', 'yellow', 'green'].map((color) => (
              <FormControlLabel
                key={color}
                value={color}
                disabled={readOnly}
                control={<Radio size="small" />}
                label={color}
              />
            ))}
          </RadioGroup>
          <AppTextField
            size="small"
            label="Reporting Period"
            placeholder="YYYY-MM"
            value={row.period}
            disabled={readOnly}
            onChange={(event) => patch(index, { period: event.target.value })}
            sx={{ mb: 1 }}
          />
          <AppTextField
            size="small"
            label="Comment"
            value={row.comment}
            disabled={readOnly}
            onChange={(event) => patch(index, { comment: event.target.value })}
          />
        </Box>
      ))}
    </Box>
  )
}
