import { useEffect, useMemo, useRef, useState } from 'react'
import type { MutableRefObject } from 'react'
import KeyboardDoubleArrowDownIcon from '@mui/icons-material/KeyboardDoubleArrowDown'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import Collapse from '@mui/material/Collapse'
import Typography from '@mui/material/Typography'
import { createTableRow, getTableLookups } from '@/api'
import type { RelationLookupOption, TableRow } from '@/api'
import { AppButton } from '@/components/ui'
import { useI18n } from '@/i18n'
import type { TableViewSchema } from '@/tableView'
import { FormColumnList } from './FormColumnList'
import { SectionMetadataEditor } from './SectionMetadataEditor'
import {
  apiErrorMessage,
  createPayload,
  emptyDraft,
  splitColumns,
  visibleCreateColumns,
} from './tableRecordDraft'

export type TableRecordCreateFormHandle = {
  save: () => Promise<TableRow | null>
  draft: Record<string, unknown>
}

export function TableRecordCreateForm({
  table,
  schema,
  initialValues,
  active = true,
  onOpenRelated,
  formRef,
  onBusyChange,
}: {
  table: string
  schema: TableViewSchema
  initialValues?: Record<string, unknown>
  /** When false, skip loading (inactive wizard step). */
  active?: boolean
  onOpenRelated?: (table: string, id: number) => void
  formRef?: MutableRefObject<TableRecordCreateFormHandle | null>
  onBusyChange?: (busy: boolean) => void
}) {
  const { t } = useI18n()
  const [draft, setDraft] = useState<Record<string, unknown>>({})
  const [lookups, setLookups] = useState<Record<string, RelationLookupOption[]>>({})
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [showMore, setShowMore] = useState(true)
  const [ready, setReady] = useState(false)
  const initialRef = useRef(initialValues)
  initialRef.current = initialValues
  const draftRef = useRef(draft)
  draftRef.current = draft
  const preset = JSON.stringify(initialValues ?? null)

  const columns = useMemo(() => visibleCreateColumns(schema), [schema])
  const { primary, extra } = useMemo(
    () => splitColumns(columns, schema.collapseItem, schema.primaryColumnCount),
    [columns, schema.collapseItem, schema.primaryColumnCount],
  )

  useEffect(() => {
    if (!active) {
      return
    }

    let cancelled = false
    setLoading(true)
    setError(null)
    setReady(false)
    setShowMore(true)
    onBusyChange?.(true)

    void getTableLookups(table)
      .then((result) => {
        if (cancelled) {
          return
        }
        setLookups(result)
        setDraft({ ...emptyDraft(schema.columns, table), ...(initialRef.current ?? {}) })
        setReady(true)
      })
      .catch((caught) => {
        if (!cancelled) {
          setError(apiErrorMessage(caught, t('common.lookupsFailed', 'Lookups could not be loaded.')))
          setReady(false)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false)
          onBusyChange?.(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [active, onBusyChange, preset, schema.columns, t, table])

  useEffect(() => {
    if (!formRef) {
      return
    }

    formRef.current = {
      get draft() {
        return draftRef.current
      },
      async save() {
        if (!schema.canEdit || !ready) {
          return null
        }
        setSaving(true)
        setError(null)
        onBusyChange?.(true)
        try {
          const saved = await createTableRow(table, createPayload(draftRef.current))
          return saved
        } catch (caught) {
          setError(apiErrorMessage(caught, t('common.createFailed', 'This record could not be created.')))
          return null
        } finally {
          setSaving(false)
          onBusyChange?.(false)
        }
      },
    }

    return () => {
      formRef.current = null
    }
  }, [formRef, onBusyChange, ready, schema.canEdit, t, table])

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
        <CircularProgress size={32} />
      </Box>
    )
  }

  if (error && !ready) {
    return <Alert severity="error">{error}</Alert>
  }

  return (
    <Box>
      <Typography sx={{ textAlign: 'center', mb: 2, color: 'text.secondary' }}>
        {t('common.fillFields', 'Fill in the fields and save to add this record.')}
      </Typography>
      {error ? (
        <Alert severity="error" sx={{ mb: 2 }}>
          {error}
        </Alert>
      ) : null}
      <FormColumnList
        table={table}
        schema={schema}
        columns={primary}
        row={{ ID: 0 }}
        draft={draft}
        lookups={lookups}
        creating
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
              row={{ ID: 0 }}
              draft={draft}
              lookups={lookups}
              creating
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
            disabled={saving}
          >
            {showMore ? t('common.lessAttributes', 'Less Attributes') : t('common.moreAttributes', 'More Attributes')}
          </AppButton>
        </>
      ) : null}
    </Box>
  )
}
