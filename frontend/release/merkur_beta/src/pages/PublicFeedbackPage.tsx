import { useState } from 'react'
import type { FormEvent } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import MenuItem from '@mui/material/MenuItem'
import Typography from '@mui/material/Typography'
import { createPublicFeedback } from '@/api'
import { CookieSettingsButton } from '@/consent'
import { AuthShell } from '@/components/layout'
import { AppButton, AppTextField } from '@/components/ui'
import { APP_PATHS, useAppPath } from '@/routing'

const DEPARTMENTS = [
  'Product Management',
  'R&D',
  'Sales',
  'Market Research',
  'Data Analytics',
  'Support',
  'Operations',
  'C-Level Suite',
  'Other',
]
const TYPES = [
  'Improvement Suggestion',
  'New Feature Request',
  'Bug Report / Issue',
  'Usability Feedback',
  'Performance Suggestion',
  'General Comment',
]
const PRIORITIES = ['low', 'medium', 'high', 'critical']

export default function PublicFeedbackPage() {
  const { navigate } = useAppPath()
  const [saving, setSaving] = useState(false)
  const [done, setDone] = useState(false)
  const [error, setError] = useState('')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [department, setDepartment] = useState('Other')
  const [type, setType] = useState(TYPES[0])
  const [area, setArea] = useState('General')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [impact, setImpact] = useState('')
  const [priority, setPriority] = useState('medium')
  const [file, setFile] = useState<File | null>(null)

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      await createPublicFeedback({
        submitter_name: name,
        submitter_email: email,
        department,
        feedback_type: type,
        related_area: area,
        subject,
        description,
        expected_impact: impact,
        priority,
        screenshot: file,
      })
      setDone(true)
    } catch {
      setError('Feedback could not be submitted.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <AuthShell hideFooter>
      <Box sx={{ maxWidth: 640, mx: 'auto', p: 3 }}>
        <Typography component="h1" sx={{ fontWeight: 800, fontSize: 28, mb: 1 }}>
          Feedback
        </Typography>
        <Typography sx={{ color: 'text.secondary', mb: 2 }}>
          Send a suggestion or issue without signing in.
        </Typography>
        {done ? (
          <Alert severity="success" data-cy="public-feedback-success">Thank you. Your feedback was submitted.</Alert>
        ) : (
          <Box component="form" data-cy="public-feedback-form" onSubmit={(event) => void handleSubmit(event)} sx={{ display: 'grid', gap: 1.5 }}>
            {error ? <Alert severity="error" data-cy="public-feedback-error">{error}</Alert> : null}
            <AppTextField dataCy="public-feedback-name" label="Name" value={name} onChange={(event) => setName(event.target.value)} required />
            <AppTextField dataCy="public-feedback-email" label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
            <AppTextField dataCy="public-feedback-department" select label="Department" value={department} onChange={(event) => setDepartment(event.target.value)}>
              {DEPARTMENTS.map((item) => (
                <MenuItem key={item} value={item}>{item}</MenuItem>
              ))}
            </AppTextField>
            <AppTextField dataCy="public-feedback-type" select label="Type" value={type} onChange={(event) => setType(event.target.value)}>
              {TYPES.map((item) => (
                <MenuItem key={item} value={item}>{item}</MenuItem>
              ))}
            </AppTextField>
            <AppTextField dataCy="public-feedback-area" label="Area" value={area} onChange={(event) => setArea(event.target.value)} />
            <AppTextField dataCy="public-feedback-subject" label="Subject" value={subject} onChange={(event) => setSubject(event.target.value)} required />
            <AppTextField dataCy="public-feedback-description" label="Description" value={description} onChange={(event) => setDescription(event.target.value)} multiline minRows={4} required />
            <AppTextField dataCy="public-feedback-impact" label="Expected impact" value={impact} onChange={(event) => setImpact(event.target.value)} multiline minRows={2} />
            <AppTextField dataCy="public-feedback-priority" select label="Priority" value={priority} onChange={(event) => setPriority(event.target.value)}>
              {PRIORITIES.map((item) => (
                <MenuItem key={item} value={item}>{item}</MenuItem>
              ))}
            </AppTextField>
            <AppButton component="label" variant="outlined" color="inherit" data-cy="public-feedback-file">
              {file ? file.name : 'Attach a file'}
              <input hidden type="file" data-cy="public-feedback-file-input" onChange={(event) => setFile(event.target.files?.[0] ?? null)} />
            </AppButton>
            <AppButton type="submit" data-cy="public-feedback-submit" disabled={saving}>{saving ? 'Sending…' : 'Submit feedback'}</AppButton>
          </Box>
        )}
        <AppButton variant="text" data-cy="public-feedback-back" sx={{ mt: 2 }} onClick={() => navigate(APP_PATHS.login)}>
          Back to sign in
        </AppButton>
        <Box sx={{ mt: 1, color: 'text.secondary', fontSize: 12 }}>
          <CookieSettingsButton />
        </Box>
      </Box>
    </AuthShell>
  )
}
