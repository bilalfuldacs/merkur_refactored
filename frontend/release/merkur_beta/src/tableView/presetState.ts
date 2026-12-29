import { cloneViewState } from './state'
import type { TableViewSchema, TableViewState } from './types'

export function stateFromPreset(parameters: string, schema: TableViewSchema): TableViewState {
  const params = new URLSearchParams(parameters.replace(/^p=\d+&?/, ''))
  const next = cloneViewState(schema.defaults)
  const columnKeys = new Set(schema.columns.map((column) => column.key))

  const sortBy = params.get('sc')
  if (sortBy && columnKeys.has(sortBy)) {
    next.sortBy = sortBy
  }
  const sortDir = params.get('sm')
  if (sortDir === 'DESC' || sortDir === 'ASC') {
    next.sortDir = sortDir
  }
  const sortBy2 = params.get('sc2')
  if (sortBy2 !== null) {
    next.sortBy2 = sortBy2 === '' || columnKeys.has(sortBy2) ? sortBy2 : next.sortBy2
  }
  const sortDir2 = params.get('sm2')
  if (sortDir2 === 'DESC' || sortDir2 === 'ASC') {
    next.sortDir2 = sortDir2
  }

  const visible = schema.columns
    .filter((column) => !column.hiddenMutable && params.get(`vc-${column.key}`) === '1')
    .map((column) => column.key)
  if (visible.length > 0) {
    next.visibleColumns = visible
  }

  const perPage = Number(params.get('c') || params.get('per_page') || params.get('pp'))
  if (Number.isFinite(perPage) && perPage > 0) {
    next.perPage = perPage
  }
  const width = params.get('w') || params.get('width')
  if (width === 'w' || width === 's') {
    next.widthMode = width
  }

  return next
}
