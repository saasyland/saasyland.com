import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { pagePlan } from "~/src/platform/testing/lib/d1"
import { executeQuery } from "~/src/platform/testing/lib/query"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"
import { getCategoriesPageQuery } from "~/src/modules/category/use-cases/get-categories"
import { getNewsletterIssuesPageQuery } from "~/src/modules/newsletter-issue/use-cases/get-newsletter-issues"
import { listNewsletterSubscribersPageQuery } from "~/src/modules/newsletter-subscriber/use-cases/list-newsletter-subscribers"
import { getCustomersPageQuery } from "~/src/modules/order/use-cases/get-customers"
import { getOrdersPageQuery } from "~/src/modules/order/use-cases/get-orders"
import { getProductsPageQuery } from "~/src/modules/product/use-cases/get-products"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"

const ADMIN_ID = "01900000-0000-7000-8000-0000000000ad"

const INDEX_ORDER_PAGES = [
  { read: () => executeQuery(getAuditLogPageQuery({})), table: "audit_log" },
  { read: () => executeQuery(getCategoriesPageQuery({})), table: "category" },
  { read: () => executeQuery(getNewsletterIssuesPageQuery({})), table: "newsletter_issue" },
  { read: () => executeQuery(listNewsletterSubscribersPageQuery({})), table: "newsletter_subscriber" },
  { read: () => executeQuery(getOrdersPageQuery({})), table: "order" },
  { read: () => executeQuery(getProductsPageQuery({})), table: "product" },
  { read: () => executeQuery(getUsersPageQuery({})), table: "user" },
]

beforeEach(() => {
  vi.spyOn(auth.api, "getSession").mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.ADMIN, userId: ADMIN_ID }))
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("D1 query plans of the paged lists", () => {
  it.each(INDEX_ORDER_PAGES)("reads the first page of $table in index order and sorts none of it whole", async ({ read, table }) => {
    const plan = await pagePlan(read)

    expect(plan[0]).toMatch(new RegExp(`^SCAN ${table} USING (?:COVERING )?INDEX `, "u"))
    expect(plan).not.toContain("USE TEMP B-TREE FOR ORDER BY")
  })

  it("reads every order for a page of customers, because a customer is the aggregate of their orders", async () => {
    await expect(pagePlan(() => executeQuery(getCustomersPageQuery({})))).resolves.toStrictEqual([
      "CO-ROUTINE customers",
      "SCAN order USING INDEX order_customer_id_idx",
      "SCAN customers",
      "SEARCH user USING INDEX sqlite_autoindex_user_1 (id=?) LEFT-JOIN",
      "USE TEMP B-TREE FOR ORDER BY",
    ])
  })
})
