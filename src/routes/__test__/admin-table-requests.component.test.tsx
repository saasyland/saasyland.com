import type { PropsWithChildren } from "react"

import { QueryClientProvider } from "@tanstack/react-query"
import { renderHook } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { beforeAll, describe, expect, it } from "vite-plus/test"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { useAppTable } from "~/src/integrations/tanstack-table/table.hook"
import type { Table } from "~/src/integrations/tanstack-table/table.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { auditLogZodSchemas } from "~/src/modules/audit-log/audit-log.zod"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { newsletterIssueZodSchemas } from "~/src/modules/newsletter-issue/newsletter-issue.zod"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { orderZodSchemas } from "~/src/modules/order/order.zod"
import { orderFiltersQuery } from "~/src/modules/order/use-cases/get-order-filters"
import { userZodSchemas } from "~/src/modules/user/user.zod"

import { adminMessages, adminQueryClient } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { useCourseColumns } from "~/src/presentation/components/custom/admin/courses/course-columns"
import { useNewsletterIssueColumns } from "~/src/presentation/components/custom/admin/newsletter/newsletter-issue-columns"
import { useNewsletterSubscriberColumns } from "~/src/presentation/components/custom/admin/newsletter/newsletter-subscriber-columns"
import { useCustomerColumns } from "~/src/presentation/components/custom/admin/payments/customer-columns"
import { useOrderColumns } from "~/src/presentation/components/custom/admin/payments/order-columns"
import { useAuditLogColumns } from "~/src/presentation/components/custom/admin/users/audit-log-columns"
import { useUserColumns } from "~/src/presentation/components/custom/admin/users/user-columns"

const queryClient = adminQueryClient()

const wrapper = ({ children }: PropsWithChildren) => (
  <QueryClientProvider client={queryClient}>
    <IntlProvider formats={I18N.FORMATS} locale={I18N.SUPPORTED_LOCALE.EN_US} messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
      {children}
    </IntlProvider>
  </QueryClientProvider>
)

const FILTER_VALUES: Readonly<Record<Table["filter"]["kind"], (options: readonly Table["filterOption"][]) => object | string | undefined>> =
  {
    [TABLE.FILTER.DATE_RANGE]: () => ({ from: 0, to: 1 }),
    [TABLE.FILTER.MULTI_SELECT]: (options) => options.map(({ value }) => value),
    [TABLE.FILTER.NUMBER_RANGE]: () => ({ max: 20, min: 1.5 }),
    [TABLE.FILTER.SELECT]: ([option]) => option?.value,
    [TABLE.FILTER.TEXT]: () => "ada",
  }

const columnsOf = <TData extends Table["row"]>(useColumns: () => Table<TData>["columnDef"][]) => {
  const { result } = renderHook(() => useAppTable({ columns: useColumns(), data: [] }).getAllLeafColumns(), { wrapper })

  return {
    filters: result.current.flatMap(({ columnDef: { meta }, id }) => {
      if (meta?.filter) {
        const { filter } = meta

        return [{ [id]: FILTER_VALUES[filter.kind]("options" in filter ? filter.options : []) }]
      }

      return []
    }),
    sortings: result.current.filter((column) => column.getCanSort()).map(({ id }) => [{ desc: true, id }]),
  }
}

beforeAll(() => {
  queryClient.setQueryData(orderFiltersQuery.queryKey, {
    countries: ["PL"],
    discounts: [{ code: "LAUNCH", id: "dsc_launch", name: "Launch week" }],
    products: [{ id: "prod_agency", name: "Agency" }],
  })
})

describe("the request of an admin table", () => {
  it.each([
    { columns: () => columnsOf(useAuditLogColumns), schema: auditLogZodSchemas.getAuditLog, table: "the audit log" },
    { columns: () => columnsOf(useCourseColumns), schema: courseZodSchemas.getCourses, table: "the courses" },
    { columns: () => columnsOf(useCustomerColumns), schema: orderZodSchemas.getCustomers, table: "the customers" },
    { columns: () => columnsOf(useNewsletterIssueColumns), schema: newsletterIssueZodSchemas.getNewsletterIssues, table: "the issues" },
    {
      columns: () => columnsOf(useNewsletterSubscriberColumns),
      schema: newsletterSubscriberZodSchemas.listNewsletterSubscribers,
      table: "the subscribers",
    },
    { columns: () => columnsOf(useOrderColumns), schema: orderZodSchemas.getOrders, table: "the orders" },
    { columns: () => columnsOf(useUserColumns), schema: userZodSchemas.getUsers, table: "the users" },
  ])("takes every sorting and filter that $table offer", ({ columns, schema }) => {
    const { filters, sortings } = columns()

    expect(sortings.map((sorting) => schema.parse({ sorting }))).toMatchObject(sortings.map((sorting) => ({ sorting })))
    expect(filters.map((value) => schema.parse({ filters: value }))).toMatchObject(filters.map((value) => ({ filters: value })))
  })
})
