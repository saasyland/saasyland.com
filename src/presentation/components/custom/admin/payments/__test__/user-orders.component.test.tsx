import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { TESTING } from "~/src/modules/_core/constants/testing"
import { userOrdersQuery } from "~/src/modules/order/use-cases/get-user-orders"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"
import {
  PROFILE_USER,
  profileCard,
  renderUserProfile,
} from "~/src/presentation/components/custom/admin/users/__test__/fixtures/user-profile"

import customersMessages from "~/messages/en-US/pages.admin.customers.json"

describe("orders on a profile", () => {
  it("lists the account's orders with links and totals what it paid after refunds per currency", async () => {
    await renderUserProfile((queryClient) => {
      queryClient.setQueryData(userOrdersQuery({ userId: PROFILE_USER.id }).queryKey, {
        orders: [
          {
            description: "Agency",
            id: "ord_agency",
            placedAt: fixtureDate,
            refunded: { amount: 0, currency: TESTING.CURRENCY.EURO },
            status: POLAR.ORDER_STATUS.PAID,
            total: { amount: 719.2, currency: TESTING.CURRENCY.EURO },
          },
        ],
        revenue: [{ amount: 719.2, currency: TESTING.CURRENCY.EURO }],
      })
    })

    const orders = within(profileCard(customersMessages.profile.title))

    expect(orders.getByRole("link", { name: /^Agency/u })).toHaveAttribute("href", "/admin/orders/ord_agency")
    expect(orders.getAllByText("€719.20")).toHaveLength(2)
  })

  it("says when the account has not ordered or paid", async () => {
    await renderUserProfile()

    expect(screen.getByText(customersMessages.profile.none)).toBeVisible()
    expect(screen.getByText(customersMessages.table.noRevenue)).toBeVisible()
  })
})
