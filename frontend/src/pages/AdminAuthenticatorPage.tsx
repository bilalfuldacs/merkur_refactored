import { useCallback, useEffect, useState } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import MenuItem from '@mui/material/MenuItem'
import TextField from '@mui/material/TextField'
import Typography from '@mui/material/Typography'
import { ApiError, getAdminAuthenticatorUsers, resetAdminAuthenticator } from '@/api'
import type { AuthenticatorUser } from '@/api'
import { useAuth } from '@/auth'
import { AppFooter, AppHeader, CrumbHome, PageBackground } from '@/components/layout'
import { AppButton } from '@/components/ui'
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

export default function AdminAuthenticatorPage() {
  const { t } = useI18n()
  const { navigate } = useAppPath()
  const { user } = useAuth()
  const isSuperuser = Boolean(user?.role?.['may_create-update-delete_system-items'])
  const [users, setUsers] = useState<AuthenticatorUser[]>([])
  const [userId, setUserId] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const payload = await getAdminAuthenticatorUsers()
    setUsers(payload.users)
  }, [])

  useEffect(() => {
    document.title = `${t('admin.resetAuthenticator', 'Reset Authenticator')} | MERKURflow`
    if (isSuperuser) {
      void load().catch((err: unknown) => {
        setError(err instanceof ApiError ? err.message : 'Could not load users.')
      })
    }
    return () => {
      document.title = 'MERKURflow'
    }
  }, [isSuperuser, load, t])

  async function handleReset() {
    if (!userId) {
      setError(t('admin.resetAuthenticatorChoose', 'Choose a user.'))
      return
    }
    if (!window.confirm(t('admin.resetAuthenticatorConfirm', 'Turn off Microsoft Authenticator for this user?'))) {
      return
    }
    setBusy(true)
    setError('')
    setMessage('')
    try {
      const result = await resetAdminAuthenticator(Number(userId))
      setMessage(result.message)
      setUserId('')
      await load()
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reset authenticator.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <PageBackground>
      <AppHeader />
      <Box component="main" sx={{ flex: 1, px: { xs: 2, md: 4 }, py: 3, maxWidth: 720, mx: 'auto', width: '100%' }}>
        <Box component="nav" aria-label={t('common.breadcrumb', 'Breadcrumb')} sx={{ display: 'flex', gap: 1, mb: 2, fontSize: 14, flexWrap: 'wrap' }}>
          <Box component="button" type="button" onClick={() => navigate(APP_PATHS.home)} sx={crumbSx}>
            <CrumbHome />
          </Box>
          <Box component="span" color="text.secondary">/</Box>
          <Box component="button" type="button" onClick={() => navigate(APP_PATHS.admin)} sx={crumbSx}>
            {t('pages.adminCrumb', 'Admin')}
          </Box>
          <Box component="span" color="text.secondary">/</Box>
          <Box component="span">{t('admin.resetAuthenticator', 'Reset Authenticator')}</Box>
        </Box>

        <Typography component="h1" sx={{ fontWeight: 800, fontSize: 28, mb: 1, color: 'secondary.main' }}>
          {t('admin.resetAuthenticator', 'Reset Authenticator')}
        </Typography>
        <Typography sx={{ color: 'text.secondary', mb: 3 }}>
          {t('admin.resetAuthenticatorIntro', 'Use this if a user lost their phone and recovery codes. After reset they can sign in with their password only.')}
        </Typography>

        {!isSuperuser ? (
          <Alert severity="warning">Superuser access is required.</Alert>
        ) : (
          <>
            {message ? <Alert severity="success" sx={{ mb: 2 }}>{message}</Alert> : null}
            {error ? <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert> : null}
            {users.length === 0 ? (
              <Typography>{t('admin.resetAuthenticatorNone', 'No active users currently have Microsoft Authenticator enabled.')}</Typography>
            ) : (
              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
                <TextField
                  select
                  label={t('admin.resetAuthenticatorUser', 'User')}
                  value={userId}
                  onChange={(event) => setUserId(event.target.value)}
                  sx={{ minWidth: 320, flex: 1 }}
                >
                  <MenuItem value="">{t('admin.resetAuthenticatorSelect', 'Select a user')}</MenuItem>
                  {users.map((item) => (
                    <MenuItem key={item.ID} value={String(item.ID)}>
                      {`${item.lastname ?? ''}, ${item.firstname ?? ''} · ${item.username}`}
                    </MenuItem>
                  ))}
                </TextField>
                <AppButton color="secondary" disabled={busy} onClick={() => void handleReset()}>
                  {t('admin.resetAuthenticatorAction', 'Turn off authenticator')}
                </AppButton>
              </Box>
            )}
          </>
        )}
      </Box>
      <AppFooter />
    </PageBackground>
  )
}
