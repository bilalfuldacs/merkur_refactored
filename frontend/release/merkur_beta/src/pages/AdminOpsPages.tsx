import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import Alert from '@mui/material/Alert'
import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import {
  getAdminActiveUsers,
  getAdminBasicStats,
  getAdminReferencingConstraints,
  findAdminAttachments,
} from '@/api'
import { useAuth } from '@/auth'
import { AppFooter, AppHeader, CrumbHome, PageBackground } from '@/components/layout'
import { AppButton, AppTextField } from '@/components/ui'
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

function AdminShell({ title, children }: { title: string; children: ReactNode }) {
  const { navigate } = useAppPath()
  const { user } = useAuth()
  const isSuperuser = Boolean(user?.role?.['may_create-update-delete_system-items'])

  useEffect(() => {
    document.title = `${title} | MERKURflow`
    return () => {
      document.title = 'MERKURflow'
    }
  }, [title])

  return (
    <PageBackground>
      <AppHeader />
      <Box component="main" sx={{ flex: 1, px: { xs: 2, md: 4 }, py: 3, maxWidth: 900, mx: 'auto', width: '100%' }}>
        <Box component="nav" sx={{ display: 'flex', gap: 1, mb: 2, fontSize: 14 }}>
          <Box component="button" type="button" onClick={() => navigate(APP_PATHS.home)} sx={crumbSx}>
            <CrumbHome />
          </Box>
          <Box component="span" color="text.secondary">/</Box>
          <Box component="button" type="button" onClick={() => navigate(APP_PATHS.admin)} sx={crumbSx}>Admin</Box>
          <Box component="span" color="text.secondary">/</Box>
          <Box component="span">{title}</Box>
        </Box>
        <Typography component="h1" sx={{ fontWeight: 800, fontSize: 28, mb: 2, color: 'secondary.main' }}>{title}</Typography>
        {!isSuperuser ? <Alert severity="warning">Superuser access is required.</Alert> : children}
      </Box>
      <AppFooter />
    </PageBackground>
  )
}

export function AdminBasicStatsPage() {
  const { user } = useAuth()
  const isSuperuser = Boolean(user?.role?.['may_create-update-delete_system-items'])
  const [payload, setPayload] = useState<Awaited<ReturnType<typeof getAdminBasicStats>> | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isSuperuser) return
    void getAdminBasicStats().then(setPayload).catch(() => setError('Could not load basic stats.'))
  }, [isSuperuser])

  return (
    <AdminShell title="Basic Stats">
      {error ? <Alert severity="error">{error}</Alert> : null}
      {payload ? (
        <Box data-cy="admin-basic-stats" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 1fr 1fr' }, gap: 2 }}>
          {[payload.previous, payload.current].map((period) => (
            <Box key={period.start} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2, bgcolor: 'common.white' }}>
              <Typography sx={{ fontWeight: 700, mb: 1 }}>{period.start} → {period.end}</Typography>
              <Typography sx={{ fontSize: 32, fontWeight: 800, textAlign: 'center' }}>{period.logins}</Typography>
            </Box>
          ))}
          <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Typography sx={{ fontSize: 32, fontWeight: 800 }}>
              {payload.change_percent === null ? '—' : `${payload.change_percent > 0 ? '+' : ''}${payload.change_percent}%`}
            </Typography>
          </Box>
        </Box>
      ) : null}
    </AdminShell>
  )
}

export function AdminActiveUsersPage() {
  const { user } = useAuth()
  const isSuperuser = Boolean(user?.role?.['may_create-update-delete_system-items'])
  const [joined, setJoined] = useState('')
  const [count, setCount] = useState(0)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isSuperuser) return
    void getAdminActiveUsers()
      .then((payload) => {
        setJoined(payload.joined)
        setCount(payload.count)
      })
      .catch(() => setError('Could not load active users.'))
  }, [isSuperuser])

  return (
    <AdminShell title="Active Users">
      {error ? <Alert severity="error">{error}</Alert> : null}
      <Typography sx={{ mb: 1 }}>{count} active users</Typography>
      <AppTextField dataCy="admin-active-users" multiline minRows={8} value={joined} slotProps={{ htmlInput: { readOnly: true } }} />
    </AdminShell>
  )
}

export function AdminConstraintsPage() {
  const { user } = useAuth()
  const isSuperuser = Boolean(user?.role?.['may_create-update-delete_system-items'])
  const [table, setTable] = useState('jurisdictions')
  const [id, setId] = useState('')
  const [rows, setRows] = useState<Array<{ table: string; id: number; label: string; column: string }>>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    setError('')
    try {
      const payload = await getAdminReferencingConstraints(table, id ? Number(id) : undefined)
      setRows(payload.references)
    } catch {
      setError('Could not check referencing constraints.')
    }
  }, [id, table])

  return (
    <AdminShell title="Referencing Constraints">
      <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
        <AppTextField dataCy="admin-constraints-table" label="Table" value={table} onChange={(event) => setTable(event.target.value)} />
        <AppTextField dataCy="admin-constraints-id" label="ID" value={id} onChange={(event) => setId(event.target.value)} />
        <AppButton data-cy="admin-constraints-check" onClick={() => void load()} disabled={!isSuperuser}>Check</AppButton>
      </Box>
      {error ? <Alert severity="error">{error}</Alert> : null}
      {rows.map((row) => (
        <Typography key={`${row.table}-${row.id}-${row.column}`} sx={{ fontSize: 14 }}>
          {row.table} #{row.id} {row.label} ({row.column})
        </Typography>
      ))}
    </AdminShell>
  )
}

export function AdminFindAttachmentPage() {
  const { user } = useAuth()
  const isSuperuser = Boolean(user?.role?.['may_create-update-delete_system-items'])
  const [query, setQuery] = useState('')
  const [files, setFiles] = useState<Array<{ name: string; path: string; size: number }>>([])
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    setError('')
    try {
      const payload = await findAdminAttachments(query)
      setFiles(payload.files)
      setSearched(true)
    } catch {
      setError('Could not search attachments.')
    }
  }

  return (
    <AdminShell title="Find Attachment">
      <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
        <AppTextField dataCy="admin-find-attachment-query" label="File name" value={query} onChange={(event) => setQuery(event.target.value)} />
        <AppButton data-cy="admin-find-attachment-submit" onClick={() => void load()} disabled={!isSuperuser}>Find</AppButton>
      </Box>
      {error ? <Alert severity="error">{error}</Alert> : null}
      {searched && files.length === 0 ? (
        <Typography color="text.secondary">No matching attachment files.</Typography>
      ) : null}
      {files.map((file) => (
        <Typography key={file.path} sx={{ fontSize: 13, fontFamily: 'monospace' }}>
          {file.name} ({file.size} B)
        </Typography>
      ))}
    </AdminShell>
  )
}
