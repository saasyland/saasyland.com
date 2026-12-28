import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core"

import { timestamps } from "~/src/integrations/drizzle-orm/drizzle.columns"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import { ORDER } from "~/src/modules/order/order.constants"
import { user } from "~/src/modules/user/user.schema"

export const order = sqliteTable(
  "order",
  {
    billingCountry: text("billing_country", { length: ZOD_FIELDS.COUNTRY_CODE_LENGTH }),
    changedAt: integer("changed_at", { mode: "timestamp_ms" }).notNull(),
    checkoutId: text("checkout_id", { length: POLAR.ID_MAX_LENGTH }),
    currency: text("currency", { length: ZOD_FIELDS.CURRENCY_CODE_LENGTH }).notNull(),
    customerId: text("customer_id", { length: POLAR.ID_MAX_LENGTH }).notNull(),
    description: text("description").notNull(),
    discountAmount: integer("discount_amount"),
    discountCode: text("discount_code"),
    discountId: text("discount_id", { length: POLAR.ID_MAX_LENGTH }),
    discountName: text("discount_name"),
    id: text("id", { length: POLAR.ID_MAX_LENGTH }).primaryKey(),
    invoiceNumber: text("invoice_number"),
    netAmount: integer("net_amount"),
    placedAt: integer("placed_at", { mode: "timestamp_ms" }).notNull(),
    productId: text("product_id", { length: POLAR.ID_MAX_LENGTH }),
    refundedAmount: integer("refunded_amount").notNull(),
    refundedTaxAmount: integer("refunded_tax_amount"),
    status: text("status", { enum: ORDER.STATUSES }).notNull(),
    subscriptionId: text("subscription_id", { length: POLAR.ID_MAX_LENGTH }),
    subtotalAmount: integer("subtotal_amount"),
    totalAmount: integer("total_amount").notNull(),
    userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
    ...timestamps(),
  },
  (table) => [
    index("order_customer_id_idx").on(table.customerId),
    index("order_user_placed_at_idx").on(table.userId, table.placedAt),
    index("order_status_placed_at_idx").on(table.status, table.placedAt),
  ],
)
