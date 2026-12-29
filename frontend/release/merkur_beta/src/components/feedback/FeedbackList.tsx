import Box from '@mui/material/Box'
import Chip from '@mui/material/Chip'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import type { FeedbackStatus, FeedbackSubmission } from '@/api'
import { AppTextField } from '@/components/ui'
import { useI18n } from '@/i18n'
import { feedbackAreaLabel, feedbackStatusLabel, feedbackTypeLabel, formatSubmittedAt } from './constants'

const STATUS_COLOR: Record<FeedbackStatus, 'default' | 'info' | 'warning' | 'success' | 'error' | 'secondary'> = {
  new: 'secondary',
  under_review: 'warning',
  planned: 'info',
  in_progress: 'info',
  completed: 'success',
  declined: 'error',
}

export function FeedbackList({
  items,
  query,
  status,
  fromDate,
  toDate,
  onQueryChange,
  onStatusChange,
  onFromDateChange,
  onToDateChange,
  onSelect,
}: {
  items: FeedbackSubmission[]
  query: string
  status: string
  fromDate: string
  toDate: string
  onQueryChange: (value: string) => void
  onStatusChange: (value: string) => void
  onFromDateChange: (value: string) => void
  onToDateChange: (value: string) => void
  onSelect: (item: FeedbackSubmission) => void
}) {
  const { locale, t } = useI18n()
  const statuses: FeedbackStatus[] = ['new', 'under_review', 'planned', 'in_progress', 'completed', 'declined']
  return (
    <Box>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'minmax(0, 1fr) 160px 150px 150px' },
          gap: 1.5,
          mb: 2,
        }}
      >
        <AppTextField
          dataCy="feedback-search"
          size="small"
          label={t('feedback.searchLabel', 'Search')}
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder={t('search.feedback', 'Search title or description')}
        />
        <AppTextField dataCy="feedback-status" select size="small" label={t('feedback.status', 'Status')} value={status} onChange={(event) => onStatusChange(event.target.value)}>
          <MenuItem value="">{t('feedback.allStatuses', 'All statuses')}</MenuItem>
          {statuses.map((key) => (
            <MenuItem key={key} value={key}>
              {feedbackStatusLabel(t, key)}
            </MenuItem>
          ))}
        </AppTextField>
        <AppTextField
          dataCy="feedback-from"
          size="small"
          type="date"
          label={t('feedback.from', 'From')}
          value={fromDate}
          onChange={(event) => onFromDateChange(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
        <AppTextField
          dataCy="feedback-to"
          size="small"
          type="date"
          label={t('feedback.to', 'To')}
          value={toDate}
          onChange={(event) => onToDateChange(event.target.value)}
          slotProps={{ inputLabel: { shrink: true } }}
        />
      </Box>

      <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, overflow: 'hidden', bgcolor: 'common.white' }}>
        {items.length === 0 ? (
          <Typography sx={{ p: 4, color: 'text.secondary', textAlign: 'center' }}>{t('feedback.noMatches', 'No feedback matches these filters.')}</Typography>
        ) : (
          items.map((item, index) => (
            <Box
              key={item.id}
              component="button"
              type="button"
              onClick={() => onSelect(item)}
              sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 140px 160px 120px' },
                gap: 1,
                alignItems: 'center',
                width: '100%',
                textAlign: 'left',
                border: 0,
                borderBottom: index === items.length - 1 ? 0 : '1px solid',
                borderColor: 'divider',
                bgcolor: 'transparent',
                px: 2,
                py: 1.75,
                cursor: 'pointer',
                font: 'inherit',
                '&:hover': { bgcolor: 'grey.50' },
              }}
            >
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 800, color: 'secondary.main', fontSize: 15 }}>{item.subject}</Typography>
                <Typography sx={{ color: 'text.secondary', fontSize: 12 }}>
                  {item.reference}
                  {item.related_area ? ` · ${feedbackAreaLabel(t, item.related_area)}` : ''}
                </Typography>
              </Box>
              <Typography sx={{ color: 'text.secondary', fontSize: 13 }}>{feedbackTypeLabel(t, item.type)}</Typography>
              <Typography sx={{ color: 'text.secondary', fontSize: 13 }}>{formatSubmittedAt(item.submitted_at, locale)}</Typography>
              <Box>
                <Chip
                  size="small"
                  label={feedbackStatusLabel(t, item.status)}
                  color={STATUS_COLOR[item.status] ?? 'default'}
                  sx={{ fontWeight: 700 }}
                />
              </Box>
            </Box>
          ))
        )}
      </Box>
    </Box>
  )
}
