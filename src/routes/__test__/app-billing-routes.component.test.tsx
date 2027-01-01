import { act, screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { ORDER } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { currentOrdersQuery } from "~/src/modules/order/use-cases/get-current-orders"
import { requestCurrentOrderInvoiceMutation } from "~/src/modules/order/use-cases/request-current-order-invoice"
import type { Subscription } from "~/src/modules/subscription/subscription.types"
import { currentSubscriptionsQuery } from "~/src/modules/subscription/use-cases/get-current-subscriptions"

import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import authErrorsMessages from "~/messages/en-US/auth.errors.json"
import errorsMessages from "~/messages/en-US/errors.json"
import messages from "~/messages/en-US/pages.billing.json"
import plMessages from "~/messages/pl-PL/pages.billing.json"
import { ROUTES } from "~/src/routes"

const INVOICE_URL = "#invoice"
const PORTAL_URL = "#polar-portal"

const network = vi.hoisted(() => {
  const answer = vi.fn<typeof fetch>()
  vi.stubGlobal("fetch", answer)

  return answer
})

const orderOf = (overrides: Partial<Order["currentOrder"]> = {}): Order["currentOrder"] => ({
  checkoutId: null,
  description: "Starter kit",
  id: "ord_starter",
  invoiceNumber: "SAASY-0001",
  placedAt: new Date("2026-11-19T09:00:00.000Z"),
  refunded: { amount: 0, currency: DEFAULT_CURRENCY.CODE },
  status: POLAR.ORDER_STATUS.PAID,
  total: { amount: 49, currency: DEFAULT_CURRENCY.CODE },
  ...overrides,
})

const subscriptionOf = (overrides: Partial<Subscription["current"]> = {}): Subscription["current"] => ({
  cancelAtPeriodEnd: false,
  currentPeriodEnd: new Date("2026-12-16T10:00:00.000Z"),
  endedAt: null,
  id: "sub_team",
  price: { amount: 19, currency: DEFAULT_CURRENCY.CODE },
  productName: "Team plan",
  recurringInterval: POLAR.RECURRING_INTERVAL.MONTH,
  recurringIntervalCount: 1,
  status: POLAR.SUBSCRIPTION_STATUS.ACTIVE,
  ...overrides,
})

const STARTER = orderOf()

const REFUNDED = orderOf({
  description: "Team kit",
  id: "ord_team",
  invoiceNumber: null,
  placedAt: new Date("2026-10-01T09:00:00.000Z"),
  refunded: { amount: 20, currency: TESTING.CURRENCY.EURO },
  status: POLAR.ORDER_STATUS.PARTIALLY_REFUNDED,
  total: { amount: 99, currency: TESTING.CURRENCY.EURO },
})

const PENDING = orderOf({ description: "Pending kit", id: "ord_pending", status: POLAR.ORDER_STATUS.PENDING })

const renderBilling = ({
  account = {},
  locale = I18N.SUPPORTED_LOCALE.EN_US,
  orders = [STARTER, REFUNDED, PENDING],
  subscriptions = [subscriptionOf()],
}: {
  readonly account?: Auth["sessionUser"]
  readonly locale?: I18n["locale"]
  readonly orders?: Order["currentOrder"][]
  readonly subscriptions?: Subscription["current"][]
} = {}) =>
  renderPage({
    account,
    locale,
    path: ROUTES.APP.BILLING,

    seed: (queryClient) => {
      queryClient.setQueryData(currentOrdersQuery.queryKey, { orders })
      queryClient.setQueryData(currentSubscriptionsQuery.queryKey, { subscriptions })
    },
  })

const itemOf = (name: string): HTMLElement => present(screen.getByText(name).closest("li"))

const requestedPath = (input: RequestInfo | URL): string => new URL(input instanceof Request ? input.url : input.toString()).pathname

beforeEach(() => {
  network.mockReset()
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => {
  globalThis.history.replaceState({}, "", "/")
})

describe("the billing page", () => {
  it("shows its heading at once and holds the history's place with its skeleton while the orders stream", async () => {
    vi.spyOn(currentOrdersQuery, "queryFn").mockReturnValue(Promise.withResolvers<never>().promise)
    await renderPage({
      account: {},
      path: ROUTES.APP.BILLING,

      seed: (queryClient) => {
        queryClient.setQueryData(currentSubscriptionsQuery.queryKey, { subscriptions: [] })
      },
    })

    expect(screen.getByRole("heading", { level: 1, name: messages.metadata.title })).toBeVisible()
    expect(screen.queryByRole("heading", { level: 2, name: messages.orders.title })).toBeNull()
    expect(screen.queryByRole("button", { name: messages.manage })).toBeNull()
    expect(document.querySelector("[data-slot=card] [data-slot=skeleton]")).not.toBeNull()
  })

  it("lists the account's orders with their amount, refund, status and invoice number, newest first", async () => {
    await renderBilling()

    expect(screen.getByRole("heading", { level: 1, name: messages.metadata.title })).toBeVisible()
    expect(screen.getByRole("heading", { level: 2, name: messages.orders.title })).toBeVisible()

    const starter = itemOf(STARTER.description)

    expect(within(starter).getByText("Nov 19, 2026")).toBeVisible()
    expect(within(starter).getByText("SAASY-0001")).toBeVisible()
    expect(within(starter).getByText("$49.00")).toBeVisible()
    expect(within(starter).getByText(messages.orders.status.paid)).toBeVisible()

    const refunded = itemOf(REFUNDED.description)

    expect(within(refunded).getByText("€99.00")).toBeVisible()
    expect(within(refunded).getByText(formattedText({ message: messages.orders.refunded, values: { amount: "€20.00" } }))).toBeVisible()
    expect(within(refunded).getByText(messages.orders.status.partially_refunded)).toBeVisible()
    expect(within(itemOf(PENDING.description)).getByText(messages.orders.status.pending)).toBeVisible()
    expect(screen.queryByText(messages.orders.none)).toBeNull()
  })

  it("offers the invoice of every paid order, under the invoice number or the order ID, and none for a pending order", async () => {
    await renderBilling()

    expect(within(itemOf(STARTER.description)).getByRole("button", { name: "Invoice SAASY-0001" })).toBeEnabled()
    expect(within(itemOf(REFUNDED.description)).getByRole("button", { name: `Invoice ${REFUNDED.id}` })).toBeEnabled()
    expect(within(itemOf(PENDING.description)).queryByRole("button")).toBeNull()
  })

  it("opens the invoice Polar has issued", async () => {
    const request = vi
      .spyOn(requestCurrentOrderInvoiceMutation, "mutationFn")
      .mockResolvedValue({ status: ORDER.INVOICE.STATUS.ISSUED, url: INVOICE_URL })
    const { user } = await renderBilling()

    await user.click(screen.getByRole("button", { name: "Invoice SAASY-0001" }))

    await waitFor(() => {
      expect(globalThis.location.hash).toBe(INVOICE_URL)
    })

    expect(request).toHaveBeenCalledOnce()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it("says so when the invoice cannot be requested", async () => {
    vi.spyOn(requestCurrentOrderInvoiceMutation, "mutationFn").mockRejectedValue(new Error("Polar unavailable"))
    const { user } = await renderBilling()

    await user.click(screen.getByRole("button", { name: "Invoice SAASY-0001" }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.INTERNAL_ERROR)
    })
  })

  it("lists each subscription with its price per interval and when it renews, ends or ended", async () => {
    await renderBilling({
      subscriptions: [
        subscriptionOf(),
        subscriptionOf({
          cancelAtPeriodEnd: true,
          id: "sub_yearly",
          productName: "Yearly plan",
          recurringInterval: POLAR.RECURRING_INTERVAL.YEAR,
        }),
        subscriptionOf({
          endedAt: new Date("2026-05-01T10:00:00.000Z"),
          id: "sub_weekly",
          productName: "Weekly plan",
          recurringInterval: POLAR.RECURRING_INTERVAL.WEEK,
          recurringIntervalCount: 2,
          status: POLAR.SUBSCRIPTION_STATUS.CANCELED,
        }),
        subscriptionOf({ id: "sub_daily", productName: "Daily plan", recurringInterval: POLAR.RECURRING_INTERVAL.DAY }),
      ],
    })

    expect(screen.getByRole("heading", { level: 2, name: messages.subscriptions.title })).toBeVisible()

    const team = itemOf("Team plan")

    expect(within(team).getByText("$19.00 a month")).toBeVisible()
    expect(within(team).getByText("Renews on Dec 16, 2026")).toBeVisible()
    expect(within(team).getByText(messages.subscriptions.status.active)).toBeVisible()

    const yearly = itemOf("Yearly plan")

    expect(within(yearly).getByText("$19.00 a year")).toBeVisible()
    expect(within(yearly).getByText("Ends on Dec 16, 2026")).toBeVisible()

    const weekly = itemOf("Weekly plan")

    expect(within(weekly).getByText("$19.00 every 2 weeks")).toBeVisible()
    expect(within(weekly).getByText("Ended on May 1, 2026")).toBeVisible()
    expect(within(weekly).getByText(messages.subscriptions.status.canceled)).toBeVisible()
    expect(within(itemOf("Daily plan")).getByText("$19.00 a day")).toBeVisible()
  })

  it("leaves the subscriptions out and says nothing was bought for an account without a purchase", async () => {
    await renderBilling({ orders: [], subscriptions: [] })

    expect(screen.getByText(messages.orders.none)).toBeVisible()
    expect(screen.queryByRole("heading", { name: messages.subscriptions.title })).toBeNull()
    expect(screen.queryByRole("button", { name: messages.manage })).toBeNull()
  })

  it("speaks the reader's language", async () => {
    await renderBilling({ locale: I18N.SUPPORTED_LOCALE.PL_PL })

    expect(screen.getByRole("heading", { level: 1, name: plMessages.metadata.title })).toBeVisible()
    expect(screen.getByRole("button", { name: plMessages.manage })).toBeVisible()
  })
})

describe("managing billing in Polar's customer portal", () => {
  it("asks Better Auth for the signed-in account's portal and follows it there", async () => {
    network.mockResolvedValue(Response.json({ redirect: true, url: PORTAL_URL }))
    const { user } = await renderBilling()

    await user.click(screen.getByRole("button", { name: messages.manage }))

    await waitFor(() => {
      expect(globalThis.location.hash).toBe(PORTAL_URL)
    })

    expect(network.mock.calls.map(([input]) => requestedPath(input))).toStrictEqual([ROUTES.API.AUTH.CUSTOMER_PORTAL])
    expect(toast.error).not.toHaveBeenCalled()
  })

  it("keeps the button busy until the portal answers", async () => {
    const answered = Promise.withResolvers<Response>()
    network.mockReturnValue(answered.promise)
    const { user } = await renderBilling()

    await user.click(screen.getByRole("button", { name: messages.manage }))

    expect(screen.getByRole("button", { name: (name) => name.endsWith(messages.manage) })).toBeDisabled()

    await act(async () => {
      answered.resolve(Response.json({ redirect: true, url: PORTAL_URL }))
      await answered.promise
    })
    await waitFor(() => {
      expect(screen.getByRole("button", { name: messages.manage })).toBeEnabled()
    })
  })

  it("says so when Polar cannot open the portal", async () => {
    network.mockResolvedValue(Response.json({ message: "Customer portal creation failed" }, { status: HTTP.STATUS.INTERNAL_SERVER_ERROR }))
    const { user } = await renderBilling()

    await user.click(screen.getByRole("button", { name: messages.manage }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(authErrorsMessages[AUTH.ERROR_MESSAGES.INTERNAL_ERROR])
    })

    expect(globalThis.location.hash).toBe("")
  })

  it("waits for a confirmed email address, which the portal requires", async () => {
    await renderBilling({ account: { emailVerified: false } })

    expect(screen.getByRole("heading", { level: 2, name: messages.orders.title })).toBeVisible()
    expect(screen.queryByRole("button", { name: messages.manage })).toBeNull()
    expect(screen.getByRole("button", { name: "Invoice SAASY-0001" })).toBeEnabled()
  })
})
