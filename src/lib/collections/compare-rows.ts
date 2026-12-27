import { deepEqual } from "@tanstack/react-router"

const CHANGE = {
  CREATE: "create",
  UNCHANGED: "unchanged",
  UPDATE: "update",
} as const

const changeOf = ({ fields, row }: { readonly fields: object; readonly row: object | undefined }) => {
  if (row) {
    const values = new Map(Object.entries(row))
    const matches = Object.entries(fields).every(([key, value]) => deepEqual(values.get(key), value))

    return matches ? CHANGE.UNCHANGED : CHANGE.UPDATE
  }

  return CHANGE.CREATE
}

export const compareRows = <TRow extends { readonly id: string }, TWanted extends { readonly fields: object; readonly id: string }>({
  removeMissing,
  rows,
  wanted,
}: {
  readonly removeMissing: boolean
  readonly rows: readonly TRow[]
  readonly wanted: readonly TWanted[]
}) => {
  const rowsById = new Map(rows.map((row) => [row.id, row]))
  const wantedIds = new Set(wanted.map(({ id }) => id))
  const missing = rows.filter(({ id }) => !wantedIds.has(id))

  const {
    create = [],
    unchanged = [],
    update = [],
  } = Object.groupBy(wanted, ({ fields, id }) => changeOf({ fields, row: rowsById.get(id) }))

  return {
    create,
    keep: removeMissing ? [] : missing,
    matched: rows.filter(({ id }) => wantedIds.has(id)),
    remove: removeMissing ? missing : [],
    unchanged,
    update,
  }
}
