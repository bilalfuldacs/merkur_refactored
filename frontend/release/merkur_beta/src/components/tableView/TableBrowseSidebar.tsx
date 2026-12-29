import { useState } from 'react'
import type { MouseEvent } from 'react'
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import AddIcon from '@mui/icons-material/Add'
import BoltIcon from '@mui/icons-material/Bolt'
import GridOnOutlinedIcon from '@mui/icons-material/GridOnOutlined'
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import PictureAsPdfOutlinedIcon from '@mui/icons-material/PictureAsPdfOutlined'
import PrintOutlinedIcon from '@mui/icons-material/PrintOutlined'
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined'
import Box from '@mui/material/Box'
import Menu from '@mui/material/Menu'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import type { TableExportFormat } from '@/api'
import { TableSettingsPanel } from '@/components/tableView/TableSettingsPanel'
import { AppButton } from '@/components/ui'
import { catalogItem, useI18n } from '@/i18n'
import type { TableViewMode, TableViewSchema, TableViewState } from '@/tableView'

export function TableBrowseSidebar({
  schema,
  draft,
  viewMode,
  hasStoredDraft,
  exporting = false,
  onDraftChange,
  onApply,
  onResetToDefault,
  onSelectDefaultView,
  onSelectDraftView,
  onSelectPreset,
  onNew,
  onLinkedCreate,
  onExport,
}: {
  schema: TableViewSchema
  draft: TableViewState
  viewMode: TableViewMode
  hasStoredDraft: boolean
  exporting?: boolean
  onDraftChange: (patch: Partial<TableViewState>) => void
  onApply: () => void
  onResetToDefault: () => void
  onSelectDefaultView: () => void
  onSelectDraftView: () => void
  onSelectPreset?: (presetId: number) => void
  onNew?: () => void
  onLinkedCreate?: () => void
  onExport?: (format: TableExportFormat, preview?: Window | null, all?: boolean) => void
}) {
  const [showMore, setShowMore] = useState(false)
  const { t } = useI18n()
  const itemName = catalogItem(t, schema.table, schema.itemName)

  return (
    <TableSettingsPanel
      schema={schema}
      draft={draft}
      showMore={showMore}
      viewMode={viewMode}
      hasStoredDraft={hasStoredDraft}
      canEdit={schema.canEdit}
      onShowMoreChange={setShowMore}
      onDraftChange={onDraftChange}
      onApply={onApply}
      onResetToDefault={onResetToDefault}
      onSelectDefaultView={onSelectDefaultView}
      onSelectDraftView={onSelectDraftView}
      onSelectPreset={onSelectPreset}
      actions={
        <TableActions
          canEdit={schema.canEdit}
          itemName={itemName}
          exporting={exporting}
          onNew={onNew}
          onLinkedCreate={onLinkedCreate}
          onExport={onExport}
        />
      }
    />
  )
}

function TableActions({
  canEdit,
  itemName,
  exporting,
  onNew,
  onLinkedCreate,
  onExport,
}: {
  canEdit: boolean
  itemName: string
  exporting: boolean
  onNew?: () => void
  onLinkedCreate?: () => void
  onExport?: (format: TableExportFormat, preview?: Window | null, all?: boolean) => void
}) {
  const { t } = useI18n()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)

  function openMenu(event: MouseEvent<HTMLButtonElement>) {
    setAnchor(event.currentTarget)
  }

  function choose(format: TableExportFormat, all = false) {
    let preview: Window | null = null
    if (format === 'print') {
      preview = window.open('about:blank', '_blank')
      if (preview) {
        preview.document.write('<p style="font-family:sans-serif;padding:24px;color:#022052">Preparing PDF…</p>')
        preview.document.close()
      }
    }
    setAnchor(null)
    onExport?.(format, preview, all)
  }

  return (
    <Box>
      <Typography
        component="h2"
        sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 800, fontSize: 16, mb: 1.25 }}
      >
        <BoltIcon sx={{ color: 'info.main', fontSize: 20 }} />
        {t('common.actions', 'Actions')}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <AppButton
          size="medium"
          color="info"
          startIcon={<AddIcon />}
          disabled={!canEdit}
          onClick={onNew}
          data-cy="table-new"
        >
          {t('common.newItem', 'New {name}', { name: itemName })}
        </AppButton>
        {onLinkedCreate ? (
          <AppButton
            size="medium"
            variant="outlined"
            color="info"
            startIcon={<AccountTreeOutlinedIcon />}
            disabled={!canEdit}
            onClick={onLinkedCreate}
            data-cy="table-linked-create"
          >
            {t('linkedCreate.action', 'Create linked…')}
          </AppButton>
        ) : null}
        <AppButton
          size="medium"
          variant="outlined"
          color="inherit"
          endIcon={<KeyboardArrowDownIcon />}
          disabled={exporting || !onExport}
          onClick={openMenu}
          data-cy="table-print"
        >
          <PrintOutlinedIcon sx={{ mr: 0.75, fontSize: 18 }} />
          {exporting ? t('common.exporting', 'Exporting…') : t('common.print', 'Print')}
        </AppButton>
        <Menu
          anchorEl={anchor}
          open={Boolean(anchor)}
          onClose={() => setAnchor(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        >
          <MenuItem data-cy="table-export-print" onClick={() => choose('print')}>
            <PrintOutlinedIcon sx={{ mr: 1.25, fontSize: 18 }} />
            {t('common.print', 'Print')}
          </MenuItem>
          <MenuItem data-cy="table-export-print-all" onClick={() => choose('print', true)}>
            <PrintOutlinedIcon sx={{ mr: 1.25, fontSize: 18 }} />
            Print all, default sorting
          </MenuItem>
          <MenuItem data-cy="table-export-pdf" onClick={() => choose('pdf')}>
            <PictureAsPdfOutlinedIcon sx={{ mr: 1.25, fontSize: 18 }} />
            {t('common.downloadPdf', 'Download PDF')}
          </MenuItem>
          <MenuItem data-cy="table-export-csv" onClick={() => choose('csv')}>
            <TableChartOutlinedIcon sx={{ mr: 1.25, fontSize: 18 }} />
            {t('common.downloadCsv', 'Download CSV')}
          </MenuItem>
          <MenuItem data-cy="table-export-csv-all" onClick={() => choose('csv', true)}>
            <TableChartOutlinedIcon sx={{ mr: 1.25, fontSize: 18 }} />
            Save all as CSV, default sorting
          </MenuItem>
          <MenuItem data-cy="table-export-xlsx" onClick={() => choose('xlsx')}>
            <GridOnOutlinedIcon sx={{ mr: 1.25, fontSize: 18 }} />
            {t('common.downloadExcel', 'Download Excel')}
          </MenuItem>
        </Menu>
      </Box>
    </Box>
  )
}
