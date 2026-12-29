import { useMemo } from 'react'
import type { ReactNode } from 'react'
import HistoryIcon from '@mui/icons-material/History'
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined'
import LockIcon from '@mui/icons-material/Lock'
import LockOpenIcon from '@mui/icons-material/LockOpen'
import SettingsIcon from '@mui/icons-material/Settings'
import Box from '@mui/material/Box'
import FormControl from '@mui/material/FormControl'
import InputLabel from '@mui/material/InputLabel'
import MenuItem from '@mui/material/MenuItem'
import Select from '@mui/material/Select'
import Typography from '@mui/material/Typography'
import { catalogTitle, translateCatalogHtml, useI18n } from '@/i18n'
import type { TableViewMode, TableViewSchema, TableViewState } from '@/tableView'
import { TableFilterCard } from './TableFilterCard'

export function TableSettingsPanel({
  schema,
  draft,
  showMore,
  viewMode,
  hasStoredDraft,
  canEdit,
  actions,
  onShowMoreChange,
  onDraftChange,
  onApply,
  onResetToDefault,
  onSelectDefaultView,
  onSelectDraftView,
  onSelectPreset,
}: {
  schema: TableViewSchema
  draft: TableViewState
  showMore: boolean
  viewMode: TableViewMode
  hasStoredDraft: boolean
  canEdit: boolean
  actions?: ReactNode
  onShowMoreChange: (open: boolean) => void
  onDraftChange: (patch: Partial<TableViewState>) => void
  onApply: () => void
  onResetToDefault: () => void
  onSelectDefaultView: () => void
  onSelectDraftView: () => void
  onSelectPreset?: (presetId: number) => void
}) {
  const { t, phrase } = useI18n()
  const title = catalogTitle(t, schema.table, schema.title)
  const infobox = useMemo(() => translateCatalogHtml(schema.infobox, phrase), [phrase, schema.infobox])
  const showDraftOption = hasStoredDraft || viewMode === 'draft'

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      {actions}
      <Box>
        <Typography
          component="h2"
          sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 800, fontSize: 16, mb: 1.25 }}
        >
          <SettingsIcon sx={{ color: 'info.main', fontSize: 20 }} />
          {t('common.settingsFor', '“{title}” Settings', { title })}
        </Typography>
        <FormControl size="small" fullWidth sx={{ mb: 1.5 }}>
          <InputLabel id={`${schema.table}-view-label`}>{t('common.view', 'View')}</InputLabel>
          <Select
            data-cy="table-view"
            labelId={`${schema.table}-view-label`}
            label={t('common.view', 'View')}
            value={viewMode}
            onChange={(event) => {
              const next = event.target.value as TableViewMode
              if (next === 'default') {
                onSelectDefaultView()
              } else if (next === 'draft') {
                onSelectDraftView()
              } else if (next.startsWith('preset-')) {
                onSelectPreset?.(Number(next.slice('preset-'.length)))
              }
            }}
            sx={{ bgcolor: 'rgba(0, 159, 227, 0.08)' }}
          >
            <MenuItem data-cy="table-view-default" value="default">
              {t('common.defaultView', 'Default ({name})', { name: schema.defaultViewName })}
            </MenuItem>
            {showDraftOption ? (
              <MenuItem data-cy="table-view-draft" value="draft">{t('common.draftView', 'Draft')}</MenuItem>
            ) : null}
            {schema.viewPresets.map((preset) => (
              <MenuItem key={preset.id} data-cy={`table-view-preset-${preset.id}`} value={`preset-${preset.id}`}>
                {preset.name}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <Typography sx={{ mb: 0.75, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
          {canEdit ? (
            <LockOpenIcon sx={{ fontSize: 18, color: 'success.main', mt: '2px' }} />
          ) : (
            <LockIcon sx={{ fontSize: 18, color: 'error.main', mt: '2px' }} />
          )}
          <span>
            {canEdit
              ? t('common.mayViewEdit', 'You may view and edit this table.')
              : t('common.mayViewOnly', 'You may view this table, but you cannot edit.')}
          </span>
        </Typography>
        {schema.hasHistory ? (
          <Typography sx={{ mb: 1.5, display: 'flex', alignItems: 'flex-start', gap: 1 }}>
            <HistoryIcon sx={{ fontSize: 18, color: 'success.main', mt: '2px' }} />
            <span>{t('common.preservesHistory', 'This table preserves edit history.')}</span>
          </Typography>
        ) : null}

        <TableFilterCard
          schema={schema}
          draft={draft}
          showMore={showMore}
          isDefaultDraft={viewMode === 'default'}
          onShowMoreChange={onShowMoreChange}
          onDraftChange={onDraftChange}
          onApply={onApply}
          onResetToDefault={onResetToDefault}
        />
      </Box>

      {schema.infobox.trim() ? (
        <Box>
          <Typography
            component="h2"
            sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 800, fontSize: 16, mb: 1.25 }}
          >
            <InfoOutlinedIcon sx={{ color: 'info.main', fontSize: 20 }} />
            {t('common.aboutTitle', 'About “{title}”', { title })}
          </Typography>
          <Box
            sx={{
              p: 2,
              borderRadius: 1,
              bgcolor: 'rgba(0, 159, 227, 0.1)',
              border: '1px solid',
              borderColor: 'rgba(0, 159, 227, 0.25)',
              '& a': { color: 'info.main', fontWeight: 800 },
            }}
            dangerouslySetInnerHTML={{ __html: infobox }}
          />
        </Box>
      ) : null}
    </Box>
  )
}
