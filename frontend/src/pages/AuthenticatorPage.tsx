import { useCallback, useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import {
  ApiError,
  cancelAuthenticatorSetup,
  confirmAuthenticatorSetup,
  disableAuthenticator,
  getAuthenticatorStatus,
  regenerateAuthenticatorRecovery,
  startAuthenticatorSetup,
} from '@/api'
import type { AuthenticatorStatus } from '@/api'
import { useAuth } from '@/auth'
import { AppFooter, AppHeader, CrumbHome, PageBackground } from '@/components/layout'
import { AppButton, AppTextField } from '@/components/ui'
import { useI18n } from '@/i18n'
import { APP_PATHS, useAppPath } from '@/routing'

const crumbSx = {
  border: 0,
  p: 0,
  bgcolor: 'transparent',
  color: 'info.main',
  cursor: 'pointer',
  font: 'inherit',
  '&:hover': { textDecoration: 'underline' },
} as const

export default function AuthenticatorPage() {
  const { t } = useI18n()
  const { navigate } = useAppPath()
  const { user } = useAuth()
  const [status, setStatus] = useState<AuthenticatorStatus | null>(null)
  const [code, setCode] = useState('')
  const [password, setPassword] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    setStatus(await getAuthenticatorStatus())
  }, [])

  useEffect(() => {
    document.title = `${t('authenticator.title', 'Microsoft Authenticator')} | MERKURflow`
    void load().catch((err: unknown) => {
      setError(err instanceof ApiError ? err.message : t('login.networkError', 'Could not reach the server. Please try again.'))
    })
    return () => {
      document.title = 'MERKURflow'
    }
  }, [load, t])

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : t('login.networkError', 'Could not reach the server. Please try again.'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageBackground>
      <AppHeader />
      <Box component="main" sx={{ flex: 1, px: { xs: 2, md: 4 }, py: 3, maxWidth: 760, mx: 'auto', width: '100%' }}>
        <Box component="nav" aria-label={t('common.breadcrumb', 'Breadcrumb')} sx={{ display: 'flex', gap: 1, mb: 2, fontSize: 14, flexWrap: 'wrap' }}>
          <Box component="button" type="button" onClick={() => navigate(APP_PATHS.home)} sx={crumbSx}>
            <CrumbHome />
          </Box>
          <Box component="span" color="text.secondary">/</Box>
          <Box component="button" type="button" onClick={() => navigate(APP_PATHS.profile)} sx={crumbSx}>
            {t('pages.profileCrumb', 'My Profile')}
          </Box>
          <Box component="span" color="text.secondary">/</Box>
          <Box component="span">{t('authenticator.title', 'Microsoft Authenticator')}</Box>
        </Box>

        <Typography component="h1" sx={{ fontWeight: 800, fontSize: 28, mb: 1, color: 'secondary.main' }}>
          {t('authenticator.title', 'Microsoft Authenticator')}
        </Typography>
        <Typography sx={{ color: 'text.secondary', mb: 3 }}>
          {t('authenticator.intro', 'After your password, MERKURflow can ask for a 6-digit code from Microsoft Authenticator. This also works with other authenticator apps.')}
        </Typography>

        {message ? <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert> : null}
        {error ? <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert> : null}

        {recoveryCodes && recoveryCodes.length > 0 ? (
          <Box sx={{ border: '1px solid', borderColor: 'warning.main', borderRadius: 2, p: 2.5, mb: 3, bgcolor: 'common.white' }}>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t('authenticator.recoveryTitle', 'Recovery codes')}</Typography>
            <Typography sx={{ mb: 2 }}>
              {t('authenticator.recoveryBody', 'Store these codes somewhere safe. Each code works once if you cannot open Microsoft Authenticator. They will not be shown again.')}
            </Typography>
            <Box component="ul" sx={{ fontFamily: 'monospace', mb: 2 }}>
              {recoveryCodes.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </Box>
            <AppButton onClick={() => setRecoveryCodes(null)}>{t('authenticator.savedCodes', 'I saved these codes')}</AppButton>
          </Box>
        ) : null}

        {status && !status.enabled && !status.setup ? (
          <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2.5, mb: 3, bgcolor: 'common.white' }}>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t('authenticator.setupTitle', 'Turn on authenticator login')}</Typography>
            <Box component="ol" sx={{ pl: 2.5, mb: 2 }}>
              <li>{t('authenticator.stepInstall', 'Install Microsoft Authenticator on your phone.')}</li>
              <li>{t('authenticator.stepScan', 'Start setup here and scan the QR code.')}</li>
              <li>{t('authenticator.stepConfirm', 'Enter the 6-digit code from the app to confirm.')}</li>
            </Box>
            <AppButton
              disabled={busy || !status.encryption_ready}
              data-cy="authenticator-start"
              onClick={() => void run(async () => {
                setStatus(await startAuthenticatorSetup())
                setMessage('')
              })}
            >
              {t('authenticator.setup', 'Set up Microsoft Authenticator')}
            </AppButton>
            {!status.encryption_ready ? (
              <Typography color="error" sx={{ mt: 2 }}>
                {t('authenticator.missingKey', 'This server is missing MFA_ENCRYPTION_KEY, so authenticator setup is unavailable.')}
              </Typography>
            ) : null}
          </Box>
        ) : null}

        {status?.setup ? (
          <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2.5, mb: 3, bgcolor: 'common.white' }}>
            <Typography sx={{ fontWeight: 800, mb: 1 }}>{t('authenticator.scanTitle', 'Scan this QR code')}</Typography>
            <Typography sx={{ mb: 2 }}>
              {t('authenticator.scanBody', 'In Microsoft Authenticator, tap +, choose Other account, then scan the code. You can also type the secret manually.')}
            </Typography>
            <Box
              data-cy="authenticator-qr"
              sx={{ width: 240, height: 240, mx: 'auto', mb: 2, '& svg': { width: '100%', height: '100%' } }}
              dangerouslySetInnerHTML={{ __html: status.setup.qr_svg }}
            />
            <Typography sx={{ mb: 0.5 }}><strong>{t('authenticator.account', 'Account')}</strong> {status.setup.account || user?.username}</Typography>
            <Typography sx={{ mb: 2 }}><strong>{t('authenticator.secret', 'Secret')}</strong> <Box component="code">{status.setup.secret}</Box></Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
              <AppTextField
                label={t('authenticator.confirmCode', '6-digit code from the app')}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                dataCy="authenticator-confirm-code"
              />
              <AppButton
                disabled={busy}
                data-cy="authenticator-confirm"
                onClick={() => void run(async () => {
                  const result = await confirmAuthenticatorSetup(code.trim())
                  setStatus(result.status)
                  setRecoveryCodes(result.recovery_codes)
                  setMessage(result.message)
                  setCode('')
                })}
              >
                {t('authenticator.confirm', 'Confirm and enable')}
              </AppButton>
            </Stack>
            <AppButton
              variant="outlined"
              color="inherit"
              disabled={busy}
              onClick={() => void run(async () => {
                setStatus(await cancelAuthenticatorSetup())
                setCode('')
              })}
            >
              {t('authenticator.cancelSetup', 'Cancel setup')}
            </AppButton>
          </Box>
        ) : null}

        {status?.enabled ? (
          <>
            <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2.5, mb: 3, bgcolor: 'common.white' }}>
              <Typography sx={{ fontWeight: 800, mb: 1 }}>{t('authenticator.enabledTitle', 'Authenticator login is on')}</Typography>
              <Typography sx={{ mb: 1 }}>
                {t('authenticator.recoveryLeft', 'Unused recovery codes')}: <strong>{status.recovery_left}</strong>
              </Typography>
              <Typography>
                {t('authenticator.enabledBody', 'After you enter your password, MERKURflow will ask for a code from Microsoft Authenticator.')}
              </Typography>
            </Box>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' }, gap: 2 }}>
              <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2.5, bgcolor: 'common.white' }}>
                <Typography sx={{ fontWeight: 800, mb: 1 }}>{t('authenticator.newRecovery', 'New recovery codes')}</Typography>
                <Typography sx={{ mb: 2 }}>{t('authenticator.newRecoveryBody', 'This replaces any unused recovery codes.')}</Typography>
                <Stack spacing={1.5}>
                  <AppTextField type="password" label={t('profile.current', 'Current Password')} value={password} onChange={(event) => setPassword(event.target.value)} />
                  <AppTextField label={t('authenticator.codeOrRecovery', 'Authenticator or recovery code')} value={code} onChange={(event) => setCode(event.target.value)} />
                  <AppButton
                    disabled={busy}
                    onClick={() => void run(async () => {
                      const result = await regenerateAuthenticatorRecovery(password, code.trim())
                      setStatus(result.status)
                      setRecoveryCodes(result.recovery_codes)
                      setMessage(result.message)
                      setPassword('')
                      setCode('')
                    })}
                  >
                    {t('authenticator.generateCodes', 'Generate new codes')}
                  </AppButton>
                </Stack>
              </Box>
              <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 2.5, bgcolor: 'common.white' }}>
                <Typography sx={{ fontWeight: 800, mb: 1 }}>{t('authenticator.disableTitle', 'Turn off authenticator login')}</Typography>
                <Typography sx={{ mb: 2 }}>{t('authenticator.disableBody', 'You will sign in with your password only.')}</Typography>
                <Stack spacing={1.5}>
                  <AppTextField type="password" label={t('profile.current', 'Current Password')} value={password} onChange={(event) => setPassword(event.target.value)} />
                  <AppTextField label={t('authenticator.codeOrRecovery', 'Authenticator or recovery code')} value={code} onChange={(event) => setCode(event.target.value)} />
                  <AppButton
                    color="secondary"
                    disabled={busy}
                    data-cy="authenticator-disable"
                    onClick={() => void run(async () => {
                      const result = await disableAuthenticator(password, code.trim())
                      setStatus(result.status)
                      setRecoveryCodes(null)
                      setMessage(result.message)
                      setPassword('')
                      setCode('')
                    })}
                  >
                    {t('authenticator.disable', 'Turn off')}
                  </AppButton>
                </Stack>
              </Box>
            </Box>
          </>
        ) : null}
      </Box>
      <AppFooter />
    </PageBackground>
  )
}
