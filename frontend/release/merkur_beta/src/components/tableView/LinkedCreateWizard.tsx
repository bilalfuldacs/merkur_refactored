import { useEffect, useMemo, useRef, useState } from 'react'
import AccountTreeOutlinedIcon from '@mui/icons-material/AccountTreeOutlined'
import CheckOutlinedIcon from '@mui/icons-material/CheckOutlined'
import CloseIcon from '@mui/icons-material/Close'
import NavigateNextOutlinedIcon from '@mui/icons-material/NavigateNextOutlined'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import CircularProgress from '@mui/material/CircularProgress'
import Dialog from '@mui/material/Dialog'
import DialogActions from '@mui/material/DialogActions'
import DialogContent from '@mui/material/DialogContent'
import DialogTitle from '@mui/material/DialogTitle'
import IconButton from '@mui/material/IconButton'
import Step from '@mui/material/Step'
import StepLabel from '@mui/material/StepLabel'
import Stepper from '@mui/material/Stepper'
import Typography from '@mui/material/Typography'
import { getTableView } from '@/api'
import type { TableRow } from '@/api'
import { AppButton } from '@/components/ui'
import type { LinkedCreateChain, LinkedCreateStep } from '@/config/linkedCreateChains'
import { marketTableForSegment } from '@/config/linkedCreateChains'
import { catalogItem, catalogTitle, useI18n } from '@/i18n'
import type { TableViewSchema } from '@/tableView'
import { TableRecordCreateForm } from './TableRecordCreateForm'
import type { TableRecordCreateFormHandle } from './TableRecordCreateForm'

type SavedStep = {
  table: string
  id: number
  row: TableRow
}

function resolveStepTable(
  step: LinkedCreateStep,
  saved: Record<string, SavedStep>,
): string | null {
  if (step.kind === 'fixed') {
    return step.table
  }

  const parent = saved[step.fromStepKey]
  if (!parent) {
    return null
  }
  return marketTableForSegment(parent.row.segment)
}

function presetsForStep(
  step: LinkedCreateStep,
  saved: Record<string, SavedStep>,
): Record<string, unknown> {
  if (!step.foreignKey || !step.fromStepKey) {
    return {}
  }
  const parent = saved[step.fromStepKey]
  if (!parent) {
    return {}
  }
  return { [step.foreignKey]: parent.id }
}

export function LinkedCreateWizard({
  open,
  chain,
  onClose,
  onFinished,
  onOpenRelated,
}: {
  open: boolean
  chain: LinkedCreateChain
  onClose: () => void
  onFinished: () => void
  onOpenRelated?: (table: string, id: number) => void
}) {
  const { t } = useI18n()
  const [stepIndex, setStepIndex] = useState(0)
  const [saved, setSaved] = useState<Record<string, SavedStep>>({})
  const [schema, setSchema] = useState<TableViewSchema | null>(null)
  const [schemaError, setSchemaError] = useState<string | null>(null)
  const [loadingSchema, setLoadingSchema] = useState(false)
  const [busy, setBusy] = useState(false)
  const [banner, setBanner] = useState<string | null>(null)
  const formRef = useRef<TableRecordCreateFormHandle | null>(null)

  const step = chain.steps[stepIndex]
  const isLast = stepIndex >= chain.steps.length - 1
  const canSkip = stepIndex > 0

  const stepTable = useMemo(
    () => (step ? resolveStepTable(step, saved) : null),
    [saved, step],
  )
  const initialValues = useMemo(
    () => (step ? presetsForStep(step, saved) : {}),
    [saved, step],
  )

  useEffect(() => {
    if (!open) {
      return
    }
    setStepIndex(0)
    setSaved({})
    setSchema(null)
    setSchemaError(null)
    setBanner(null)
    setBusy(false)
  }, [chain.id, open])

  useEffect(() => {
    if (!open || !step) {
      return
    }

    if (!stepTable) {
      setSchema(null)
      setSchemaError(
        t(
          'linkedCreate.marketSegmentMissing',
          'Set the jurisdiction segment (land-based or online) before creating the market.',
        ),
      )
      return
    }

    let cancelled = false
    setLoadingSchema(true)
    setSchemaError(null)
    setSchema(null)

    void getTableView(stepTable)
      .then((result) => {
        if (!cancelled) {
          setSchema(result)
        }
      })
      .catch(() => {
        if (!cancelled) {
          setSchemaError(t('common.tableUnavailable', 'This table is not available.'))
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoadingSchema(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [open, step, stepIndex, stepTable, t])

  async function persistCurrent(): Promise<SavedStep | null> {
    if (!step || !stepTable || !formRef.current) {
      return null
    }
    const draftSnapshot = { ...formRef.current.draft }
    const row = await formRef.current.save()
    if (!row) {
      return null
    }
    const next: SavedStep = { table: stepTable, id: row.ID, row: { ...draftSnapshot, ...row } }
    setSaved((current) => ({ ...current, [step.key]: next }))
    return next
  }

  async function handleContinue() {
    setBanner(null)
    const result = await persistCurrent()
    if (!result) {
      return
    }
    if (isLast) {
      onFinished()
      onClose()
      return
    }
    setBanner(
      t('linkedCreate.savedContinue', '{label} saved. Continue with the next related record.', {
        label: step.label,
      }),
    )
    setStepIndex((current) => current + 1)
  }

  async function handleFinish() {
    setBanner(null)
    const result = await persistCurrent()
    if (!result) {
      return
    }
    onFinished()
    onClose()
  }

  function handleSkip() {
    if (!canSkip) {
      return
    }
    setBanner(null)
    if (isLast) {
      onFinished()
      onClose()
      return
    }
    setStepIndex((current) => current + 1)
  }

  const itemLabel = schema
    ? catalogItem(t, schema.table, schema.itemName || catalogTitle(t, schema.table, schema.title))
    : step?.label ?? ''

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      scroll="paper"
      aria-labelledby="linked-create-title"
      data-cy="linked-create-dialog"
    >
      <DialogTitle
        id="linked-create-title"
        sx={{ display: 'flex', alignItems: 'center', gap: 1, fontWeight: 800, py: 1.25, pl: 2, pr: 1 }}
      >
        <AccountTreeOutlinedIcon sx={{ color: 'info.main', fontSize: 22 }} />
        <Box component="span" sx={{ flex: 1, minWidth: 0, lineHeight: 1.2 }}>
          {t('linkedCreate.title', 'Create linked: {label}', { label: chain.label })}
        </Box>
        <IconButton aria-label={t('common.close', 'Close')} onClick={onClose} size="small" sx={{ width: 40, height: 40 }}>
          <CloseIcon sx={{ fontSize: 22 }} />
        </IconButton>
      </DialogTitle>

      <Box sx={{ px: 3, pt: 1, pb: 1.5 }}>
        <Stepper activeStep={stepIndex} alternativeLabel>
          {chain.steps.map((item, index) => (
            <Step key={item.key} completed={index < stepIndex || Boolean(saved[item.key])}>
              <StepLabel>{item.label}</StepLabel>
            </Step>
          ))}
        </Stepper>
        <Typography sx={{ mt: 1.5, color: 'text.secondary', fontSize: 13, textAlign: 'center' }}>
          {t(
            'linkedCreate.hint',
            'Each step is saved to the database before the next one, so related IDs can be reused. Closing does not undo earlier steps.',
          )}
        </Typography>
      </Box>

      <DialogContent dividers sx={{ bgcolor: 'grey.50', p: 3 }}>
        {banner ? (
          <Alert severity="success" sx={{ mb: 2 }} onClose={() => setBanner(null)}>
            {banner}
          </Alert>
        ) : null}
        {loadingSchema ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress size={32} />
          </Box>
        ) : schemaError ? (
          <Alert severity="error">{schemaError}</Alert>
        ) : schema && stepTable ? (
          <>
            <Typography sx={{ fontWeight: 800, mb: 2 }}>
              {t('linkedCreate.stepHeading', 'Step {current} of {total}: New {name}', {
                current: stepIndex + 1,
                total: chain.steps.length,
                name: itemLabel,
              })}
            </Typography>
            <TableRecordCreateForm
              key={`${chain.id}-${step.key}-${stepTable}-${JSON.stringify(initialValues)}`}
              table={stepTable}
              schema={schema}
              initialValues={initialValues}
              formRef={formRef}
              onBusyChange={setBusy}
              onOpenRelated={onOpenRelated}
            />
          </>
        ) : null}
      </DialogContent>

      <DialogActions sx={{ px: 3, py: 2, gap: 1, flexWrap: 'wrap' }}>
        <AppButton type="button" size="medium" variant="outlined" color="inherit" data-cy="linked-create-close" onClick={onClose} disabled={busy}>
          {t('common.close', 'Close')}
        </AppButton>
        <Box sx={{ flex: 1 }} />
        {canSkip ? (
          <AppButton type="button" size="medium" variant="outlined" color="inherit" data-cy="linked-create-skip" onClick={handleSkip} disabled={busy}>
            {isLast ? t('linkedCreate.skipFinish', 'Skip & finish') : t('linkedCreate.skip', 'Skip')}
          </AppButton>
        ) : null}
        <AppButton
          type="button"
          size="medium"
          variant="contained"
          color="secondary"
          data-cy="linked-create-finish"
          onClick={() => void handleFinish()}
          disabled={busy || loadingSchema || !schema || !stepTable}
          startIcon={<CheckOutlinedIcon />}
        >
          {busy ? t('common.creating', 'Creating…') : t('linkedCreate.saveFinish', 'Save & finish')}
        </AppButton>
        {!isLast ? (
          <AppButton
            type="button"
            size="medium"
            data-cy="linked-create-continue"
            onClick={() => void handleContinue()}
            disabled={busy || loadingSchema || !schema || !stepTable}
            endIcon={<NavigateNextOutlinedIcon />}
          >
            {busy ? t('common.creating', 'Creating…') : t('linkedCreate.saveContinue', 'Save & continue')}
          </AppButton>
        ) : null}
      </DialogActions>
    </Dialog>
  )
}
