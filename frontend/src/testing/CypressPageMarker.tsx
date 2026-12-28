import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { trackMatomoRouteChange } from '@/consent'
import { cypressPageId } from './cypress'

export function CypressPageMarker() {
  const { pathname } = useLocation()

  useEffect(() => {
    const page = cypressPageId(pathname)
    document.body.setAttribute('data-cy-page', page)
    document.body.setAttribute('data-cy', `page-${page}`)
    trackMatomoRouteChange()
    return () => {
      document.body.removeAttribute('data-cy-page')
      document.body.removeAttribute('data-cy')
    }
  }, [pathname])

  return <Outlet />
}
