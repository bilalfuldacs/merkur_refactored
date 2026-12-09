import type { ReactNode } from 'react'
import Box from '@mui/material/Box'
import { AppFooter } from './AppFooter'
import { LanguageSwitcher } from './LanguageSwitcher'
import { PageBackground } from './PageBackground'

export type AuthShellProps = {
  children: ReactNode
  /** Hide the global footer (e.g. when branding footer is inlined on the login left column). */
  hideFooter?: boolean
}

export function AuthShell({ children, hideFooter = false }: AuthShellProps) {
  return (
    <PageBackground>
      <Box
        component="header"
        sx={{
          position: 'absolute',
          top: 0,
          right: 0,
          zIndex: 2,
          pl: 'max(12px, env(safe-area-inset-left, 0px))',
          pr: 'max(12px, env(safe-area-inset-right, 0px))',
          pt: 'max(10px, env(safe-area-inset-top, 0px))',
        }}
      >
        <LanguageSwitcher tone="light" />
      </Box>
      <Box
        component="main"
        sx={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          py: { xs: 4, md: 6 },
        }}
      >
        {children}
      </Box>
      {hideFooter ? null : <AppFooter />}
    </PageBackground>
  )
}
