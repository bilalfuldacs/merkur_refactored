import { useEffect, useState } from 'react'
import ChevronLeftOutlinedIcon from '@mui/icons-material/ChevronLeftOutlined'
import ChevronRightOutlinedIcon from '@mui/icons-material/ChevronRightOutlined'
import Box from '@mui/material/Box'
import IconButton from '@mui/material/IconButton'
import Typography from '@mui/material/Typography'
import { featureUpdates } from '@/config/featureUpdates'
import { useI18n } from '@/i18n'

export function FeatureUpdatesShowcase() {
  const { t } = useI18n()
  const [index, setIndex] = useState(0)
  const total = featureUpdates.length
  const item = featureUpdates[index] ?? featureUpdates[0]

  useEffect(() => {
    if (total < 2) {
      return
    }
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % total)
    }, 7000)
    return () => window.clearInterval(timer)
  }, [total])

  if (!item) {
    return null
  }

  return (
    <Box
      component="section"
      aria-label={t('home.whatsNew', "What's New")}
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: 4,
        mb: 3,
        color: 'common.white',
        background:
          'radial-gradient(120% 120% at 10% 0%, rgba(0,159,227,0.45) 0%, rgba(2,32,82,0.92) 42%, #010b1c 100%)',
        boxShadow: '0 18px 40px rgba(2, 32, 82, 0.28)',
        minHeight: { xs: 280, md: 320 },
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        p: { xs: 2.5, md: 4 },
      }}
    >
      <Box
        aria-hidden
        sx={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 85% 20%, rgba(232,49,129,0.28), transparent 42%), radial-gradient(circle at 70% 80%, rgba(255,204,0,0.12), transparent 35%)',
          pointerEvents: 'none',
        }}
      />

      <Box sx={{ position: 'relative', zIndex: 1, maxWidth: 640 }}>
        <Typography
          sx={{
            display: 'inline-flex',
            alignItems: 'center',
            px: 1,
            py: 0.35,
            mb: 1.5,
            borderRadius: 999,
            fontSize: 11,
            fontWeight: 800,
            letterSpacing: 0.6,
            textTransform: 'uppercase',
            bgcolor: 'rgba(255,255,255,0.14)',
            backdropFilter: 'blur(8px)',
          }}
        >
          {item.tag}
        </Typography>
        <Typography
          component="h2"
          sx={{
            fontWeight: 300,
            fontSize: { xs: 28, md: 40 },
            letterSpacing: '-0.03em',
            lineHeight: 1.05,
            mb: 1,
          }}
        >
          {item.title}
        </Typography>
        <Typography sx={{ fontSize: { xs: 15, md: 17 }, opacity: 0.86, mb: 2, maxWidth: 520 }}>
          {item.subtitle}
        </Typography>
        <Box component="ul" sx={{ m: 0, pl: 2.25, mb: 2.5 }}>
          {item.points.map((point) => (
            <Box component="li" key={point} sx={{ mb: 0.6, fontSize: 14, opacity: 0.92 }}>
              {point}
            </Box>
          ))}
        </Box>
      </Box>

      <Box
        sx={{
          position: 'relative',
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 1,
        }}
      >
        <Box sx={{ display: 'flex', gap: 0.75 }}>
          {featureUpdates.map((update, i) => (
            <Box
              key={update.id}
              component="button"
              type="button"
              aria-label={update.title}
              aria-current={i === index ? 'true' : undefined}
              onClick={() => setIndex(i)}
              sx={{
                width: i === index ? 22 : 8,
                height: 8,
                border: 0,
                borderRadius: 999,
                p: 0,
                cursor: 'pointer',
                bgcolor: i === index ? 'common.white' : 'rgba(255,255,255,0.35)',
                transition: 'width .25s ease, background-color .25s ease',
              }}
            />
          ))}
        </Box>
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <IconButton
            size="small"
            aria-label={t('common.previous', 'Previous')}
            onClick={() => setIndex((current) => (current - 1 + total) % total)}
            sx={{ color: 'common.white', bgcolor: 'rgba(255,255,255,0.12)', '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' } }}
          >
            <ChevronLeftOutlinedIcon fontSize="small" />
          </IconButton>
          <IconButton
            size="small"
            aria-label={t('common.next', 'Next')}
            onClick={() => setIndex((current) => (current + 1) % total)}
            sx={{ color: 'common.white', bgcolor: 'rgba(255,255,255,0.12)', '&:hover': { bgcolor: 'rgba(255,255,255,0.2)' } }}
          >
            <ChevronRightOutlinedIcon fontSize="small" />
          </IconButton>
        </Box>
      </Box>
    </Box>
  )
}
