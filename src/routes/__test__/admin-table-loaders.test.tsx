import { defaultStringifySearch } from "@tanstack/react-router"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"
import { getCoursesPageQuery } from "~/src/modules/course/use-cases/get-courses"
import { getNewsletterIssuesPageQuery } from "~/src/modules/newsletter-issue/use-cases/get-newsletter-issues"
import { listNewsletterSubscribersPageQuery } from "~/src/modules/newsletter-subscriber/use-cases/list-newsletter-subscribers"
import { getCustomersPageQuery } from "~/src/modules/order/use-cases/get-customers"
import { getOrdersPageQuery } from "~/src/modules/order/use-cases/get-orders"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"

import { openPage } from "~/src/lib/testing/lib/page"

import { COURSE_GRID_ID } from "~/src/presentation/components/custom/admin/courses/course-columns"
import { NEWSLETTER_ISSUE_GRID_ID } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-columns"
import { NEWSLETTER_SUBSCRIBER_GRID_ID } from "~/src/presentation/components/custom/admin/newsletter/newsletter-subscriber-columns"
import { CUSTOMER_GRID_ID } from "~/src/presentation/components/custom/admin/payments/customer-columns"
import { ORDER_GRID_ID } from "~/src/presentation/components/custom/admin/payments/order-columns"
import { AUDIT_LOG_GRID_ID } from "~/src/presentation/components/custom/admin/users/audit-log-columns"
import { USER_GRID_ID } from "~/src/presentation/components/custom/admin/users/user-columns"

import { ROUTES } from "~/src/routes"

const account = { role: AUTH.ROLE.ADMIN }
const pagination = { pageIndex: 1, pageSize: PAGINATION.PAGE_SIZE.LARGE }
const request = { ...pagination, search: "ada" }

describe("the loaders of the admin tables", () => {
  it.each([
    { id: COURSE_GRID_ID, path: ROUTES.ADMIN.COURSES.INDEX, query: getCoursesPageQuery(request) },
    { id: NEWSLETTER_SUBSCRIBER_GRID_ID, path: ROUTES.ADMIN.NEWSLETTER.INDEX, query: listNewsletterSubscribersPageQuery(request) },
    { id: NEWSLETTER_ISSUE_GRID_ID, path: ROUTES.ADMIN.NEWSLETTER.ISSUES, query: getNewsletterIssuesPageQuery(request) },
    { id: ORDER_GRID_ID, path: ROUTES.ADMIN.ORDERS.INDEX, query: getOrdersPageQuery(request) },
    { id: USER_GRID_ID, path: ROUTES.ADMIN.USERS.ALL, query: getUsersPageQuery(request) },
    { id: AUDIT_LOG_GRID_ID, path: ROUTES.ADMIN.USERS.AUDIT_LOG, query: getAuditLogPageQuery(request) },
    { id: CUSTOMER_GRID_ID, path: ROUTES.ADMIN.USERS.CUSTOMERS, query: getCustomersPageQuery(request) },
  ])("read the rows that the address of $path asks for", async ({ id, path, query: { queryKey } }) => {
    const address = defaultStringifySearch({ tables: { [id]: { globalFilter: "ada", pagination } } })
    const router = await openPage({ account, path: `${path}${address}` })

    expect(router.options.context.queryClient.getQueryState(queryKey)).toHaveProperty("status", "success")
  })
})
