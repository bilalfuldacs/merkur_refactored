type UsercentricsUi = {
  showSecondLayer?: () => void
}

type MatomoQueue = {
  push: (args: unknown[]) => void
}

declare global {
  interface Window {
    UC_UI?: UsercentricsUi
    _paq?: MatomoQueue
  }
}

let lastTrackedUrl = ''
let skippedFirstRoute = false

export function openCookieSettings(): void {
  const ui = window.UC_UI
  if (ui?.showSecondLayer) {
    ui.showSecondLayer()
    return
  }

  window.addEventListener(
    'UC_UI_INITIALIZED',
    () => {
      window.UC_UI?.showSecondLayer?.()
    },
    { once: true },
  )
}

/** Matomo already tracks the first page after consent. Track later SPA route changes. */
export function trackMatomoRouteChange(): void {
  if (!skippedFirstRoute) {
    skippedFirstRoute = true
    lastTrackedUrl = window.location.href
    return
  }

  if (!window._paq || typeof window._paq.push !== 'function') {
    return
  }

  const url = window.location.href
  if (url === lastTrackedUrl) {
    return
  }

  lastTrackedUrl = url
  window._paq.push(['setCustomUrl', url])
  window._paq.push(['setDocumentTitle', document.title])
  window._paq.push(['trackPageView'])
}
