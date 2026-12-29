const STORAGE_PREFIX = 'merkur.marketReport.sectionOwners.'

export type SectionOwnerMap = Record<string, number>

function storageKey(jurisdictionId: number): string {
  return `${STORAGE_PREFIX}${jurisdictionId}`
}

export function readSectionOwners(jurisdictionId: number): SectionOwnerMap {
  try {
    const raw = window.localStorage.getItem(storageKey(jurisdictionId))
    if (!raw) {
      return {}
    }
    const parsed = JSON.parse(raw) as SectionOwnerMap
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    const next: SectionOwnerMap = {}
    for (const [sectionId, personId] of Object.entries(parsed)) {
      if (typeof personId === 'number' && Number.isInteger(personId) && personId > 0) {
        next[sectionId] = personId
      }
    }
    return next
  } catch {
    return {}
  }
}

export function writeSectionOwners(jurisdictionId: number, owners: SectionOwnerMap): void {
  try {
    if (Object.keys(owners).length === 0) {
      window.localStorage.removeItem(storageKey(jurisdictionId))
      return
    }
    window.localStorage.setItem(storageKey(jurisdictionId), JSON.stringify(owners))
  } catch {
    // Ignore quota / private-mode failures.
  }
}
