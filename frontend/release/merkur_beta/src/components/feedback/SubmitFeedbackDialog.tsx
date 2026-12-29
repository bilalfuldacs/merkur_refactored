import { useEffect, useMemo, useState } from 'react'
import ArrowBackOutlinedIcon from '@mui/icons-material/ArrowBackOutlined'
import ArrowForwardOutlinedIcon from '@mui/icons-material/ArrowForwardOutlined'
import CloseOutlinedIcon from '@mui/icons-material/CloseOutlined'
import SendOutlinedIcon from '@mui/icons-material/SendOutlined'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Dialog from '@mui/material/Dialog'
import FormControlLabel from '@mui/material/FormControlLabel'
import MenuItem from '@mui/material/MenuItem'
import Radio from '@mui/material/Radio'
import RadioGroup from '@mui/material/RadioGroup'
import Typography from '@mui/material/Typography'
import { ApiError } from '@/api'
import type { FeedbackInput, FeedbackType } from '@/api'
import { AppButton, AppTextField } from '@/components/ui'
import { useI18n } from '@/i18n'
import {
  DESCRIPTION_MAX,
  FEEDBACK_AREAS,
  FEEDBACK_DEPARTMENTS,
  FEEDBACK_PRIORITIES,
  FEEDBACK_TYPES,
  IMPACT_MAX,
  feedbackAreaLabel,
  feedbackTypeLabel,
} from './constants'

const STEPS = ['stepType', 'stepDetails', 'stepReview'] as const

type Draft = {
  type: FeedbackType
  subject: string
  area: string
  description: string
  department: string
  expectedImpact: string
  priority: string
  screenshot: File | null
}

const emptyDraft: Draft = {
  type: 'improvement',
  subject: '',
  area: 'General',
  description: '',
  department: 'Other',
  expectedImpact: '',
  priority: 'medium',
  screenshot: null,
}

export function SubmitFeedbackDialog({
  open,
  saving,
  onClose,
  onSubmit,
}: {
  open: boolean
  saving: boolean
  onClose: () => void
  onSubmit: (input: FeedbackInput) => Promise<void>
}) {
  const { t } = useI18n()
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState<Draft>(emptyDraft)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ subject?: string; description?: string }>({})

  useEffect(() => {
    if (!open) {
      return
    }
    setStep(0)
    setDraft(emptyDraft)
    setError(null)
    setFieldErrors({})
  }, [open])

  const titleCopy = useMemo(() => {
    if (draft.type === 'problem') {
      return {
        heading: t('feedback.headingProblem', 'Tell us what went wrong'),
        hint: t('feedback.hintProblem', 'Describe what you were doing and what you expected instead.'),
      }
    }
    if (draft.type === 'idea') {
      return {
        heading: t('feedback.headingIdea', 'Tell us what you would add'),
        hint: t('feedback.hintOutcome', 'Describe the outcome you need. You do not need to propose a technical solution.'),
      }
    }
    return {
      heading: t('feedback.headingImprove', 'Tell us what would improve'),
      hint: t('feedback.hintOutcome', 'Describe the outcome you need. You do not need to propose a technical solution.'),
    }
  }, [draft.type, t])

  function validateDetails(): boolean {
    const next: { subject?: string; description?: string } = {}
    if (!draft.subject.trim()) {
      next.subject = t('feedback.titleRequired', 'Add a short title that summarizes the need.')
    }
    if (!draft.description.trim()) {
      next.description = t('feedback.descriptionRequired', 'Describe what you are trying to achieve.')
    }
    setFieldErrors(next)
    return Object.keys(next).length === 0
  }

  function goNext() {
    setError(null)
    if (step === 1 && !validateDetails()) {
      return
    }
    setStep((current) => Math.min(current + 1, STEPS.length - 1))
  }

  async function submit() {
    setError(null)
    try {
      await onSubmit({
        type: draft.type,
        subject: draft.subject.trim(),
        description: draft.description.trim(),
        related_area: draft.area,
        department: draft.department,
        expected_impact: draft.expectedImpact.trim(),
        priority: draft.priority,
        screenshot: draft.screenshot,
      })
    } catch (caught) {
      setError(caught instanceof ApiError ? caught.message : t('feedback.submitFailed', 'Your feedback could not be submitted.'))
    }
  }

  return (
    <Dialog open={open} onClose={saving ? undefined : onClose} fullWidth maxWidth="sm" data-cy="feedback-dialog">
      <Box sx={{ p: { xs: 2.5, md: 3.5 } }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2.5 }}>
          <Typography sx={{ fontWeight: 800, fontSize: 22, color: 'secondary.main' }}>{t('feedback.dialogTitle', 'Submit feedback')}</Typography>
          <AppButton
            variant="text"
            color="inherit"
            size="small"
            data-cy="feedback-cancel"
            startIcon={<CloseOutlinedIcon />}
            onClick={onClose}
            disabled={saving}
            sx={{ color: 'text.secondary' }}
          >
            {t('common.cancel', 'Cancel')}
          </AppButton>
        </Box>

        <Typography sx={{ color: 'text.secondary', fontSize: 13, fontWeight: 700, mb: 1.25 }}>
          {t('feedback.stepOf', 'Step {current} of {total}', { current: step + 1, total: STEPS.length })}
        </Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 3 }}>
          {STEPS.map((label, index) => {
            const active = index <= step
            return (
              <Box key={label} sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, flex: index < STEPS.length - 1 ? 1 : 'none' }}>
                <Box
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: '50%',
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: 13,
                    fontWeight: 800,
                    bgcolor: active ? 'info.main' : 'grey.200',
                    color: active ? 'common.white' : 'text.secondary',
                    flexShrink: 0,
                  }}
                >
                  {index + 1}
                </Box>
                <Typography
                  sx={{
                    fontSize: 13,
                    fontWeight: active ? 800 : 600,
                    color: active ? 'secondary.main' : 'text.secondary',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {t(`feedback.${label}`)}
                </Typography>
                {index < STEPS.length - 1 ? (
                  <Box sx={{ flex: 1, height: 2, bgcolor: index < step ? 'info.main' : 'grey.200', mx: 0.5, minWidth: 16 }} />
                ) : null}
              </Box>
            )
          })}
        </Box>

        {error ? (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        ) : null}

        {step === 0 ? (
          <Box>
            <Typography sx={{ fontWeight: 800, fontSize: 20, color: 'secondary.main', mb: 0.5 }}>
              {t('feedback.whatShare', 'What would you like to share?')}
            </Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: 14, mb: 2 }}>
              {t('feedback.typeHint', 'Choosing a type helps the right team review it faster.')}
            </Typography>
            <RadioGroup
              value={draft.type}
              onChange={(event) => setDraft((current) => ({ ...current, type: event.target.value as FeedbackType }))}
            >
              {FEEDBACK_TYPES.map((option) => {
                const selected = draft.type === option.id
                return (
                  <Box
                    key={option.id}
                    sx={{
                      display: 'block',
                      mb: 1,
                      px: 1.5,
                      py: 0.75,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: selected ? 'info.main' : 'divider',
                      bgcolor: selected ? 'rgba(0, 159, 227, 0.06)' : 'common.white',
                      cursor: 'pointer',
                    }}
                  >
                    <FormControlLabel
                      value={option.id}
                      control={<Radio />}
                      label={
                        <Box sx={{ py: 0.5 }}>
                          <Typography sx={{ fontWeight: 800, color: 'secondary.main' }}>{t(option.labelKey)}</Typography>
                          <Typography sx={{ color: 'text.secondary', fontSize: 13 }}>{t(option.detailKey)}</Typography>
                        </Box>
                      }
                      sx={{ m: 0, width: '100%', alignItems: 'flex-start' }}
                    />
                  </Box>
                )
              })}
            </RadioGroup>
          </Box>
        ) : null}

        {step === 1 ? (
          <Box>
            <Typography sx={{ fontWeight: 800, fontSize: 20, color: 'secondary.main', mb: 0.5 }}>{titleCopy.heading}</Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: 14, mb: 2.5 }}>{titleCopy.hint}</Typography>
            <AppTextField
              dataCy="feedback-subject"
              label={t('feedback.shortTitle', 'Short title')}
              value={draft.subject}
              onChange={(event) => setDraft((current) => ({ ...current, subject: event.target.value }))}
              placeholder={t('feedback.titlePlaceholder', 'Example: Make roadmap filters easier to reuse')}
              helperText={fieldErrors.subject ?? t('feedback.titleHelper', 'Summarize the need in one sentence.')}
              error={Boolean(fieldErrors.subject)}
              slotProps={{ htmlInput: { maxLength: 200 } }}
              sx={{ mb: 2 }}
            />
            <Box
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                gap: 2,
                mb: 2,
              }}
            >
              <AppTextField
                select
                label={t('feedback.area', 'Area')}
                value={draft.area}
                onChange={(event) => setDraft((current) => ({ ...current, area: event.target.value }))}
              >
                {FEEDBACK_AREAS.map((area) => (
                  <MenuItem key={area} value={area}>
                    {feedbackAreaLabel(t, area)}
                  </MenuItem>
                ))}
              </AppTextField>
              <AppTextField
                select
                label={t('feedback.department', 'Department')}
                value={draft.department}
                onChange={(event) => setDraft((current) => ({ ...current, department: event.target.value }))}
              >
                {FEEDBACK_DEPARTMENTS.map((department) => (
                  <MenuItem key={department} value={department}>
                    {department}
                  </MenuItem>
                ))}
              </AppTextField>
              <AppTextField
                select
                label={t('feedback.priority', 'Priority')}
                value={draft.priority}
                onChange={(event) => setDraft((current) => ({ ...current, priority: event.target.value }))}
              >
                {FEEDBACK_PRIORITIES.map((priority) => (
                  <MenuItem key={priority.id} value={priority.id}>
                    {priority.label}
                  </MenuItem>
                ))}
              </AppTextField>
              <Box>
                <Typography component="label" htmlFor="feedback-screenshot" sx={{ display: 'block', fontSize: 12, fontWeight: 700, mb: 0.75 }}>
                  {t('feedback.attachmentOptional', 'Attachment (optional)')}
                </Typography>
                <Box
                  component="label"
                  htmlFor="feedback-screenshot"
                  sx={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    px: 1.5,
                    py: 0.75,
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 1,
                    cursor: 'pointer',
                    fontSize: 14,
                    fontWeight: 700,
                    color: 'secondary.main',
                  }}
                >
                  {draft.screenshot?.name || t('feedback.chooseFile', 'Choose file')}
                </Box>
                <Box
                  component="input"
                  id="feedback-screenshot"
                  type="file"
                  accept=".pdf,.doc,.docx,.png,.jpg,.jpeg,.txt"
                  onChange={(event) =>
                    setDraft((current) => ({ ...current, screenshot: event.currentTarget.files?.[0] ?? null }))
                  }
                  sx={{ display: 'none' }}
                />
                <Typography sx={{ color: 'text.secondary', fontSize: 12, mt: 0.5 }}>{t('feedback.attachmentHint', 'Max 5 MB. PDF, Office docs, or images preferred.')}</Typography>
              </Box>
            </Box>
            <AppTextField
              label={t('feedback.achieve', 'What are you trying to achieve?')}
              value={draft.description}
              onChange={(event) =>
                setDraft((current) => ({ ...current, description: event.target.value.slice(0, DESCRIPTION_MAX) }))
              }
              placeholder={t('feedback.descriptionPlaceholder', 'Explain what you were doing, what made it difficult, and what outcome would help you.')}
              helperText={
                fieldErrors.description ??
                t('feedback.characters', '{count} / {max} characters', { count: draft.description.length, max: DESCRIPTION_MAX })
              }
              error={Boolean(fieldErrors.description)}
              multiline
              minRows={5}
              sx={{ mb: 2 }}
            />
            <AppTextField
              label={t('feedback.expectedImpact', 'Expected impact')}
              value={draft.expectedImpact}
              onChange={(event) =>
                setDraft((current) => ({ ...current, expectedImpact: event.target.value.slice(0, IMPACT_MAX) }))
              }
              helperText={t('feedback.characters', '{count} / {max} characters', { count: draft.expectedImpact.length, max: IMPACT_MAX })}
              multiline
              minRows={3}
            />
          </Box>
        ) : null}

        {step === 2 ? (
          <Box>
            <Typography sx={{ fontWeight: 800, fontSize: 20, color: 'secondary.main', mb: 0.5 }}>{t('feedback.reviewTitle', 'Review your feedback')}</Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: 14, mb: 2.5 }}>
              {t('feedback.reviewHint', 'Check the details before submitting. You can return to the previous step to make changes.')}
            </Typography>
            <Box sx={{ display: 'grid', gap: 1.5 }}>
              <ReviewRow label={t('feedback.type', 'Type')} value={feedbackTypeLabel(t, draft.type)} />
              <ReviewRow label={t('feedback.title', 'Title')} value={draft.subject.trim()} />
              <ReviewRow label={t('feedback.area', 'Area')} value={feedbackAreaLabel(t, draft.area)} />
              <ReviewRow label={t('feedback.department', 'Department')} value={draft.department} />
              <ReviewRow label={t('feedback.priority', 'Priority')} value={FEEDBACK_PRIORITIES.find((item) => item.id === draft.priority)?.label ?? draft.priority} />
              <ReviewRow label={t('feedback.description', 'Description')} value={draft.description.trim()} />
              {draft.expectedImpact.trim() ? <ReviewRow label={t('feedback.expectedImpact', 'Expected impact')} value={draft.expectedImpact.trim()} /> : null}
              {draft.screenshot ? <ReviewRow label={t('feedback.attachment', 'Attachment')} value={draft.screenshot.name} /> : null}
            </Box>
          </Box>
        ) : null}

        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mt: 3, gap: 1 }}>
          {step > 0 ? (
            <AppButton variant="text" color="inherit" data-cy="feedback-back" startIcon={<ArrowBackOutlinedIcon />} onClick={() => setStep((current) => current - 1)} disabled={saving}>
              {t('feedback.back', 'Back')}
            </AppButton>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <AppButton color="secondary" data-cy="feedback-continue" endIcon={<ArrowForwardOutlinedIcon />} onClick={goNext}>
              {t('feedback.continue', 'Continue')}
            </AppButton>
          ) : (
            <AppButton color="secondary" data-cy="feedback-submit" startIcon={<SendOutlinedIcon />} onClick={() => void submit()} disabled={saving}>
              {saving ? t('feedback.submitting', 'Submitting…') : t('feedback.submit', 'Submit feedback')}
            </AppButton>
          )}
        </Box>
      </Box>
    </Dialog>
  )
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <Box sx={{ pb: 1.25, borderBottom: '1px solid', borderColor: 'divider' }}>
      <Typography sx={{ color: 'text.secondary', fontSize: 12, fontWeight: 700, mb: 0.25 }}>{label}</Typography>
      <Typography sx={{ color: 'secondary.main', fontSize: 15, whiteSpace: 'pre-wrap' }}>{value}</Typography>
    </Box>
  )
}
