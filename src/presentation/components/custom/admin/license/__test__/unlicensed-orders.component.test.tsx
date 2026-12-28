import { screen, within } from "@testing-library/react"
import { createTranslator } from "use-intl"
import { assert, describe, expect, it } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TESTING } from "~/src/modules/_core/constants/testing"
import type { License } from "~/src/modules/license/license.types"
import { unlicensedOrdersQuery } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UnlicensedOrders } from "~/src/presentation/components/custom/admin/license/unlicensed-orders"

import commonMessages from "~/messages/en-US/common.json"
import dashboardMessages from "~/messages/en-US/dashboard.license.json"

const labels = dashboardMessages.unlicensedOrders
const PLACED_AT = new Date("2026-11-16T09:30:00.000Z")

const dates = createTranslator({
  formats: I18N.FORMATS,
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  messages: commonMessages,
  timeZone: I18N.DEFAULT_TIMEZONE,
})

const unlicensedOrder = (overrides: Partial<License["unlicensedOrder"]> = {}): License["unlicensedOrder"] => ({
  amount: 719.2,
  currency: TESTING.CURRENCY.EURO,
  customerId: "cus_unmatched",
  id: "ord_unmatched",
  placedAt: PLACED_AT,
  polarUrl: "https://sandbox.polar.sh/dashboard/saasyland/sales/ord_unmatched",
  ...overrides,
})

const renderPanel = ({
  role = AUTH.ROLE.ADMIN,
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

    await expect(screen.findByRole("heading", { level: 2, name: labels.title })).resolves.toBeVisible()

    const [order] = within(screen.getByRole("list", { name: labels.title })).getAllByRole("listitem")
    assert(order, "The panel lists no order")

    const link = within(order).getByRole("link", { name: "Open order ord_unmatched in Polar" })

    expect(link).toHaveAttribute("href", "https://sandbox.polar.sh/dashboard/saasyland/sales/ord_unmatched")
    expect(link).toHaveAttribute("target", "_blank")
    expect(link).toHaveAttribute("rel", "noreferrer")
    expect(link).toHaveTextContent("ord_unmatched")
    expect(order).toHaveTextContent(dates("dateTime", { value: PLACED_AT }))
    expect(order).toHaveTextContent("cus_unmatched")
    expect(order).toHaveTextContent("€719.20")
    expect(
      within(order).getByRole("button", { name: formattedText({ message: labels.assign.menu, values: { order: "ord_unmatched" } }) }),
    ).toBeVisible()
    expect(screen.queryByText(labels.empty)).not.toBeInTheDocument()
  })

  it("offers no assignment to a role that may not assign licences", async () => {
    renderPanel({ role: AUTH.ROLE.EDITOR, rows: [unlicensedOrder()] })

    await expect(screen.findByRole("link", { name: "Open order ord_unmatched in Polar" })).resolves.toBeVisible()
    expect(screen.queryByRole("button")).toBeNull()
  })

  it("says every paid licence order has its licence when there is none to list", async () => {
    renderPanel({ rows: [] })

    await expect(screen.findByText(labels.empty)).resolves.toBeVisible()
    expect(screen.queryByRole("listitem")).toBeNull()
  })
})
