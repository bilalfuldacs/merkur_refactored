import Box from '@mui/material/Box'
import { MerkurLogo } from '@/components/brand'
import { HomeColumns, HomeLaunchpad, OnlineNow } from '@/components/home'
import { AppFooter, AppHeader, PageBackground } from '@/components/layout'

export default function HomePage() {
  return (
    <PageBackground sx={{ height: '100vh', overflow: 'hidden' }}>
      <AppHeader variant="brand" />
      <Box
        component="main"
        sx={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: { xs: 'auto', lg: 'hidden' },
          px: { xs: 3, md: 8, lg: 12 },
        }}
      >
        <Box sx={{ flexShrink: 0, pt: { xs: 1.5, md: 2.5 } }}>
          <Box sx={{ textAlign: 'center', mb: { xs: 1.25, md: 1.75 } }}>
            <MerkurLogo
              variant="positive"
              alt="MERKURflow"
              sx={{
                height: 'auto',
                width: { xs: '92%', sm: '80%', md: '60%' },
                maxWidth: 920,
                mx: 'auto',
              }}
            />
          </Box>
          <OnlineNow />
        </Box>
        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            px: { xs: 1, md: 4, lg: 7 },
            pt: { xs: 0.5, md: 0 },
          }}
        >
          <Box sx={{ flexShrink: 0 }}>
            <HomeLaunchpad />
          </Box>
          <HomeColumns />
        </Box>
      </Box>
      <AppFooter />
    </PageBackground>
  )
}
