import type { TableColumn, TableViewSchema } from '@/tableView'
import { emptyDraft } from './tableRecordDraft'

/** One localStorage entry; each table keeps its own draft object. */
const REGISTRY_KEY = 'merkur.createForm.drafts'
const LEGACY_PREFIX = 'merkur.createForm.draft.'

type CreateDraftRegistry = Record<string, Record<string, unknown>>

function isEmptyValue(value: unknown): boolean {
  if (value === null || value === undefined || value === '') {
    return true
  }
  if (Array.isArray(value)) {
    return value.length === 0
  }
  return false
}

/** True when the draft differs from a blank create form for this table. */
export function createDraftHasContent(
  table: string,
  columns: TableColumn[],
  draft: Record<string, unknown>,
): boolean {
  const blank = emptyDraft(columns, table)
  for (const column of columns) {
    const key = column.key
    if (key === 'ID') {
      continue
    }
    const value = draft[key]
    const blankValue = blank[key]
    if (JSON.stringify(value ?? null) !== JSON.stringify(blankValue ?? null)) {
      if (isEmptyValue(value) && isEmptyValue(blankValue)) {
        continue
      }
      return true
    }
  }
  return false
}

function readRegistry(): CreateDraftRegistry {
  try {
    const raw = window.localStorage.getItem(REGISTRY_KEY)
    if (!raw) {
      return {}
    }
    const parsed = JSON.parse(raw) as CreateDraftRegistry
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return {}
    }
    return parsed
  } catch {
    return {}
  }
}

function writeRegistry(registry: CreateDraftRegistry): void {
  try {
    const keys = Object.keys(registry)
    if (keys.length === 0) {
      window.localStorage.removeItem(REGISTRY_KEY)
      return
    }
    window.localStorage.setItem(REGISTRY_KEY, JSON.stringify(registry))
  } catch {
    // Ignore quota / private-mode failures.
  }
}

function readLegacyDraft(table: string): Record<string, unknown> | null {
  try {
    const raw = window.localStorage.getItem(`${LEGACY_PREFIX}${table}`)
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null
    }
    return parsed
  } catch {
    return null
  }
}

function clearLegacyDraft(table: string): void {
  try {
    window.localStorage.removeItem(`${LEGACY_PREFIX}${table}`)
  } catch {
    // Ignore storage failures.
  }
}

function sanitizeDraft(
  schema: TableViewSchema,
  draft: Record<string, unknown>,
): Record<string, unknown> {
  const allowed = new Set(schema.columns.map((column) => column.key))
  const next: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(draft)) {
    if (allowed.has(key) && key !== 'ID') {
      next[key] = value
    }
  }
  return next
}

export function readCreateFormDraft(
  table: string,
  schema: TableViewSchema,
): Record<string, unknown> | null {
  try {
    const registry = readRegistry()
    let stored = registry[table] ?? null

    // Migrate older per-key drafts into the shared registry once.
    if (!stored) {
      const legacy = readLegacyDraft(table)
      if (legacy) {
        stored = legacy
        registry[table] = sanitizeDraft(schema, legacy)
        writeRegistry(registry)
        clearLegacyDraft(table)
      }
    }

    if (!stored) {
      return null
    }

    const next = sanitizeDraft(schema, stored)
    if (!createDraftHasContent(table, schema.columns, next)) {
      return null
    }

    return next
  } catch {
    return null
  }
}

export function writeCreateFormDraft(
  table: string,
  schema: TableViewSchema,
  draft: Record<string, unknown>,
  options?: { allowClear?: boolean },
): void {
  try {
    const registry = readRegistry()

    if (!createDraftHasContent(table, schema.columns, draft)) {
      // Never wipe another table. Only clear this table when explicitly allowed
      // (after the form has finished hydrating), so load races cannot delete drafts.
      if (options?.allowClear && registry[table]) {
        delete registry[table]
        writeRegistry(registry)
      }
      clearLegacyDraft(table)
      return
    }

    registry[table] = sanitizeDraft(schema, draft)
    writeRegistry(registry)
    clearLegacyDraft(table)
  } catch {
    // Ignore quota / private-mode failures.
  }
}

export function clearCreateFormDraft(table: string): void {
  try {
    const registry = readRegistry()
    if (registry[table]) {
      delete registry[table]
      writeRegistry(registry)
    }
    clearLegacyDraft(table)
  } catch {
    // Ignore storage failures.
  }
}

export function hasCreateFormDraft(table: string, schema: TableViewSchema): boolean {
  return readCreateFormDraft(table, schema) !== null
}
