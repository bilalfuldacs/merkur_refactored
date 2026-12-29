import { useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import { updateTableRow } from '@/api'
import type { MarketReportProperty } from '@/api'
import { AppButton, AppTextField } from '@/components/ui'
import { useI18n } from '@/i18n'

export function TopicEditDialog({
  open,
  title,
  table,
  recordId,
  rows,
  notesKey,
  notesValue,
  onClose,
  onSaved,
}: {
  open: boolean
  title: string
  table: string
  recordId: number
  rows?: MarketReportProperty[]
  notesKey?: string
  notesValue?: string | null
  onClose: () => void
  onSaved: () => void
}) {
  const { t } = useI18n()
  const [values, setValues] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) {
      return
    }
    const next: Record<string, string> = {}
    for (const row of rows ?? []) {
      next[row.key] = row.value ?? ''
    }
    if (notesKey) {
      next[notesKey] = notesValue ?? ''
    }
    setValues(next)
    setError(null)
  }, [notesKey, notesValue, open, rows])

  async function handleSave() {
    setSaving(true)
    setError(null)
    try {
      const payload: Record<string, unknown> = {}
      for (const [key, value] of Object.entries(values)) {
        payload[key] = value.trim() === '' ? null : value
      }
      await updateTableRow(table, recordId, payload)
      onSaved()
      onClose()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : t('common.saveFailed', 'Could not save this topic.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm" scroll="paper">
      <DialogTitle sx={{ fontWeight: 800 }}>{t('market.editTopic', 'Edit · {title}', { title })}</DialogTitle>
      <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
        {error ? <Alert severity="error">{error}</Alert> : null}
        {(rows ?? []).map((row) => (
          <AppTextField
            key={row.key}
            label={row.label}
            value={values[row.key] ?? ''}
            onChange={(event) => setValues((current) => ({ ...current, [row.key]: event.target.value }))}
            multiline
            minRows={row.value && row.value.length > 80 ? 3 : 1}
          />
        ))}
        {notesKey ? (
          <AppTextField
            label={t('common.notes', 'Notes')}
            value={values[notesKey] ?? ''}
            onChange={(event) => setValues((current) => ({ ...current, [notesKey]: event.target.value }))}
            multiline
            minRows={5}
          />
        ) : null}
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 2 }}>
        <AppButton variant="text" onClick={onClose} disabled={saving}>
          {t('common.cancel', 'Cancel')}
        </AppButton>
        <AppButton onClick={() => void handleSave()} loading={saving}>
          {t('common.save', 'Save')}
        </AppButton>
      </DialogActions>
    </Dialog>
  )
}
