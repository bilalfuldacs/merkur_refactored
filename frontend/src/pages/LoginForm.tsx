import { useState } from 'react'
import type { FormEvent } from 'react'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import MailOutlinedIcon from '@mui/icons-material/MailOutlined'
import ShieldOutlinedIcon from '@mui/icons-material/ShieldOutlined'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { ApiError } from '@/api'
import { useAuth } from '@/auth'
import { AppButton, AppCard, AppTextField } from '@/components/ui'
import { useI18n } from '@/i18n'
import { APP_PATHS, useAppPath } from '@/routing'

const credentialsMaxLength = 50

export function LoginForm() {
  const { navigate } = useAppPath()
  const { signIn, completeMfaSignIn, cancelMfaSignIn } = useAuth()
  const { t } = useI18n()

  function getErrorMessage(error: unknown): string {
    if (error instanceof ApiError) {
      return error.message
    }
    return t('login.networkError', 'Could not reach the server. Please try again.')
  }

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [mfaTicket, setMfaTicket] = useState<string | null>(null)
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const emailError = hasAttemptedSubmit && email.trim() === ''
  const passwordError = hasAttemptedSubmit && password.trim() === ''
  const codeError = hasAttemptedSubmit && code.trim() === ''

  async function handlePasswordSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setHasAttemptedSubmit(true)
    setFormError(null)

    const username = email.trim()
    if (username === '' || password.trim() === '') {
      return
    }

    setIsSubmitting(true)
    try {
      const challenge = await signIn({ username, password })
      if (challenge) {
        setMfaTicket(challenge.mfa_ticket)
        setHasAttemptedSubmit(false)
        setCode('')
      }
    } catch (error) {
      setFormError(getErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleMfaSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setHasAttemptedSubmit(true)
    setFormError(null)
    if (!mfaTicket || code.trim() === '') {
      return
    }

    setIsSubmitting(true)
    try {
      await completeMfaSignIn(mfaTicket, code.trim())
    } catch (error) {
      const locked = error instanceof ApiError && error.status === 401
      setFormError(getErrorMessage(error))
      if (locked) {
        setMfaTicket(null)
        setPassword('')
        setCode('')
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function handleCancelMfa() {
    if (mfaTicket) {
      await cancelMfaSignIn(mfaTicket)
    }
    setMfaTicket(null)
    setCode('')
    setPassword('')
    setFormError(null)
    setHasAttemptedSubmit(false)
  }

  if (mfaTicket) {
    return (
      <AppCard accent>
        <Stack component="form" onSubmit={handleMfaSubmit} spacing={2.5} noValidate data-cy="login-mfa-form">
          <Stack spacing={0.5} sx={{ mb: 1, textAlign: 'center' }}>
            <Typography variant="h5" component="h1" sx={{ fontWeight: 800 }}>
              {t('login.mfaTitle', 'Authenticator code')}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {t('login.mfaSubtitle', 'Open Microsoft Authenticator and enter the 6-digit code')}
            </Typography>
          </Stack>

          {formError ? (
            <Alert severity="error" variant="outlined" data-cy="login-error">
              {formError}
            </Alert>
          ) : null}

          <AppTextField
            dataCy="login-mfa-code"
            name="code"
            autoComplete="one-time-code"
            label={t('login.mfaCode', '6-digit code or recovery code')}
            value={code}
            onChange={(event) => {
              setCode(event.target.value)
              setFormError(null)
            }}
            error={codeError}
            helperText={codeError ? t('login.mfaCodeRequired', 'Please enter the authenticator code.') : ' '}
            disabled={isSubmitting}
            startIcon={<ShieldOutlinedIcon fontSize="small" />}
            slotProps={{
              htmlInput: { maxLength: 20, inputMode: 'text' },
            }}
          />

          <AppButton type="submit" fullWidth loading={isSubmitting} endIcon={<ArrowForwardIcon />} data-cy="login-mfa-submit">
            {t('login.mfaVerify', 'Verify')}
          </AppButton>

          <Typography variant="body2" sx={{ textAlign: 'center' }}>
            <Box
              component="button"
              type="button"
              data-cy="login-mfa-cancel"
              onClick={() => void handleCancelMfa()}
              sx={{ border: 0, p: 0, bgcolor: 'transparent', color: 'info.main', cursor: 'pointer', font: 'inherit', '&:hover': { textDecoration: 'underline' } }}
            >
              {t('login.mfaCancel', 'Cancel and use a different account')}
            </Box>
          </Typography>

          <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
            {t('login.mfaRecoveryHint', 'Lost your phone? Enter one of your recovery codes instead.')}
          </Typography>
        </Stack>
      </AppCard>
    )
  }

  return (
    <AppCard accent>
      <Stack component="form" onSubmit={handlePasswordSubmit} spacing={2.5} noValidate data-cy="login-form">
        <Stack spacing={0.5} sx={{ mb: 1, textAlign: 'center' }}>
          <Typography variant="h5" component="h1" sx={{ fontWeight: 800 }}>
            {t('login.title', 'Sign in to continue')}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {t('login.subtitle', 'Access the full MERKUR ecosystem')}
          </Typography>
        </Stack>

        {formError ? (
          <Alert severity="error" variant="outlined" data-cy="login-error">
            {formError}
          </Alert>
        ) : null}

        <AppTextField
          dataCy="login-email"
          type="email"
          name="email"
          autoComplete="email"
          label={t('login.email', 'E-Mail Address')}
          value={email}
          onChange={(event) => {
            setEmail(event.target.value)
            setFormError(null)
          }}
          error={emailError}
          helperText={emailError ? t('login.emailRequired', 'Please enter your e-mail address.') : ' '}
          disabled={isSubmitting}
          startIcon={<MailOutlinedIcon fontSize="small" />}
          slotProps={{
            htmlInput: { maxLength: credentialsMaxLength },
          }}
        />

        <AppTextField
          dataCy="login-password"
          type="password"
          name="password"
          autoComplete="current-password"
          label={t('login.password', 'MERKURflow Password')}
          value={password}
          onChange={(event) => {
            setPassword(event.target.value)
            setFormError(null)
          }}
          error={passwordError}
          helperText={passwordError ? t('login.passwordRequired', 'Please enter your password.') : ' '}
          disabled={isSubmitting}
          startIcon={<LockOutlinedIcon fontSize="small" />}
          slotProps={{
            htmlInput: { maxLength: credentialsMaxLength },
          }}
        />

        <AppButton
          type="submit"
          fullWidth
          loading={isSubmitting}
          endIcon={<ArrowForwardIcon />}
          data-cy="login-submit"
        >
          {t('login.submit', 'Sign in')}
        </AppButton>

        <Typography variant="body2" sx={{ textAlign: 'center' }}>
          <Box
            component="button"
            type="button"
            data-cy="login-forgot"
            onClick={() => navigate(APP_PATHS.forgotPassword)}
            sx={{ border: 0, p: 0, bgcolor: 'transparent', color: 'info.main', cursor: 'pointer', font: 'inherit', '&:hover': { textDecoration: 'underline' } }}
          >
            {t('login.forgot', 'Forgot password?')}
          </Box>
        </Typography>

        <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center' }}>
          {t('login.assistanceBefore', 'For assistance, contact')}{' '}
          <strong>{t('login.contacts', 'Bilal or Moritz')}</strong>{' '}
          {t('login.assistanceAfter', 'at the Strategic Intelligence Hub.')}
        </Typography>
      </Stack>
    </AppCard>
  )
}
