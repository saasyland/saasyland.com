import { getTableConfig } from "drizzle-orm/sqlite-core"
import { describe, expect, it } from "vite-plus/test"

import { foreignKeysOf } from "~/src/platform/testing/lib/database-schema"

import { order } from "~/src/modules/order/order.schema"

const { columns, indexes } = getTableConfig(order)

describe("order schema", () => {
  it("mirrors Polar's order fields, with only our write times defaulted", () => {
    expect(columns.map((column) => [column.name, column.getSQLType(), column.notNull, column.hasDefault])).toStrictEqual([
      ["billing_country", "text(2)", false, false],
      ["changed_at", "integer", true, false],
      ["checkout_id", "text(64)", false, false],
      ["currency", "text(3)", true, false],
      ["customer_id", "text(64)", true, false],
      ["description", "text", true, false],
      ["discount_amount", "integer", false, false],
      ["discount_code", "text", false, false],
      ["discount_id", "text(64)", false, false],
      ["discount_name", "text", false, false],
      ["id", "text(64)", true, false],
      ["invoice_number", "text", false, false],
      ["net_amount", "integer", false, false],
      ["placed_at", "integer", true, false],
      ["product_id", "text(64)", false, false],
      ["refunded_amount", "integer", true, false],
      ["refunded_tax_amount", "integer", false, false],
      ["status", "text", true, false],
      ["subscription_id", "text(64)", false, false],
      ["subtotal_amount", "integer", false, false],
      ["total_amount", "integer", true, false],
      ["user_id", "text", false, false],
      ["created_at", "integer", true, true],
      ["updated_at", "integer", true, true],
    ])
    expect(columns.filter((column) => column.primary).map((column) => column.name)).toStrictEqual(["id"])
    expect(order.status.enumValues).toStrictEqual(["draft", "pending", "paid", "refunded", "partially_refunded", "void"])
  })

  it("keeps the order and clears its account when the account is deleted", () => {
    expect(foreignKeysOf(order)).toStrictEqual([{ columns: ["user_id"], onDelete: "set null", parent: "user", parentColumns: ["id"] }])
  })

  it("indexes the orders of a customer, an account's orders and every order of a status by when they were placed", () => {
    expect(indexes.map(({ config }) => ({ columns: config.columns, name: config.name, unique: config.unique }))).toStrictEqual([
      { columns: [order.customerId], name: "order_customer_id_idx", unique: false },
      { columns: [order.userId, order.placedAt], name: "order_user_placed_at_idx", unique: false },
      { columns: [order.status, order.placedAt], name: "order_status_placed_at_idx", unique: false },
    ])
  })
})
