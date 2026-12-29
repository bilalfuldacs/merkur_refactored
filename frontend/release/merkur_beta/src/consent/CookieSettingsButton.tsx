import Box from '@mui/material/Box'
import { useI18n } from '@/i18n'
import { openCookieSettings } from './cookieConsent'

export function CookieSettingsButton() {
  const { t } = useI18n()

  return (
    <Box
      component="button"
      type="button"
      data-cy="cookie-settings"
      onClick={() => openCookieSettings()}
      sx={{
        border: 0,
        p: 0,
        bgcolor: 'transparent',
        color: 'inherit',
        cursor: 'pointer',
        font: 'inherit',
        textDecoration: 'underline',
        textUnderlineOffset: '2px',
      }}
    >
      {t('footer.privacySettings', 'Privacy settings')}
    </Box>
  )
}
