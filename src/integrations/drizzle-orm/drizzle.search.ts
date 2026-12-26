import { type SQL, type SQLWrapper, asc, desc, eq, gte, lte, sql } from "drizzle-orm"
import type * as zod from "zod"

import { CURRENCY_CODES } from "~/src/modules/_core/constants/currency"
import { FLAG_FILTER, type FlagFilter } from "~/src/modules/_core/constants/pagination"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import type { dateRangeField, numberRangeField } from "~/src/modules/_core/utils/zod-fields"

type NumberRange = zod.infer<typeof numberRangeField>

const MINOR_UNITS_PER_MAJOR = JSON.stringify(
  Object.fromEntries(CURRENCY_CODES.map((code) => [code, toMinorUnits({ amount: 1, currency: code })])),
)

export const containsText = ({ column, text }: { readonly column: SQLWrapper; readonly text: string }): SQL =>
  sql`instr(lower(${column}), ${text.toLowerCase()}) > 0`

export const anyTranslationContains = ({ column, text }: { readonly column: SQLWrapper; readonly text: string }): SQL =>
  sql`exists (select 1 from json_each(${column}) where instr(lower(json_each.value), ${text.toLowerCase()}) > 0)`

export const anyContains = ({
  columns,
  text = "",
}: {
  readonly columns: readonly SQLWrapper[]
  readonly text: string | undefined
}): SQL[] => {
  if (text === "") {
    return []
  }

  return [
    sql`(${sql.join(
      columns.map((column) => containsText({ column, text })),
      sql` or `,
    )})`,
  ]
}

export const sortedBy = <Id extends string>({
  columns,
  sorting,
}: {
  readonly columns: Readonly<Record<Id, SQLWrapper>>
  readonly sorting: readonly { readonly desc: boolean; readonly id: Id }[]
}): SQL[] => sorting.map((sort) => (sort.desc ? desc : asc)(columns[sort.id]))

export const equalTo = ({ column, value = "" }: { readonly column: SQLWrapper; readonly value: string | undefined }): SQL[] => {
  if (value === "") {
    return []
  }

  return [eq(column, value)]
}

export const oneOf = ({ column, values = [] }: { readonly column: SQLWrapper; readonly values: readonly string[] | undefined }): SQL[] => {
  if (values.length === 0) {
    return []
  }

  return [sql`${column} in (select value from json_each(${JSON.stringify(values)}))`]
}

const atLeast = ({
  bound = Number.NEGATIVE_INFINITY,
  expression,
}: {
  readonly bound: number | undefined
  readonly expression: SQLWrapper
}): SQL[] => {
  if (Number.isFinite(bound)) {
    return [sql`${expression} >= ${bound}`]
  }

  return []
}

const atMost = ({
  bound = Number.POSITIVE_INFINITY,
  expression,
}: {
  readonly bound: number | undefined
  readonly expression: SQLWrapper
}): SQL[] => {
  if (Number.isFinite(bound)) {
    return [sql`${expression} <= ${bound}`]
  }

  return []
}

export const withinDates = ({
  expression,
  range: { from, to } = {},
}: {
  readonly expression: SQLWrapper
  readonly range: zod.infer<typeof dateRangeField> | undefined
}): SQL[] => [...atLeast({ bound: from, expression }), ...atMost({ bound: to, expression })]

export const withinNumbers = ({
  expression,
  range: { max, min } = {},
}: {
  readonly expression: SQLWrapper
  readonly range: NumberRange | undefined
}): SQL[] => [...atLeast({ bound: min, expression }), ...atMost({ bound: max, expression })]

const inMinorUnits = ({ amount, currency }: { readonly amount: number; readonly currency: SQLWrapper }): SQL<number> =>
  sql<number>`round(${amount} * json_extract(${MINOR_UNITS_PER_MAJOR}, '$.' || upper(${currency})))`.mapWith(Number)

export const withinAmounts = ({
  currency,
  minorUnits,
  range: { max = Number.POSITIVE_INFINITY, min = Number.NEGATIVE_INFINITY } = {},
}: {
  readonly currency: SQLWrapper
  readonly minorUnits: SQLWrapper
  readonly range: NumberRange | undefined
}): SQL[] => [
  ...(Number.isFinite(min) ? [gte(minorUnits, inMinorUnits({ amount: min, currency }))] : []),
  ...(Number.isFinite(max) ? [lte(minorUnits, inMinorUnits({ amount: max, currency }))] : []),
]

export const flagIs = ({ column, flag }: { readonly column: SQLWrapper; readonly flag: FlagFilter | undefined }): SQL[] =>
  flag ? [eq(column, flag === FLAG_FILTER.YES)] : []
