import { ApiError } from '@/api'
import type { TableColumn, TableViewSchema } from '@/tableView'
import type { TableRow } from '@/api'

export function splitColumns(columns: TableColumn[], collapseItem: string | null, primaryCount: number) {
  const collapseAt = collapseItem ? columns.findIndex((column) => column.key === collapseItem) : -1
  const index = collapseAt >= 0 ? collapseAt : Math.min(primaryCount, columns.length)

  return {
    primary: columns.slice(0, index),
    extra: columns.slice(index),
  }
}

export function toDraft(columns: TableColumn[], record: TableRow): Record<string, unknown> {
  const draft: Record<string, unknown> = {}
  for (const column of columns) {
    if (column.kind === 'tags') {
      draft[column.key] = Array.isArray(record[column.key]) ? record[column.key] : []
      continue
    }
    draft[column.key] = record[column.key] ?? null
  }
  return draft
}

export function emptyDraft(columns: TableColumn[], table?: string): Record<string, unknown> {
  const draft: Record<string, unknown> = {}
  for (const column of columns) {
    if (column.kind === 'boolean') {
      draft[column.key] = false
      continue
    }
    if (column.kind === 'tags') {
      draft[column.key] = []
      continue
    }
    draft[column.key] = null
  }

  // Venues should start active so new sites are usable immediately.
  if (table === 'venues' && columns.some((column) => column.key === 'active')) {
    draft.active = true
  }

  return draft
}

export function createPayload(draft: Record<string, unknown>): Record<string, unknown> {
  const payload: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(draft)) {
    if (key === 'ID' && (value === null || value === '' || value === 0)) {
      continue
    }
    if ((key === 'ID' || key.endsWith('_ID')) && typeof value === 'string' && /^\d+$/.test(value)) {
      payload[key] = Number(value)
      continue
    }
    payload[key] = value
  }
  return payload
}

export function apiErrorMessage(caught: unknown, fallback: string): string {
  if (!(caught instanceof ApiError)) {
    return fallback
  }

  const fieldErrors = Object.values(caught.errors)
    .flat()
    .map((message) => message.trim())
    .filter(Boolean)

  if (fieldErrors.length > 0) {
    return fieldErrors.join(' ')
  }

  return caught.message.trim() || fallback
}

export function visibleCreateColumns(schema: TableViewSchema): TableColumn[] {
  if (!schema.incrementing) {
    return schema.columns
  }
  return schema.columns.filter((column) => column.kind !== 'id' && column.key !== 'ID' && !column.hiddenMutable)
}
