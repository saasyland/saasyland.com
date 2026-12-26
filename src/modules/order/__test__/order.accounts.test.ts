import { describe, expect, it } from "vite-plus/test"

import { customerAccountIds } from "~/src/modules/order/order.accounts"
import type { Order } from "~/src/modules/order/order.types"

const account = (id: string): NonNullable<Order["customerRow"]["user"]> => ({
  createdAt: new Date("2026-01-02T03:04:05Z"),
  email: `${id}@example.com`,
  emailVerified: true,
  id,
  name: id,
})

describe("customerAccountIds", () => {
  it("lists the account of each customer that has one, in row order", () => {
    expect(customerAccountIds([{ user: account("user-b") }, { user: null }, { user: account("user-a") }])).toStrictEqual([
      "user-b",
      "user-a",
    ])
  })

  it("lists nothing when no customer has an account", () => {
    expect(customerAccountIds([{ user: null }])).toStrictEqual([])
  })
})
