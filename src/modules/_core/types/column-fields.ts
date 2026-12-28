import type * as zod from "zod"

export type ColumnFields<Table extends { readonly $inferInsert: object }> = {
  readonly [Column in keyof Table["$inferInsert"]]?: zod.ZodType<Table["$inferInsert"][Column]>
}
