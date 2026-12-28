import Box from '@mui/material/Box'
import Autocomplete from '@mui/material/Autocomplete'
import Checkbox from '@mui/material/Checkbox'
import Chip from '@mui/material/Chip'
import FormControlLabel from '@mui/material/FormControlLabel'
import IconButton from '@mui/material/IconButton'
import MenuItem from '@mui/material/MenuItem'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Switch from '@mui/material/Switch'
import Typography from '@mui/material/Typography'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'
import { AppButton, AppTextField } from '@/components/ui'
import { fieldLabel, useI18n } from '@/i18n'
import { emptyMatrix, getMatrixTemplate } from '@/api/matrixTemplate'
import type { RelationLookupOption } from '@/api'
import type { TableColumn } from '@/tableView'
import { asTagList, asText, isFilledBoolean, relationLabel } from '@/tableView'
import { MatrixFieldEditor } from './MatrixFieldEditor'

const STATUS_OPTIONS = [
  { value: '1', label: 'A+' },
  { value: '2', label: 'A' },
  { value: '3', label: 'B' },
  { value: '4', label: 'C' },
  { value: '5', label: 'D' },
  { value: '6', label: 'D-' },
] as const

const TRAFFIC_OPTIONS = [
  { value: 'red', color: 'error.main' },
  { value: 'yellow', color: 'warning.main' },
  { value: 'green', color: 'success.main' },
] as const

export function TableRecordField({
  table,
  column,
  row,
  value,
  lookups,
  canEdit,
  creating = false,
  onChange,
  onOpenRelated,
}: {
  table: string
  column: TableColumn
  row: Record<string, unknown>
  value: unknown
  lookups: RelationLookupOption[]
  canEdit: boolean
  creating?: boolean
  onChange: (key: string, value: unknown) => void
  onOpenRelated?: (table: string, id: number) => void
}) {
  const { t } = useI18n()
  const label = fieldLabel(t, column.key, column.label)
  const readOnly =
    !canEdit || column.disabled || (!creating && (column.primary || column.kind === 'id'))
  const relatedId = typeof value === 'number' ? value : Number(value)

  return (
    <Box
      data-cy={`table-field-${column.key}`}
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: 'minmax(140px, 28%) minmax(0, 1fr)' },
        gap: { xs: 0.5, md: 2 },
        alignItems: 'start',
        py: 1,
        borderBottom: '1px solid',
        borderColor: 'divider',
      }}
    >
      <Typography
        component="label"
        htmlFor={`field-${column.key}`}
        sx={{ fontWeight: 700, pt: { md: 1.1 }, color: column.link ? 'text.primary' : 'text.secondary' }}
      >
        {label}
        {creating && !column.nullable && !readOnly ? ' *' : ''}
      </Typography>
      <Box>
        {column.kind === 'boolean' ? (
          <FormControlLabel
            control={
              <Switch
                id={`field-${column.key}`}
                checked={isFilledBoolean(value)}
                disabled={readOnly}
                onChange={(event) => onChange(column.key, event.target.checked)}
              />
            }
            label={isFilledBoolean(value) ? t('common.yes', 'Yes') : t('common.no', 'No')}
          />
        ) : column.kind === 'relation' ? (
          <Box sx={{ display: 'flex', gap: 0.75, alignItems: 'stretch' }}>
            <AppTextField
              id={`field-${column.key}`}
              select
              size="small"
              value={Number.isFinite(relatedId) && relatedId > 0 ? String(relatedId) : ''}
              disabled={readOnly}
              onChange={(event) => onChange(column.key, event.target.value === '' ? null : Number(event.target.value))}
            >
              {column.nullable ? <MenuItem value="">—</MenuItem> : null}
              {relationOptions(lookups, value, row, column).map((option) => (
                <MenuItem key={option.id} value={String(option.id)}>
                  {option.label}
                </MenuItem>
              ))}
            </AppTextField>
            {column.openRelated && column.relatedTable && Number.isFinite(relatedId) && relatedId > 0 ? (
              <IconButton
                aria-label={`${t('common.view', 'View')} ${label}`}
                onClick={() => onOpenRelated?.(column.relatedTable as string, relatedId)}
                sx={{ border: '1px solid', borderColor: 'success.main', borderRadius: 1, color: 'success.main' }}
              >
                <OpenInNewIcon fontSize="small" />
              </IconButton>
            ) : null}
          </Box>
        ) : column.kind === 'enum' ? (
          <AppTextField
            id={`field-${column.key}`}
            select
            size="small"
            value={asText(value) ?? ''}
            disabled={readOnly}
            onChange={(event) => onChange(column.key, event.target.value || null)}
          >
            {column.nullable ? <MenuItem value="">—</MenuItem> : null}
            {column.enumOptions.map((option) => (
              <MenuItem key={option} value={option}>
                {option}
              </MenuItem>
            ))}
          </AppTextField>
        ) : column.kind === 'traffic_light' ? (
          <RadioGroup
            row
            value={asText(value) ?? ''}
            onChange={(_event, next) => onChange(column.key, next)}
            sx={{ gap: 0.5 }}
          >
            {TRAFFIC_OPTIONS.map((option) => (
              <FormControlLabel
                key={option.value}
                value={option.value}
                disabled={readOnly}
                control={<Radio size="small" />}
                label={
                  <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: option.color }} />
                }
              />
            ))}
          </RadioGroup>
        ) : column.kind === 'status_indicator' ? (
          <RadioGroup
            row
            value={asText(value) ?? ''}
            onChange={(_event, next) => onChange(column.key, next)}
          >
            {STATUS_OPTIONS.map((option) => (
              <FormControlLabel
                key={option.value}
                value={option.value}
                disabled={readOnly}
                control={<Radio size="small" />}
                label={option.label}
              />
            ))}
          </RadioGroup>
        ) : column.kind === 'color' ? (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box
              component="input"
              type="color"
              id={`field-${column.key}`}
              value={(asText(value)?.startsWith('#') ? asText(value) : '#000000') ?? '#000000'}
              disabled={readOnly}
              onChange={(event) => onChange(column.key, (event.target as HTMLInputElement).value)}
              sx={{ width: 40, height: 36, p: 0, border: '1px solid', borderColor: 'divider', bgcolor: 'transparent' }}
            />
            <Typography variant="body2">{asText(value) || '—'}</Typography>
          </Box>
        ) : column.kind === 'url' ? (
          <Box sx={{ display: 'flex', gap: 0.75 }}>
            <AppTextField
              id={`field-${column.key}`}
              size="small"
              value={asText(value) ?? ''}
              disabled={readOnly}
              placeholder={column.placeholder ?? undefined}
              slotProps={{ htmlInput: { maxLength: column.maxLength ?? undefined } }}
              onChange={(event) => onChange(column.key, event.target.value)}
            />
            {asText(value)?.trim() ? (
              <IconButton
                aria-label="Open URL"
                component="a"
                href={asText(value) ?? undefined}
                target="_blank"
                rel="noreferrer"
                sx={{ border: '1px solid', borderColor: 'success.main', borderRadius: 1, color: 'success.main' }}
              >
                <OpenInNewIcon fontSize="small" />
              </IconButton>
            ) : null}
          </Box>
        ) : column.kind === 'tags' ? (
          <Autocomplete
            multiple
            id={`field-${column.key}`}
            options={tagOptions(lookups, value)}
            value={selectedTagOptions(value, lookups)}
            disabled={readOnly}
            disableCloseOnSelect
            getOptionLabel={(option) => option.label}
            isOptionEqualToValue={(option, selected) => option.id === selected.id}
            onChange={(_event, selected) =>
              onChange(
                column.key,
                selected.map((option) => ({ id: option.id, name: option.label })),
              )
            }
            renderValue={(selected, getItemProps) =>
              selected.map((option, index) => {
                const { key, ...tagProps } = getItemProps({ index })
                return <Chip {...tagProps} key={key} size="small" label={option.label} sx={{ fontWeight: 700 }} />
              })
            }
            renderInput={(params) => (
              <AppTextField
                {...params}
                size="small"
                placeholder={column.placeholder ?? (selectedTagOptions(value, lookups).length ? undefined : 'Select tags…')}
              />
            )}
          />
        ) : column.kind === 'matrix' ? (
          value === null || value === undefined ? (
            readOnly ? (
              <Typography color="text.secondary">—</Typography>
            ) : (
              <AppButton
                type="button"
                size="small"
                variant="outlined"
                onClick={() => {
                  void getMatrixTemplate(table, column.key)
                    .then((template) => onChange(column.key, template))
                    .catch(() => onChange(column.key, emptyMatrix()))
                }}
              >
                Edit matrix
              </AppButton>
            )
          ) : (
            <MatrixFieldEditor
              table={table}
              columnKey={column.key}
              value={value}
              readOnly={readOnly}
              onChange={(next) => onChange(column.key, next)}
            />
          )
        ) : column.kind === 'date' ? (
          <AppTextField
            id={`field-${column.key}`}
            size="small"
            value={formatTextValue(value)}
            disabled={readOnly}
            placeholder={column.placeholder ?? 'YYYY-MM-DD'}
            onChange={(event) => onChange(column.key, event.target.value)}
          />
        ) : column.kind === 'number' ? (
          <AppTextField
            id={`field-${column.key}`}
            type="number"
            size="small"
            value={value === null || value === undefined || value === '' ? '' : String(value)}
            disabled={readOnly}
            placeholder={column.placeholder ?? undefined}
            slotProps={{ htmlInput: { step: 1 } }}
            onChange={(event) => {
              const next = event.target.value
              onChange(column.key, next === '' ? null : Number(next))
            }}
          />
        ) : (
          <AppTextField
            id={`field-${column.key}`}
            size="small"
            multiline={column.multiline || column.kind === 'json'}
            minRows={column.multiline || column.kind === 'json' ? 4 : undefined}
            value={formatTextValue(value)}
            disabled={readOnly}
            placeholder={column.placeholder ?? undefined}
            slotProps={{ htmlInput: { maxLength: column.maxLength ?? undefined } }}
            onChange={(event) => onChange(column.key, event.target.value)}
            sx={column.kind === 'json' ? { '& textarea': { fontFamily: 'monospace', fontSize: 13 } } : undefined}
          />
        )}
        {column.nullable && column.kind !== 'tags' && !readOnly ? (
          <FormControlLabel
            sx={{ mt: 0.25 }}
            control={
              <Checkbox
                size="small"
                checked={value === null || value === undefined || value === ''}
                onChange={(event) => onChange(column.key, event.target.checked ? null : value ?? '')}
              />
            }
            label={<Typography variant="caption">Empty</Typography>}
          />
        ) : null}
        {column.geoLink && formatTextValue(value).trim() ? (
          <Box
            component="a"
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(formatTextValue(value))}`}
            target="_blank"
            rel="noreferrer"
            sx={{ display: 'inline-block', mt: 0.5, color: 'info.main', fontWeight: 700, fontSize: 13 }}
          >
            Open in maps
          </Box>
        ) : null}
        {column.help ? (
          <Typography variant="caption" color="info.main" sx={{ display: 'block', mt: 0.5 }}>
            {column.help}
          </Typography>
        ) : null}
      </Box>
    </Box>
  )
}

function formatTextValue(value: unknown): string {
  if (value === null || value === undefined) {
    return ''
  }
  if (typeof value === 'object') {
    return JSON.stringify(value, null, 2)
  }
  return String(value)
}

function relationOptions(
  lookups: RelationLookupOption[],
  value: unknown,
  row: Record<string, unknown>,
  column: TableColumn,
): RelationLookupOption[] {
  if (lookups.length > 0) {
    return lookups
  }

  const id = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(id) || id <= 0) {
    return []
  }

  const related = column.relationKey ? row[column.relationKey] : null
  return [{ id, label: relationLabel(related) || `#${id}` }]
}

function selectedTagOptions(value: unknown, lookups: RelationLookupOption[]): RelationLookupOption[] {
  const byId = new Map(lookups.map((option) => [option.id, option]))
  return asTagList(value).map((tag) => byId.get(tag.id) ?? { id: tag.id, label: tag.name })
}

function tagOptions(lookups: RelationLookupOption[], value: unknown): RelationLookupOption[] {
  if (lookups.length === 0) {
    return selectedTagOptions(value, lookups)
  }

  const byId = new Map(lookups.map((option) => [option.id, option]))
  for (const selected of selectedTagOptions(value, lookups)) {
    if (!byId.has(selected.id)) {
      byId.set(selected.id, selected)
    }
  }

  return [...byId.values()]
}
