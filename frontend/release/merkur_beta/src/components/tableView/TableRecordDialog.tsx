import { useEffect, useMemo, useRef, useState } from 'react'
import ChatOutlinedIcon from '@mui/icons-material/ChatOutlined'
import CelebrationOutlinedIcon from '@mui/icons-material/CelebrationOutlined'
import CheckOutlinedIcon from '@mui/icons-material/CheckOutlined'
import ChevronRightOutlinedIcon from '@mui/icons-material/ChevronRightOutlined'
import CloseIcon from '@mui/icons-material/Close'
import ContentCopyOutlinedIcon from '@mui/icons-material/ContentCopyOutlined'
import DeleteOutlinedIcon from '@mui/icons-material/DeleteOutlined'
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined'
import HubOutlinedIcon from '@mui/icons-material/HubOutlined'
import { catalogItem, catalogTitle, useI18n } from '@/i18n'
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined'
import KeyboardDoubleArrowDownIcon from '@mui/icons-material/KeyboardDoubleArrowDown'
import TrendingUpOutlinedIcon from '@mui/icons-material/TrendingUpOutlined'
import Alert from '@mui/material/Alert'
import Badge from '@mui/material/Badge'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import Collapse from '@mui/material/Collapse'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogContentText from '@mui/material/DialogContentText'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Tab from '@mui/material/Tab'
import Tabs from '@mui/material/Tabs'
import Typography from '@mui/material/Typography'
import {
  createTableRow,
  deleteTableRow,
  precheckDeleteTableRow,
  getCommunityPosts,
  getTableLookups,
  getTableRow,
  getTableRowHistory,
  updateTableRow,
} from '@/api'
import type { DeleteReference, RelationLookupOption, TableHistoryRevision, TableRow } from '@/api'
import { useAuth } from '@/auth'
import { AppButton } from '@/components/ui'
import { iconForTable } from '@/components/tables/tableIcons'
import { APP_PATHS, marketReportPath, releaseInformationSheetPath, useAppPath } from '@/routing'
import { relationLabel } from '@/tableView'
import type { TableViewSchema } from '@/tableView'
import { TableRecordAssets } from './TableRecordAssets'
import { TableRecordCommunity } from './TableRecordCommunity'
import { FormColumnList } from './FormColumnList'
import { SectionMetadataEditor } from './SectionMetadataEditor'
import { TableRecordHistory } from './TableRecordHistory'
import {
  clearCreateFormDraft,
  readCreateFormDraft,
  writeCreateFormDraft,
} from './createFormStorage'
import {
  apiErrorMessage,
  createPayload,
  emptyDraft,
  splitColumns,
  toDraft,
} from './tableRecordDraft'

export function TableRecordDialog({
  open,
  table,
  schema,
  recordId,
  creating = false,
  initialValues,
  startOnCommunity = false,
  onClose,
  onSaved,
  onCreated,
  onDeleted,
  onOpenRelated,
}: {
  open: boolean
  table: string
  schema: TableViewSchema
  recordId: number | null
  creating?: boolean
  initialValues?: Record<string, unknown>
  onClose: () => void
  onSaved: () => void
  onCreated?: (id: number) => void
  onDeleted?: () => void
  onOpenRelated?: (table: string, id: number) => void
  startOnCommunity?: boolean
}) {
  const { t } = useI18n()
  const [record, setRecord] = useState<TableRow | null>(null)
  const [draft, setDraft] = useState<Record<string, unknown>>({})
  const [lookups, setLookups] = useState<Record<string, RelationLookupOption[]>>({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteRefs, setDeleteRefs] = useState<DeleteReference[]>([])
  const [duplicateMode, setDuplicateMode] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showMore, setShowMore] = useState(false)
  const [tab, setTab] = useState<'item' | 'history' | 'assets'>('item')
  const [history, setHistory] = useState<TableHistoryRevision[] | null>(null)
  const [historyError, setHistoryError] = useState<string | null>(null)
  const [communityOpen, setCommunityOpen] = useState(false)
  const [communityCount, setCommunityCount] = useState(0)
  const [createDraftRestored, setCreateDraftRestored] = useState(false)
  /** Blocks persist until the create form has loaded (avoids wiping drafts with `{}`). */
  const [createHydrated, setCreateHydrated] = useState(false)
  const { user } = useAuth()
  const { navigate } = useAppPath()
  const decolorize = Boolean(user?.decolorize_avatars)
  const HeadingIcon = iconForTable(schema.icon)
  const creatingBlank = creating && recordId === null
  const isNew = creatingBlank || duplicateMode
  const visibleColumns = useMemo(() => {
    if (!isNew || !schema.incrementing) {
      return schema.columns.filter((column) => !column.hiddenMutable)
    }

    return schema.columns.filter((column) => column.kind !== 'id' && column.key !== 'ID' && !column.hiddenMutable)
  }, [isNew, schema.columns, schema.incrementing])
  const { primary, extra } = useMemo(
    () => splitColumns(visibleColumns, schema.collapseItem, schema.primaryColumnCount),
    [visibleColumns, schema.collapseItem, schema.primaryColumnCount],
  )
  const initialRef = useRef(initialValues)
  initialRef.current = initialValues
  const draftRef = useRef(draft)
  draftRef.current = draft
  const persistTableRef = useRef(table)
  persistTableRef.current = table
  const preset = JSON.stringify(initialValues ?? null)

  useEffect(() => {
    if (!open || (!creatingBlank && recordId === null)) {
      setCreateHydrated(false)
      return
    }

    let cancelled = false
    setLoading(true)
    setCreateHydrated(false)
    setError(null)
    setShowMore(creatingBlank)
    setTab('item')
    setDuplicateMode(false)
    setConfirmDelete(false)
    setCommunityOpen(startOnCommunity)
    setCommunityCount(0)
    setHistory(null)
    setHistoryError(null)
    setCreateDraftRestored(false)

    const requests: Promise<unknown>[] = []
    if (!creatingBlank && recordId !== null) {
      requests.push(getTableRow(table, recordId))
    }
    if (schema.canEdit) {
      requests.push(getTableLookups(table))
    }

    void Promise.all(requests)
      .then((results) => {
        if (cancelled) {
          return
        }

        if (creatingBlank) {
          const base = { ...emptyDraft(schema.columns, table), ...(initialRef.current ?? {}) }
          // Only restore a per-table create draft when opening a plain New form (no presets).
          const stored =
            initialRef.current == null || Object.keys(initialRef.current).length === 0
              ? readCreateFormDraft(table, schema)
              : null
          setRecord({ ID: 0 })
          if (stored) {
            setDraft({ ...base, ...stored })
            setCreateDraftRestored(true)
          } else {
            setDraft(base)
          }
          setLookups((results[0] as Record<string, RelationLookupOption[]>) ?? {})
          setCreateHydrated(true)
          return
        }

        const nextRecord = results[0] as TableRow
        setRecord(nextRecord)
        setDraft(toDraft(schema.columns, nextRecord))
        if (schema.canEdit) {
          setLookups((results[1] as Record<string, RelationLookupOption[]>) ?? {})
        }
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(
            apiErrorMessage(caught, creatingBlank ? 'Lookups could not be loaded.' : 'This record could not be loaded.'),
          )
          setRecord(null)
          setCreateHydrated(false)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
        }
      })

    if (!creatingBlank && recordId !== null) {
      void getTableRowHistory(table, recordId)
        .then((revisions) => {
          if (!cancelled) {
            setHistory(revisions)
          }
        })
        .catch((caught) => {
          if (!cancelled) {
            setHistory([])
            setHistoryError(apiErrorMessage(caught, 'Edit history could not be loaded.'))
          }
        })
    }

    return () => {
      cancelled = true
    }
  }, [creating, creatingBlank, open, preset, recordId, schema.canEdit, schema.columns, startOnCommunity, table])

  // Persist create-form draft while typing — only for this table, and only after hydrate.
  useEffect(() => {
    if (!open || !creatingBlank || duplicateMode || !createHydrated || loading) {
      return
    }
    writeCreateFormDraft(table, schema, draft, { allowClear: true })
  }, [createHydrated, creatingBlank, draft, duplicateMode, loading, open, schema, table])

  function handleClose() {
    if (open && creatingBlank && !duplicateMode && createHydrated) {
      writeCreateFormDraft(persistTableRef.current, schema, draftRef.current, { allowClear: true })
    }
    setCreateHydrated(false)
    onClose()
  }

  function handleDiscardCreateDraft() {
    clearCreateFormDraft(persistTableRef.current)
    setDraft({ ...emptyDraft(schema.columns, table), ...(initialRef.current ?? {}) })
    setCreateDraftRestored(false)
    setError(null)
  }

  useEffect(() => {
    if (!open || creating || recordId === null) {
      return
    }

    let cancelled = false
    void getCommunityPosts({ view: 'item', table, item_ID: recordId, per_page: 1 })
      .then((result) => {
        if (!cancelled) {
          setCommunityCount(result.meta.total)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setCommunityCount(0)
        }
      })

    return () => {
      cancelled = true
    }
  }, [creating, open, recordId, table])

  async function handleSave() {
    if (!schema.canEdit || (!isNew && recordId === null)) {
      return
    }

    setSaving(true)
    setError(null)
    try {
      if (isNew) {
        const saved = await createTableRow(table, createPayload(draft))
        if (creatingBlank) {
          clearCreateFormDraft(table)
          setCreateDraftRestored(false)
        }
        setDuplicateMode(false)
        onSaved()
        onCreated?.(saved.ID)
        return
      }

      const saved = await updateTableRow(table, recordId as number, draft)
      setRecord(saved)
      setDraft(toDraft(schema.columns, saved))
      onSaved()
      try {
        setHistory(await getTableRowHistory(table, recordId as number))
        setHistoryError(null)
      } catch (historyCaught) {
        setHistoryError(apiErrorMessage(historyCaught, 'Edit history could not be loaded.'))
      }
    } catch (caught) {
      setError(apiErrorMessage(caught, isNew ? 'This record could not be created.' : 'This record could not be saved.'))
    } finally {
      setSaving(false)
    }
  }

  function handleDuplicate() {
    if (!schema.canEdit || isNew) {
      return
    }

    setDuplicateMode(true)
    setConfirmDelete(false)
    setTab('item')
    setError(null)
    setDraft((current) => {
      const next = { ...current }
      if (schema.incrementing) {
        next.ID = null
      }
      return next
    })
  }

  async function handleDelete() {
    if (!schema.canDelete || recordId === null || isNew) {
      return
    }

    setDeleting(true)
    setError(null)
    try {
      await deleteTableRow(table, recordId)
      setConfirmDelete(false)
      onSaved()
      onDeleted?.()
      onClose()
    } catch (caught) {
      setConfirmDelete(false)
      setError(apiErrorMessage(caught, 'This record could not be deleted.'))
    } finally {
      setDeleting(false)
    }
  }

  function handleBacklink() {
    if (schema.hasBacklink === 'panorama') {
      navigate(APP_PATHS.products)
      return
    }
    if (schema.hasBacklink === 'market') {
      const fromJurisdiction = table === 'jurisdictions' ? Number(recordId ?? draft.ID) : null
      const jurisdictionId = fromJurisdiction || Number(draft.jurisdiction_ID ?? record?.jurisdiction_ID)
      navigate(
        Number.isInteger(jurisdictionId) && jurisdictionId > 0
          ? marketReportPath(jurisdictionId)
          : APP_PATHS.peopleMarkets,
      )
    }
  }

  const editorName = record && !isNew ? relationLabel(record.editor) : null
  const savedAt = record && !isNew ? formatSavedAt(record.mod_date) : null
  const itemLabel = catalogItem(t, schema.table, schema.itemName || catalogTitle(t, schema.table, schema.title))
  const heading = isNew
    ? t('common.newItem', 'New {name}', { name: itemLabel })
    : t('common.recordTitle', '{name} #{id}', { name: itemLabel, id: recordId ?? '…' })

  return (
    <>
    <Dialog
      open={open}
      onClose={handleClose}
      data-cy="table-record-dialog"
      fullWidth
      maxWidth={tab === 'assets' && !isNew ? 'lg' : 'md'}
      scroll="paper"
      aria-labelledby="table-record-title"
    >
      <DialogTitle
        id="table-record-title"
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1,
          fontWeight: 800,
          py: 1.25,
          pl: 2,
          pr: 1,
        }}
      >
        <HeadingIcon sx={{ color: schema.color, fontSize: 22, flexShrink: 0 }} />
        <Box component="span" sx={{ flex: 1, minWidth: 0, lineHeight: 1.2 }}>
          {heading}
        </Box>
        <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0, ml: 1 }}>
          {!isNew && recordId !== null ? (
            <IconButton
              aria-label="Community"
              onClick={() => setCommunityOpen(true)}
              size="small"
              sx={{ width: 40, height: 40 }}
            >
              <Badge
                badgeContent={communityCount}
                color="error"
                invisible={communityCount < 1}
                max={99}
                overlap="circular"
                sx={{
                  '& .MuiBadge-badge': {
                    fontSize: 10,
                    fontWeight: 800,
                    minWidth: 16,
                    height: 16,
                    px: 0.4,
                    top: 2,
                    right: 2,
                  },
                }}
              >
                <ChatOutlinedIcon sx={{ color: 'merkur.pink', fontSize: 22 }} />
              </Badge>
            </IconButton>
          ) : null}
          <IconButton data-cy="table-record-close" aria-label="Close" onClick={handleClose} size="small" sx={{ width: 40, height: 40 }}>
            <CloseIcon sx={{ fontSize: 22 }} />
          </IconButton>
        </Box>
      </DialogTitle>
      {!isNew ? (
        <Tabs
          value={tab}
          onChange={(_event, value: 'item' | 'history' | 'assets') => setTab(value)}
          sx={{ px: 2, minHeight: 48, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          <Tab
            data-cy="table-record-tab-item"
            value="item"
            icon={<HeadingIcon sx={{ fontSize: 18 }} />}
            iconPosition="start"
            label={itemLabel || t('common.item', 'Item')}
            sx={{ minHeight: 48, fontWeight: 800 }}
          />
          <Tab
            data-cy="table-record-tab-assets"
            value="assets"
            icon={<HubOutlinedIcon sx={{ fontSize: 18 }} />}
            iconPosition="start"
            label={t('common.assets', 'Assets')}
            sx={{ minHeight: 48, fontWeight: 800 }}
          />
          <Tab
            data-cy="table-record-tab-history"
            value="history"
            icon={<HistoryOutlinedIcon sx={{ fontSize: 18 }} />}
            iconPosition="start"
            label={t('common.history', 'History')}
            sx={{ minHeight: 48, fontWeight: 800 }}
          />
        </Tabs>
      ) : null}
      <DialogContent dividers={!isNew ? false : true} sx={{ bgcolor: 'grey.50', p: tab === 'item' ? 3 : 0 }}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress size={32} />
          </Box>
        ) : error && !record ? (
          <Alert severity="error">{error}</Alert>
        ) : record && tab === 'assets' && recordId !== null ? (
          <TableRecordAssets table={table} recordId={recordId} decolorize={decolorize} />
        ) : record && tab === 'history' ? (
          historyError ? (
            <Alert severity="error" sx={{ m: 2 }}>
              {historyError}
            </Alert>
          ) : history === null ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
              <CircularProgress size={32} />
            </Box>
          ) : (
            <TableRecordHistory revisions={history} decolorize={decolorize} />
          )
        ) : record ? (
          <Box>
            <Typography sx={{ textAlign: 'center', mb: 2, color: 'text.secondary' }}>
              {isNew ? (
                t('common.fillFields', 'Fill in the fields and save to add this record.')
              ) : (
                <>
                  {editorName ? <Box component="strong">{editorName}</Box> : t('home.unknown', 'Unknown')}
                  {' · '}
                  {t('common.lastSaved', 'Last saved')}{' '}
                  <Box component="strong">{savedAt ?? '—'}</Box>
                </>
              )}
            </Typography>
            {error ? (
              <Alert severity="error" sx={{ mb: 2 }}>
                {error}
              </Alert>
            ) : null}
            {creatingBlank && createDraftRestored ? (
              <Alert
                severity="info"
                sx={{ mb: 2 }}
                action={
                  <AppButton size="small" variant="text" color="inherit" onClick={handleDiscardCreateDraft}>
                    {t('common.discardDraft', 'Discard draft')}
                  </AppButton>
                }
              >
                {t(
                  'common.createDraftRestored',
                  'Unsaved draft restored for this table. Continue editing or discard it to start blank.',
                )}
              </Alert>
            ) : null}
            <FormColumnList
              table={table}
              schema={schema}
              columns={primary}
              row={record ?? {}}
              draft={draft}
              lookups={lookups}
              creating={isNew}
              onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))}
              onOpenRelated={onOpenRelated}
            />
            {schema.hasSectionMetadata ? (
              <SectionMetadataEditor
                value={draft.metadata}
                readOnly={!schema.canEdit}
                onChange={(next) => setDraft((current) => ({ ...current, metadata: next }))}
              />
            ) : null}
            {extra.length > 0 ? (
              <>
                <Collapse in={showMore}>
                  <FormColumnList
                    table={table}
                    schema={schema}
                    columns={extra}
                    row={record ?? {}}
                    draft={draft}
                    lookups={lookups}
                    creating={isNew}
                    onChange={(key, value) => setDraft((current) => ({ ...current, [key]: value }))}
                    onOpenRelated={onOpenRelated}
                  />
                </Collapse>
                <AppButton
                  type="button"
                  size="small"
                  variant="outlined"
                  color="inherit"
                  fullWidth
                  startIcon={<KeyboardDoubleArrowDownIcon />}
                  onClick={() => setShowMore((current) => !current)}
                  sx={{ mt: 1.5 }}
                >
                  {showMore ? t('common.lessAttributes', 'Less Attributes') : t('common.moreAttributes', 'More Attributes')}
                </AppButton>
              </>
            ) : null}
          </Box>
        ) : null}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: 'wrap' }}>
        {schema.hasBacklink === 'panorama' && !isNew ? (
          <AppButton
            type="button"
            size="medium"
            onClick={handleBacklink}
            startIcon={<Inventory2OutlinedIcon />}
            endIcon={<ChevronRightOutlinedIcon />}
            sx={{
              borderRadius: 999,
              bgcolor: 'merkur.pink',
              color: 'common.white',
              px: 2,
              boxShadow: '0 8px 18px rgba(232, 49, 129, 0.28)',
              '&:hover': { bgcolor: 'merkur.darkPink', transform: 'translateY(-1px)' },
            }}
          >
            Show in Products
          </AppButton>
        ) : null}
        {schema.hasBacklink === 'market' && !isNew ? (
          <AppButton
            type="button"
            size="medium"
            onClick={handleBacklink}
            startIcon={<TrendingUpOutlinedIcon />}
            endIcon={<ChevronRightOutlinedIcon />}
            sx={{
              borderRadius: 999,
              background: 'linear-gradient(135deg, #009FE3 0%, #022052 100%)',
              color: 'common.white',
              px: 2,
              boxShadow: '0 10px 22px rgba(0, 159, 227, 0.32)',
              '&:hover': {
                background: 'linear-gradient(135deg, #33B2E9 0%, #03306f 100%)',
                transform: 'translateY(-1px)',
              },
            }}
          >
            Show Market Report
          </AppButton>
        ) : null}
        {schema.editExtras === 'releases_sheet' && !isNew && recordId !== null ? (
          <AppButton
            type="button"
            size="medium"
            variant="outlined"
            color="inherit"
            onClick={() => {
              onClose()
              navigate(releaseInformationSheetPath(recordId))
            }}
            startIcon={<CelebrationOutlinedIcon />}
            endIcon={<ChevronRightOutlinedIcon />}
          >
            Release Information Sheet
          </AppButton>
        ) : null}
        <Box sx={{ flex: 1 }} />
        <AppButton type="button" size="medium" variant="outlined" color="inherit" data-cy="table-record-close-action" onClick={handleClose}>
          Close
        </AppButton>
        {schema.canDelete && !isNew && recordId !== null ? (
          <AppButton
            type="button"
            size="medium"
            color="error"
            onClick={() => {
              setConfirmDelete(true)
              setDeleteRefs([])
              if (recordId !== null) {
                void precheckDeleteTableRow(table, recordId).then(setDeleteRefs).catch(() => setDeleteRefs([]))
              }
            }}
            disabled={saving || loading || deleting}
            startIcon={<DeleteOutlinedIcon />}
            data-cy="table-record-delete"
          >
            Delete
          </AppButton>
        ) : null}
        {schema.canEdit && !isNew ? (
          <AppButton
            type="button"
            size="medium"
            variant="contained"
            color="secondary"
            onClick={handleDuplicate}
            disabled={saving || loading}
            startIcon={<ContentCopyOutlinedIcon />}
            data-cy="table-record-duplicate"
          >
            {t('common.duplicate', 'Duplicate')}
          </AppButton>
        ) : null}
        {duplicateMode ? (
          <Typography sx={{ color: 'success.main', fontWeight: 700, alignSelf: 'center' }}>
            {t('common.duplicated', '{name} has been duplicated.', { name: itemLabel })}
          </Typography>
        ) : null}
        {schema.canEdit ? (
          <AppButton
            type="button"
            size="medium"
            onClick={() => void handleSave()}
            disabled={saving || loading || (!isNew && recordId === null)}
            startIcon={<CheckOutlinedIcon />}
            data-cy="table-record-save"
          >
            {saving ? (isNew ? t('common.creating', 'Creating…') : t('common.saving', 'Saving…')) : isNew ? t('common.create', 'Create') : t('common.save', 'Save')}
          </AppButton>
        ) : null}
      </DialogActions>
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)} aria-labelledby="delete-record-title" data-cy="table-delete-dialog">
        <DialogTitle id="delete-record-title">{t('common.deleteAsk', 'Delete this {name}?', { name: itemLabel })}</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This removes the {itemLabel.toLowerCase()} from the table. Files in Asset Hub stay on disk until they are
            deleted there. Other records that still point here will block deletion.
          </DialogContentText>
          {deleteRefs.length > 0 ? (
            <Box sx={{ mt: 1.5 }}>
              {deleteRefs.map((ref) => (
                <Typography key={`${ref.table}-${ref.id}-${ref.column}`} sx={{ fontSize: 13 }}>
                  {ref.item_name || ref.table} #{ref.id} {ref.label} ({ref.column})
                </Typography>
              ))}
            </Box>
          ) : null}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <AppButton type="button" size="medium" variant="outlined" color="inherit" data-cy="table-delete-cancel" onClick={() => setConfirmDelete(false)}>
            {t('common.cancel', 'Cancel')}
          </AppButton>
          <AppButton type="button" size="medium" color="error" data-cy="table-delete-confirm" onClick={() => void handleDelete()} disabled={deleting || deleteRefs.length > 0}>
            {deleting ? t('common.deleting', 'Deleting…') : t('common.delete', 'Delete')}
          </AppButton>
        </DialogActions>
      </Dialog>
    </Dialog>
    {!isNew && recordId !== null ? (
      <TableRecordCommunity
        open={communityOpen}
        table={table}
        recordId={recordId}
        itemLabel={itemLabel}
        decolorize={decolorize}
        onClose={() => setCommunityOpen(false)}
        onCountChange={setCommunityCount}
      />
    ) : null}
    </>
  )
}

function formatSavedAt(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim() === '') {
    return null
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return value
  }

  return date.toLocaleString()
}
