import Box from '@mui/material/Box'
import Container from '@mui/material/Container'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import hubLogo from '@/assets/brand/strategic-intelligence-hub-light.svg'
import { BrandWordmark, MerkurLogo } from '@/components/brand'
import { CookieSettingsButton } from '@/consent'
import { AuthShell } from '@/components/layout'
import { useI18n } from '@/i18n'
import { APP_PATHS, useAppPath } from '@/routing'
import { LoginForm } from './LoginForm'

function MadeWithLove() {
  const { t } = useI18n()

  return (
    <Stack
      spacing={1.25}
      sx={{
        alignItems: { xs: 'center', md: 'flex-start' },
        textAlign: { xs: 'center', md: 'left' },
        pt: { xs: 1, md: 2 },
      }}
    >
      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
        {t('footer.madeWith', 'Made with')}{' '}
        <Box component="span" aria-hidden="true" sx={{ color: 'error.main' }}>
          ♥
        </Box>{' '}
        {t('footer.location', 'in Meckenheim & Lübbecke')}
      </Typography>
      <Box
        component="img"
        src={hubLogo}
        alt={t('footer.poweredBy', 'powered by Strategic Intelligence Hub')}
        sx={{ width: 140, height: 32, objectFit: 'contain', display: 'block' }}
      />
    </Stack>
  )
}

export default function LoginPage() {
  const { t } = useI18n()
  const { navigate } = useAppPath()

  return (
    <AuthShell hideFooter>
      <Container maxWidth="lg" sx={{ width: '100%' }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', md: '1.15fr 0.85fr' },
            gap: { xs: 3, md: 8 },
            alignItems: 'center',
          }}
        >
          <Stack
            spacing={1.5}
            sx={{
              order: { xs: 1, md: 1 },
              textAlign: { xs: 'center', md: 'left' },
              alignItems: { xs: 'center', md: 'flex-start' },
              color: 'text.secondary',
            }}
          >
            <MerkurLogo size="lg" sx={{ maxWidth: { xs: 280, sm: 380, md: 460 } }} />
            <Typography variant="h4" component="p">
              {t('login.portal', 'The MERKUR Portal')}
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 400, lineHeight: 1.4 }}>
              {t('login.taglinePeople', 'People')}{' '}
              <Box component="span" sx={{ fontWeight: 800 }}>
                ×
              </Box>{' '}
              {t('login.taglineMarkets', 'Markets')}{' '}
              <Box component="span" sx={{ fontWeight: 800 }}>
                ×
              </Box>{' '}
              {t('login.taglineProducts', 'Products')}
              <br />
              {t('login.taglineEnd', '— it’s all in')} <BrandWordmark />.
            </Typography>
            {/* iPad / desktop: love line + SIH under the MERKURflow logo */}
            <Box sx={{ display: { xs: 'none', md: 'block' }, width: '100%' }}>
              <MadeWithLove />
            </Box>
          </Stack>

          <Box sx={{ order: { xs: 2, md: 2 }, maxWidth: 440, mx: 'auto', width: '100%' }}>
            <LoginForm />
            <Box
              component="button"
              type="button"
              data-cy="login-public-feedback"
              onClick={() => navigate(APP_PATHS.publicFeedback)}
              sx={{ display: 'block', mt: 1.5, mx: 'auto', border: 0, p: 0, bgcolor: 'transparent', color: 'info.main', cursor: 'pointer', font: 'inherit' }}
            >
              Send feedback without signing in
            </Box>
          </Box>
        </Box>

        {/* Phone: keep love line + SIH under the sign-in card */}
        <Box sx={{ display: { xs: 'block', md: 'none' }, mt: 4 }}>
          <MadeWithLove />
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', textAlign: 'center', mt: 1.5 }}
          >
            {t('footer.copyright', '© 2022–2026, adp MERKUR GmbH • Authorized use only')}
            {' · '}
            <CookieSettingsButton />
          </Typography>
        </Box>

        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: { xs: 'none', md: 'block' }, textAlign: 'center', mt: 5 }}
        >
          {t('footer.copyright', '© 2022–2026, adp MERKUR GmbH • Authorized use only')}
          {' · '}
          <CookieSettingsButton />
        </Typography>
      </Container>
    </AuthShell>
  )
}
