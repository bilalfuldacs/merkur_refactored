import { Fragment } from 'react'
import Typography from '@mui/material/Typography'
import type { RelationLookupOption } from '@/api'
import type { TableColumn, TableViewSchema } from '@/tableView'
import { TableRecordField } from './TableRecordField'

export function FormColumnList({
  table,
  schema,
  columns,
  row,
  draft,
  lookups,
  creating,
  onChange,
  onOpenRelated,
}: {
  table: string
  schema: TableViewSchema
  columns: TableColumn[]
  row: Record<string, unknown>
  draft: Record<string, unknown>
  lookups: Record<string, RelationLookupOption[]>
  creating: boolean
  onChange: (key: string, value: unknown) => void
  onOpenRelated?: (table: string, id: number) => void
}) {
  let lastSection = ''

  return (
    <>
      {columns.map((column) => {
        const heading = column.sectionTitle && column.sectionTitle !== lastSection ? column.sectionTitle : null
        if (column.sectionTitle) {
          lastSection = column.sectionTitle
        }

        return (
          <Fragment key={column.key}>
            {heading ? (
              <Typography sx={{ fontWeight: 800, fontSize: 16, mt: 2, mb: 1, color: 'secondary.main' }}>
                {heading}
              </Typography>
            ) : null}
            <TableRecordField
              table={table}
              column={column}
              row={row}
              value={draft[column.key]}
              lookups={lookups[column.key] ?? []}
              canEdit={schema.canEdit}
              creating={creating}
              onChange={onChange}
              onOpenRelated={onOpenRelated}
            />
          </Fragment>
        )
      })}
    </>
  )
}
