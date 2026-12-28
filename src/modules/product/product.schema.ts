import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { timestamps } from "~/src/integrations/drizzle-orm/drizzle.columns"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import { PRODUCT } from "~/src/modules/product/product.constants"

export const product = sqliteTable(
  "product",
  {
    billingCycle: text("billing_cycle", { length: PRODUCT.BILLING_CYCLE_MAX_LENGTH }),
    currency: text("currency", { length: ZOD_FIELDS.CURRENCY_CODE_LENGTH }).notNull().default(DEFAULT_CURRENCY.CODE),
    description: text("description").notNull().default(""),
    id: text("id").primaryKey(),
    name: text("name", { length: PRODUCT.NAME_MAX_LENGTH }).notNull(),
    priceCents: integer("price_cents").notNull().default(0),
    status: text("status", { enum: PRODUCT.STATUSES }).notNull().default(PRODUCT.STATUS.DRAFT),
    type: text("type", { enum: PRODUCT.TYPES }).notNull().default(PRODUCT.TYPE.ONE_TIME),
    ...timestamps(),
  },
  (table) => [index("product_createdAt_idx").on(table.createdAt)],
)
