export function appBasePath(): string {
  return import.meta.env.BASE_URL.replace(/\/$/, '')
}

/**
 * Production Apache does not rewrite pretty URLs like /merkur_beta/login.
 * Pages must go through /merkur_beta/index.php/... which the server already serves.
 */
export function routerBasename(): string | undefined {
  const base = appBasePath()
  if (!base) {
    return undefined
  }
  if (import.meta.env.PROD) {
    return `${base}/index.php`
  }
  return base
}
