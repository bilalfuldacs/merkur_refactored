import SearchIcon from '@mui/icons-material/Search'
import Box from '@mui/material/Box'
import ButtonBase from '@mui/material/ButtonBase'
import Typography from '@mui/material/Typography'
import { useI18n } from '@/i18n'
import { useSearch } from '@/search'

function shortcutLabel(): string {
  if (typeof navigator === 'undefined') {
    return 'Ctrl K'
  }
  const platform = navigator.platform || ''
  const ua = navigator.userAgent || ''
  const isApple = /Mac|iPhone|iPad|iPod/i.test(platform) || /Mac OS X/i.test(ua)
  return isApple ? '⌘ K' : 'Ctrl K'
}

export function HeaderSearchButton() {
  const { t } = useI18n()
  const { openFind } = useSearch()
  const shortcut = shortcutLabel()

  return (
    <ButtonBase
      onClick={() => openFind()}
      aria-label={t('nav.search', 'Search')}
      data-cy="nav-search"
      title={t('nav.searchShortcutHint', 'Search — {shortcut}', { shortcut })}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 1,
        minWidth: { xs: 42, sm: 196 },
        height: 38,
        px: { xs: 1.1, sm: 1.75 },
        borderRadius: 999,
        bgcolor: 'rgba(255, 255, 255, 0.16)',
        color: 'common.white',
        border: '1px solid rgba(255,255,255,0.28)',
        boxShadow: '0 0 0 1px rgba(0,0,0,0.08), 0 6px 16px rgba(0,0,0,0.18)',
        justifyContent: { xs: 'center', sm: 'flex-start' },
        transition: 'background-color .15s, box-shadow .15s, transform .15s',
        '&:hover': {
          bgcolor: 'rgba(255, 255, 255, 0.24)',
          boxShadow: '0 0 0 1px rgba(255,255,255,0.2), 0 8px 18px rgba(0,0,0,0.22)',
          transform: 'translateY(-1px)',
        },
      }}
    >
      <SearchIcon sx={{ fontSize: 20, opacity: 1 }} />
      <Typography
        component="span"
        sx={{
          display: { xs: 'none', sm: 'inline' },
          fontSize: 14,
          fontWeight: 600,
          flex: 1,
          textAlign: 'left',
          color: 'rgba(255,255,255,0.95)',
        }}
      >
        {t('nav.search', 'Search')}
      </Typography>
      <Box
        component="span"
        sx={{
          display: { xs: 'none', sm: 'inline-flex' },
          alignItems: 'center',
          px: 0.9,
          py: 0.2,
          borderRadius: 1,
          fontSize: 11,
          fontWeight: 700,
          letterSpacing: 0.3,
          color: 'secondary.main',
          bgcolor: 'common.white',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
        }}
      >
        {shortcut}
      </Box>
    </ButtonBase>
  )
}
