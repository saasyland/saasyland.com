import { defaultStringifySearch } from "@tanstack/react-router"
import { screen, waitFor, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"
import type { Table } from "~/src/integrations/tanstack-table/table.types"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"
import { getCoursesPageQuery } from "~/src/modules/course/use-cases/get-courses"
import { getNewsletterIssuesPageQuery } from "~/src/modules/newsletter-issue/use-cases/get-newsletter-issues"
import { listNewsletterSubscribersPageQuery } from "~/src/modules/newsletter-subscriber/use-cases/list-newsletter-subscribers"
import { getCustomersPageQuery } from "~/src/modules/order/use-cases/get-customers"
import { orderFiltersQuery } from "~/src/modules/order/use-cases/get-order-filters"
import { getOrdersPageQuery } from "~/src/modules/order/use-cases/get-orders"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"

import { blogPostsQuery } from "~/src/lib/blog/blog-posts"
import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import { seedAdminQueries } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { BLOG_POST_GRID_ID } from "~/src/presentation/components/custom/admin/blog/blog-post-columns"
import { COURSE_GRID_ID } from "~/src/presentation/components/custom/admin/courses/course-columns"
import { NEWSLETTER_ISSUE_GRID_ID } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-columns"
import { NEWSLETTER_SUBSCRIBER_GRID_ID } from "~/src/presentation/components/custom/admin/newsletter/newsletter-subscriber-columns"
import { CUSTOMER_GRID_ID } from "~/src/presentation/components/custom/admin/payments/customer-columns"
import { ORDER_GRID_ID } from "~/src/presentation/components/custom/admin/payments/order-columns"
import { POLAR_DISCOUNT_GRID_ID } from "~/src/presentation/components/custom/admin/products/polar-discount-columns"
import { POLAR_PRODUCT_GRID_ID } from "~/src/presentation/components/custom/admin/products/polar-product-columns"
import { AUDIT_LOG_GRID_ID } from "~/src/presentation/components/custom/admin/users/audit-log-columns"
import { INVITATION_GRID_ID } from "~/src/presentation/components/custom/admin/users/invitation-columns"
import { USER_GRID_ID } from "~/src/presentation/components/custom/admin/users/user-columns"

import { ROUTES } from "~/src/routes"

const search = "ada"

const NO_ROWS = { pendingVerification: 0, rows: [], total: 0 }

const QUERIES = [
  { data: NO_ROWS, queryKey: getAuditLogPageQuery().queryKey },
  { data: NO_ROWS, queryKey: getCoursesPageQuery().queryKey },
  { data: NO_ROWS, queryKey: getCustomersPageQuery().queryKey },
  { data: NO_ROWS, queryKey: getNewsletterIssuesPageQuery().queryKey },
  { data: NO_ROWS, queryKey: getOrdersPageQuery().queryKey },
  { data: NO_ROWS, queryKey: getUsersPageQuery().queryKey },
  { data: NO_ROWS, queryKey: listNewsletterSubscribersPageQuery().queryKey },
  { data: [], queryKey: blogPostsQuery.queryKey },
  { data: { countries: [], discounts: [], products: [] }, queryKey: orderFiltersQuery.queryKey },
  { data: { discounts: [], outcome: READ_OUTCOME.READY }, queryKey: polarDiscountsQuery.queryKey },
]

const TABLES = [
  { id: AUDIT_LOG_GRID_ID, path: ROUTES.ADMIN.USERS.AUDIT_LOG },
  { id: BLOG_POST_GRID_ID, path: ROUTES.ADMIN.BLOG.INDEX },
  { id: COURSE_GRID_ID, path: ROUTES.ADMIN.COURSES.INDEX },
  { id: CUSTOMER_GRID_ID, path: ROUTES.ADMIN.USERS.CUSTOMERS },
  { id: INVITATION_GRID_ID, path: ROUTES.ADMIN.USERS.INVITATIONS },
  { id: NEWSLETTER_ISSUE_GRID_ID, path: ROUTES.ADMIN.NEWSLETTER.ISSUES },
  { id: NEWSLETTER_SUBSCRIBER_GRID_ID, path: ROUTES.ADMIN.NEWSLETTER.INDEX },
  { id: ORDER_GRID_ID, path: ROUTES.ADMIN.ORDERS.INDEX },
  { id: POLAR_DISCOUNT_GRID_ID, path: ROUTES.ADMIN.DISCOUNTS },
  { id: POLAR_PRODUCT_GRID_ID, path: ROUTES.ADMIN.PRODUCTS },
  { id: USER_GRID_ID, path: ROUTES.ADMIN.USERS.ALL },
]

const addressOf = ({ id, view }: { readonly id: string; readonly view: Table["view"] }): string =>
  defaultStringifySearch({ tables: { [id]: view } })

const openTable = async (path: string) => {
  const page = await renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path,

    seed: (queryClient) => {
      seedAdminQueries(queryClient)
      for (const { data, queryKey } of QUERIES) {
        queryClient.setQueryData(queryKey, data)
      }
    },
  })
  const [grid] = page.container.querySelectorAll<HTMLElement>("[data-slot=data-grid]")

  return { ...page, table: within(present(grid)).getByRole("table") }
}

describe("the view of an admin table", () => {
  it.each(TABLES)("moves into the address at $path without an entry of its own in the history", async ({ id, path }) => {
    const { router, user } = await openTable(path)
    await fill({ field: screen.getByRole("searchbox"), text: search, user })
    await waitFor(() => {
      expect(router.state.location.searchStr).toBe(addressOf({ id, view: { globalFilter: search } }))
    })

    expect(router.history).toHaveLength(1)
  })

  it.each([
    { foundPage: getAuditLogPageQuery({ search }), path: ROUTES.ADMIN.USERS.AUDIT_LOG },
    { foundPage: getCoursesPageQuery({ search }), path: ROUTES.ADMIN.COURSES.INDEX },
    { foundPage: getCustomersPageQuery({ search }), path: ROUTES.ADMIN.USERS.CUSTOMERS },
    { foundPage: getNewsletterIssuesPageQuery({ search }), path: ROUTES.ADMIN.NEWSLETTER.ISSUES },
    { foundPage: getOrdersPageQuery({ search }), path: ROUTES.ADMIN.ORDERS.INDEX },
    { foundPage: getUsersPageQuery({ search }), path: ROUTES.ADMIN.USERS.ALL },
    { foundPage: listNewsletterSubscribersPageQuery({ search }), path: ROUTES.ADMIN.NEWSLETTER.INDEX },
  ])("leaves the table at $path on screen while it waits for the rows from the server", async ({ foundPage: { queryKey }, path }) => {
    const { queryClient, table, user } = await openTable(path)

    expect(table).toHaveAttribute("aria-busy", "false")

    void queryClient.query({ queryFn: () => Promise.withResolvers<never>().promise, queryKey })
    await fill({ field: screen.getByRole("searchbox"), text: search, user })
    await waitFor(() => {
      expect(table).toHaveAttribute("aria-busy", "true")
    })

    expect(table).toBeInTheDocument()
  })

  it.each(TABLES)("is the standard one at $path for a filter and a sorting it does not know", async ({ id, path }) => {
    const { table } = await openTable(
      `${path}${addressOf({ id, view: { columnFilters: [{ id: "password", value: search }], sorting: [{ desc: true, id: "password" }] } })}`,
    )

    expect(table).toHaveAttribute("aria-busy", "false")
    expect(table.querySelector("[aria-sort=descending]")).not.toBeInTheDocument()
  })
})
