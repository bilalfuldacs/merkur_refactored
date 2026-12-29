export function personLabel(person: {
  firstname?: string | null
  lastname?: string | null
  name?: string | null
  initials?: string | null
}): string {
  const full = [person.firstname, person.lastname].filter(Boolean).join(' ')
  return full || person.name || person.initials || 'Unknown'
}

export function marketTitle(market: { name_english?: string | null; name?: string | null; id?: number }): string {
  return market.name_english || market.name || `Market ${market.id ?? ''}`
}

export function niceAgo(value: string | null | undefined): string | null {
  if (!value) {
    return null
  }

  const date = new Date(value.includes('T') ? value : value.replace(' ', 'T'))
  if (Number.isNaN(date.getTime())) {
    return value
  }

  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000))
  if (seconds < 60) {
    return `${seconds}s`
  }
  if (seconds < 3600) {
    return `${Math.round(seconds / 60)}m`
  }
  if (seconds < 86400) {
    return `${Math.round(seconds / 3600)}h`
  }
  if (seconds < 172800) {
    return 'yesterday'
  }
  if (seconds < 604800) {
    return date.toLocaleDateString('en-GB', { weekday: 'long' })
  }
  return date.toISOString().slice(0, 10)
}

export function formatUpdated(value: string | null | undefined): string | null {
  const ago = niceAgo(value)
  return ago ? `Updated ${ago}` : null
}

export function segmentLabel(segment: string | null | undefined): string {
  if (segment === 'land-based') {
    return 'Land-based'
  }
  if (segment === 'online') {
    return 'Online'
  }
  return segment || 'Market'
}

export function peopleCountLabel(count: number): string {
  return count === 1 ? '1 person' : `${count} people`
}

export function marketCountLabel(count: number): string {
  return count === 1 ? '1 market' : `${count} markets`
}
