export function cypressProps(id: string): { 'data-cy': string } {
  return { 'data-cy': id }
}

export function cypressPageId(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '')
  if (trimmed === '' || trimmed === '/') {
    return 'home'
  }
  return trimmed.replace(/^\//, '').replace(/\//g, '-')
}
