import { useCallback, useEffect, useRef, useState } from 'react'
import { stateFromPreset } from './presetState'
import { cloneViewState, isDefaultView, serverViewKey, viewStatesEqual } from './state'
import type { TableViewSchema, TableViewState } from './types'

const STORAGE_PREFIX = 'merkur.tableView.draft.'

export type TableViewMode = 'default' | 'draft' | `preset-${number}`

function storageKey(table: string): string {
  return `${STORAGE_PREFIX}${table}`
}

function readStoredDraft(table: string, schema: TableViewSchema): TableViewState | null {
  try {
    const raw = window.localStorage.getItem(storageKey(table))
    if (!raw) {
      return null
    }
    const parsed = JSON.parse(raw) as Partial<TableViewState>
    if (!parsed || typeof parsed !== 'object') {
      return null
    }

    const columnKeys = new Set(schema.columns.map((column) => column.key))
    const visibleColumns = Array.isArray(parsed.visibleColumns)
      ? parsed.visibleColumns.filter((key): key is string => typeof key === 'string' && columnKeys.has(key))
      : [...schema.defaults.visibleColumns]

    const next: TableViewState = {
      sortBy: typeof parsed.sortBy === 'string' && columnKeys.has(parsed.sortBy) ? parsed.sortBy : schema.defaults.sortBy,
      sortDir: parsed.sortDir === 'DESC' ? 'DESC' : 'ASC',
      sortBy2:
        typeof parsed.sortBy2 === 'string' && (parsed.sortBy2 === '' || columnKeys.has(parsed.sortBy2))
          ? parsed.sortBy2
          : schema.defaults.sortBy2,
      sortDir2: parsed.sortDir2 === 'DESC' ? 'DESC' : 'ASC',
      perPage: typeof parsed.perPage === 'number' && parsed.perPage > 0 ? parsed.perPage : schema.defaults.perPage,
      widthMode: parsed.widthMode === 'w' ? 'w' : 's',
      visibleColumns: visibleColumns.length > 0 ? visibleColumns : [...schema.defaults.visibleColumns],
    }

    // Ignore storage that is identical to defaults — nothing to restore.
    if (isDefaultView(next, schema)) {
      return null
    }

    return next
  } catch {
    return null
  }
}

function writeStoredDraft(table: string, state: TableViewState): void {
  try {
    window.localStorage.setItem(storageKey(table), JSON.stringify(state))
  } catch {
    // Ignore quota / private-mode failures.
  }
}

function clearStoredDraft(table: string): void {
  try {
    window.localStorage.removeItem(storageKey(table))
  } catch {
    // Ignore storage failures.
  }
}

/**
 * @param table Route table key (stable even while schema is still loading).
 * @param schema Loaded schema for that table, or null while fetching.
 */
export function useTableView(table: string, schema: TableViewSchema | null) {
  const schemaReady = schema !== null && schema.table === table
  const [draft, setDraft] = useState<TableViewState | null>(null)
  const [applied, setApplied] = useState<TableViewState | null>(null)
  const [hasStoredDraft, setHasStoredDraft] = useState(false)
  const [draftRestored, setDraftRestored] = useState(false)
  const [selectedView, setSelectedView] = useState<TableViewMode>('default')
  const hydratedTable = useRef<string | null>(null)

  useEffect(() => {
    hydratedTable.current = null
    setDraft(null)
    setApplied(null)
    setHasStoredDraft(false)
    setDraftRestored(false)
    setSelectedView('default')
  }, [table])

  useEffect(() => {
    if (!schemaReady || !schema || hydratedTable.current === table) {
      return
    }

    const stored = readStoredDraft(table, schema)
    const base = stored ?? cloneViewState(schema.defaults)
    setDraft(cloneViewState(base))
    setApplied(cloneViewState(base))
    setHasStoredDraft(Boolean(stored))
    setDraftRestored(Boolean(stored))
    setSelectedView(stored ? 'draft' : 'default')
    hydratedTable.current = table
  }, [schemaReady, schema, table])

  const persist = useCallback(
    (state: TableViewState) => {
      if (schema && isDefaultView(state, schema)) {
        clearStoredDraft(table)
        setHasStoredDraft(false)
        return
      }
      writeStoredDraft(table, state)
      setHasStoredDraft(true)
    },
    [schema, table],
  )

  const patchDraft = useCallback(
    (patch: Partial<TableViewState>) => {
      setDraft((current) => {
        if (!current) {
          return current
        }

        const next = {
          ...current,
          ...patch,
          visibleColumns: patch.visibleColumns ? [...patch.visibleColumns] : current.visibleColumns,
        }
        persist(next)
        return next
      })
    },
    [persist],
  )

  const apply = useCallback(() => {
    if (!draft) {
      return { serverChanged: false }
    }

    const serverChanged = applied === null || serverViewKey(draft) !== serverViewKey(applied)
    const next = cloneViewState(draft)
    setApplied(next)
    persist(next)
    return { serverChanged }
  }, [applied, draft, persist])

  /** Switch View → Default: use schema defaults, keep stored Draft for later. */
  const useDefaultView = useCallback(() => {
    if (!schema) {
      return
    }
    const next = cloneViewState(schema.defaults)
    setDraft(next)
    setApplied(cloneViewState(next))
    setDraftRestored(false)
    setSelectedView('default')
  }, [schema])

  /** Switch View → Draft: restore the last saved draft for this table. */
  const useStoredDraft = useCallback(() => {
    if (!schema) {
      return
    }
    const stored = readStoredDraft(table, schema)
    if (!stored) {
      return
    }
    setDraft(cloneViewState(stored))
    setApplied(cloneViewState(stored))
    setHasStoredDraft(true)
    setDraftRestored(true)
    setSelectedView('draft')
  }, [schema, table])

  /** Reset button: clear storage and return to defaults. */
  const resetToDefault = useCallback(() => {
    if (!schema) {
      return
    }

    const next = cloneViewState(schema.defaults)
    setDraft(next)
    setApplied(cloneViewState(next))
    clearStoredDraft(table)
    setHasStoredDraft(false)
    setDraftRestored(false)
    setSelectedView('default')
  }, [schema, table])

  const dismissDraftRestored = useCallback(() => {
    setDraftRestored(false)
  }, [])

  const applyPreset = useCallback(
    (presetId: number) => {
      if (!schema) {
        return
      }
      const preset = schema.viewPresets.find((item) => item.id === presetId)
      if (!preset) {
        return
      }
      const next = stateFromPreset(preset.parameters, schema)
      setDraft(cloneViewState(next))
      setApplied(cloneViewState(next))
      setSelectedView(`preset-${presetId}`)
      setDraftRestored(false)
    },
    [schema],
  )

  const isDefaultDraft = schema && draft ? isDefaultView(draft, schema) : true
  const viewMode: TableViewMode = selectedView.startsWith('preset-')
    ? selectedView
    : isDefaultDraft
      ? 'default'
      : selectedView === 'draft'
        ? 'draft'
        : 'draft'
  const hasUnsavedDraft = Boolean(draft && applied && !viewStatesEqual(draft, applied))

  return {
    draft,
    applied,
    patchDraft,
    apply,
    useDefaultView,
    useStoredDraft,
    applyPreset,
    resetToDefault,
    isDefaultDraft,
    hasStoredDraft,
    viewMode,
    hasUnsavedDraft,
    draftRestored,
    dismissDraftRestored,
  }
}
