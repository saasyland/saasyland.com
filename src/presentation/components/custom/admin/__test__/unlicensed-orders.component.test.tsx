import { screen, within } from "@testing-library/react"
import { createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import type { License } from "~/src/modules/license/license.types"
import { unlicensedOrdersQuery } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UnlicensedOrders } from "~/src/presentation/components/custom/admin/license/unlicensed-orders"

import authDatesMessages from "~/messages/en-US/auth.dates.json"
import dashboardMessages from "~/messages/en-US/dashboard.license.json"

const labels = dashboardMessages.unlicensedOrders
const PLACED_AT = new Date("2026-11-16T09:30:00.000Z")

const dates = createTranslator({ formats: I18N.FORMATS, locale: "en-US", messages: authDatesMessages, timeZone: I18N.DEFAULT_TIMEZONE })

const unlicensedOrder = (overrides: Partial<License["unlicensedOrder"]> = {}): License["unlicensedOrder"] => ({
  amount: 719.2,
  currency: "EUR",
  customerId: "cus_unmatched",
  id: "ord_unmatched",
  placedAt: PLACED_AT,
  polarUrl: "https://sandbox.polar.sh/dashboard/saasyland/sales/ord_unmatched",
  ...overrides,
})

const renderPanel = ({
  role = ROLE_CODES.ADMIN,
  rows,
}: {
  readonly role?: string
  readonly rows: readonly License["unlicensedOrder"][]
}) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role }))
  queryClient.setQueryData(unlicensedOrdersQuery.queryKey, { rows: [...rows] })

  return renderAdmin({ queryClient, ui: <UnlicensedOrders /> })
}

describe("paid orders without a licence", () => {
  it("lists each order with its date, Polar customer, amount and menu, and links it to Polar in a new tab", async () => {
    renderPanel({ rows: [unlicensedOrder()] })

    expect(await screen.findByRole("heading", { level: 2, name: labels.title })).toBeVisible()

    const [order] = within(screen.getByRole("list", { name: labels.title })).getAllByRole("listitem")
    if (!order) {
      throw new Error("The panel lists no order")
    }

    const link = within(order).getByRole("link", { name: "Open order ord_unmatched in Polar" })
    expect(link).toHaveAttribute("href", "https://sandbox.polar.sh/dashboard/saasyland/sales/ord_unmatched")
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAttribute("rel", "noreferrer")
    expect(link).toHaveTextContent("ord_unmatched")
    expect(order).toHaveTextContent(dates("dateTime", { value: PLACED_AT }))
    expect(order).toHaveTextContent("cus_unmatched")
    expect(order).toHaveTextContent("€719.20")
    expect(within(order).getByRole("button", { name: labels.assign.menu.replace("{order}", "ord_unmatched") })).toBeVisible()
    expect(screen.queryByText(labels.empty)).not.toBeInTheDocument()
  })

  it("offers no assignment to a role that may not assign licences", async () => {
    renderPanel({ role: ROLE_CODES.EDITOR, rows: [unlicensedOrder()] })

    expect(await screen.findByRole("link", { name: "Open order ord_unmatched in Polar" })).toBeVisible()
    expect(screen.queryByRole("button")).toBeNull()
  })

  it("says every paid licence order has its licence when there is none to list", async () => {
    renderPanel({ rows: [] })

    expect(await screen.findByText(labels.empty)).toBeVisible()
    expect(screen.queryByRole("listitem")).toBeNull()
  })
})
