import { QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRouteWithContext, createRouter } from "@tanstack/react-router"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { fill } from "~/src/platform/testing/lib/fill"
import { present } from "~/src/platform/testing/lib/present"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { POLAR_REFUND_REASON, POLAR_REFUND_STATUS } from "~/src/integrations/polar/polar.constants"
import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { LOCALE_REWRITE } from "~/src/integrations/use-intl/i18n.utils"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { ORDER_MUTATION_KEYS, ORDER_QUERY_KEYS, ORDER_REFUND_COMMENT_MAX_LENGTH, POLAR_READ } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { getOrderQuery } from "~/src/modules/order/use-cases/get-order"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"
import type { refundOrderMutation } from "~/src/modules/order/use-cases/refund-order"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { Route as OrderRoute } from "~/src/routes/admin.orders.$orderId"

import { adminMessages, adminQueryClient } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { adminNoDisputes, adminOrderDetail, adminPolarOrder } from "~/src/presentation/components/custom/admin/__test__/orders.fixtures"

import errorsMessages from "~/messages/en-US/errors.json"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json"
import type { RouterContext } from "~/src/router"
import { ROUTES } from "~/src/routes"

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/u
type RefundFunction = NonNullable<typeof refundOrderMutation.mutationFn>
const refundMock = vi.hoisted(() => vi.fn<RefundFunction>())

vi.mock(import("~/src/modules/order/use-cases/refund-order"), () => ({
  refundOrderMutation: { mutationFn: refundMock, mutationKey: ORDER_MUTATION_KEYS.REFUND },
}))

const { refund: copy } = ordersMessages.detail

const ORDER = adminOrderDetail()

const renderOrder = async ({
  polar,
  role = ROLE_CODES.ADMIN,
}: {
  readonly polar: Order["polarDetail"]["polar"]
  readonly role?: string
}) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role }))
  queryClient.setQueryData(getOrderQuery({ orderId: ORDER.id }).queryKey, {
    order: ORDER,
    polarUrl: `https://sandbox.polar.sh/dashboard/saasyland/sales/${ORDER.id}`,
  })
  queryClient.setQueryData(orderPolarQuery({ orderId: ORDER.id }).queryKey, { disputes: adminNoDisputes, polar })
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  const root = createRootRouteWithContext<RouterContext>()({ component: Outlet })
  Object.assign(OrderRoute.options, {
    getParentRoute: () => root,
    id: "/admin/orders/$orderId",
    loader: () => ({ locale: "en-US", pathname: `${ROUTES.ADMIN.ORDERS}/${ORDER.id}`, title: ORDER.description }),
    path: "/admin/orders/$orderId",
  })
  const router = createRouter({
    context: { queryClient },
    defaultPendingMinMs: 0,
    history: createMemoryHistory({ initialEntries: [`${ROUTES.ADMIN.ORDERS}/${ORDER.id}`] }),
    rewrite: LOCALE_REWRITE,
    routeTree: root.addChildren([OrderRoute]),
  })
  render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={adminMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())

  return { invalidateQueries, user: userEvent.setup({ delay: null }) }
}

const openRefund = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: copy.open }))

  return screen.findByRole("dialog", { name: copy.title })
}

const requestKeys = () => refundMock.mock.calls.map(([{ idempotencyKey }]) => idempotencyKey)

beforeEach(() => {
  refundMock.mockReset().mockResolvedValue({ amount: { amount: 189, currency: "USD" }, id: "re_1", status: POLAR_REFUND_STATUS.SUCCEEDED })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("refunding an order", () => {
  it("refunds what is left of the order in Polar by default, with the reason and a note, and refreshes the order", async () => {
    const { invalidateQueries, user } = await renderOrder({ polar: adminPolarOrder() })

    const dialog = await openRefund(user)

    expect(within(dialog).getByText(formattedText({ message: copy.description, values: { refundable: "$189.00" } }))).toBeVisible()
    expect(within(dialog).getByLabelText(copy.amount)).toHaveValue("$189.00")

    await user.click(within(dialog).getByRole("button", { name: new RegExp(copy.reason, "u") }))
    await user.click(await screen.findByRole("option", { name: copy.reasons.satisfaction_guarantee }))
    await fill({ field: within(dialog).getByLabelText(copy.comment), text: "Asked by email", user })
    await user.click(within(dialog).getByRole("button", { name: copy.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(formattedText({ message: copy.success, values: { amount: "$189.00" } }))
    })

    expect(refundMock).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        amount: 189,
        comment: "Asked by email",
        orderId: ORDER.id,
        reason: POLAR_REFUND_REASON.SATISFACTION_GUARANTEE,
      }),
      expect.anything(),
    )

    const [refund] = present(refundMock.mock.lastCall)

    expect(refund.idempotencyKey).toMatch(UUID)
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ORDER_QUERY_KEYS.DETAIL })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ORDER_QUERY_KEYS.LIST })

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("names the order's currency in the amount hint and takes an amount typed with its currency sign", async () => {
    const { user } = await renderOrder({ polar: adminPolarOrder() })

    const dialog = await openRefund(user)
    const amount = within(dialog).getByLabelText(copy.amount)

    expect(amount).toHaveAccessibleDescription(formattedText({ message: copy.amountHint, values: { currency: "USD" } }))
    expect(amount).toHaveAttribute("spellcheck", "false")

    await user.clear(amount)
    await fill({ field: amount, text: "$20.50", user })
    await user.click(within(dialog).getByRole("button", { name: copy.confirm }))

    await waitFor(() => {
      expect(refundMock).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ amount: 20.5 }), expect.anything())
    })
  })

  it("refunds part of the order without a note", async () => {
    const { user } = await renderOrder({ polar: adminPolarOrder() })

    const dialog = await openRefund(user)
    await user.clear(within(dialog).getByLabelText(copy.amount))
    await fill({ field: within(dialog).getByLabelText(copy.amount), text: "20.50", user })
    await user.click(within(dialog).getByRole("button", { name: copy.confirm }))

    await waitFor(() => {
      expect(refundMock).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ amount: 20.5, orderId: ORDER.id, reason: POLAR_REFUND_REASON.CUSTOMER_REQUEST }),
        expect.anything(),
      )
    })
  })

  it("refuses an amount above what is left or below zero, and a note that is too long, before asking Polar", async () => {
    const { user } = await renderOrder({ polar: adminPolarOrder() })

    const dialog = await openRefund(user)
    await user.clear(within(dialog).getByLabelText(copy.amount))
    await fill({ field: within(dialog).getByLabelText(copy.amount), text: "500", user })
    await fill({ field: within(dialog).getByLabelText(copy.comment), text: "x".repeat(ORDER_REFUND_COMMENT_MAX_LENGTH + 1), user })
    await user.click(within(dialog).getByRole("button", { name: copy.confirm }))

    await expect(
      within(dialog).findByText(formattedText({ message: copy.validations.amountRange, values: { max: "$189.00" } })),
    ).resolves.toBeVisible()
    expect(
      within(dialog).getByText(
        matchableText({ message: copy.validations.commentTooLong, values: { max: ORDER_REFUND_COMMENT_MAX_LENGTH } }),
      ),
    ).toBeVisible()

    await user.clear(within(dialog).getByLabelText(copy.amount))
    await user.click(within(dialog).getByRole("button", { name: copy.confirm }))

    expect(within(dialog).getByText(formattedText({ message: copy.validations.amountRange, values: { max: "$189.00" } }))).toBeVisible()
    expect(refundMock).not.toHaveBeenCalled()
  })

  it.each([
    { code: ERROR_CODES.VALIDATION, message: copy.refused },
    { code: ERROR_CODES.CONFLICT, message: copy.inProgress },
    { code: ERROR_CODES.INTERNAL_ERROR, message: errorsMessages.codes.INTERNAL_ERROR },
  ])("says why the refund failed with $code, keeps the form open and sends the same request key again", async ({ code, message }) => {
    refundMock.mockRejectedValueOnce(new AppError(code))
    const { user } = await renderOrder({ polar: adminPolarOrder() })

    const dialog = await openRefund(user)
    await user.click(within(dialog).getByRole("button", { name: copy.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(message)
    })

    expect(screen.getByRole("dialog", { name: copy.title })).toBeVisible()

    await user.click(within(dialog).getByRole("button", { name: copy.confirm }))
    await waitFor(() => {
      expect(refundMock).toHaveBeenCalledTimes(2)
    })

    expect(new Set(requestKeys()).size).toBe(1)
  })

  it.each([
    { name: "a fully refunded order", polar: adminPolarOrder({ refundable: { amount: 0, currency: "USD" } }) },
    { name: "an order Polar did not send", polar: { read: POLAR_READ.UNAVAILABLE } as const },
  ])("offers no refund for $name", async ({ polar }) => {
    await renderOrder({ polar })

    expect(screen.queryByRole("button", { name: copy.open })).toBeNull()
  })

  it("offers no refund to a role that may read orders but not refund them", async () => {
    await renderOrder({ polar: adminPolarOrder(), role: ROLE_CODES.EDITOR })

    expect(screen.queryByRole("button", { name: copy.open })).toBeNull()
  })
})

describe("the request key of a refund", () => {
  it("sends one request key when the form is submitted twice before it renders again", async () => {
    refundMock.mockReturnValue(Promise.withResolvers<Awaited<ReturnType<RefundFunction>>>().promise)
    const { user } = await renderOrder({ polar: adminPolarOrder() })

    const amount = within(await openRefund(user)).getByLabelText(copy.amount)
    const submit = async () => {
      await act(async () => {
        fireEvent.submit(amount)
        await Promise.resolve()
      })
    }
    vi.useFakeTimers({ toFake: ["setTimeout"] })
    await submit()
    await submit()

    expect(requestKeys()).toHaveLength(2)
    expect(new Set(requestKeys()).size).toBe(1)
  })

  it("sends a new request key after the dialog was closed and opened again", async () => {
    refundMock.mockRejectedValueOnce(new AppError(ERROR_CODES.INTERNAL_ERROR))
    const { user } = await renderOrder({ polar: adminPolarOrder() })

    const refused = await openRefund(user)
    await user.click(within(refused).getByRole("button", { name: copy.confirm }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledOnce()
    })
    await user.click(within(refused).getByRole("button", { name: copy.cancel }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    const reopened = await openRefund(user)
    await user.click(within(reopened).getByRole("button", { name: copy.confirm }))
    await waitFor(() => {
      expect(requestKeys()).toHaveLength(2)
    })

    expect(new Set(requestKeys()).size).toBe(2)
  })
})
