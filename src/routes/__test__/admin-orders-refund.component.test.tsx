import { act, fireEvent, screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { AppError } from "~/src/modules/_core/utils/errors"
import { ORDER } from "~/src/modules/order/order.constants"
import { refundOrderMutation } from "~/src/modules/order/use-cases/refund-order"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"

import { renderOrder } from "~/src/presentation/components/custom/admin/payments/__test__/fixtures/order-page"
import { adminOrderDetail, adminPolarOrder } from "~/src/presentation/components/custom/admin/payments/__test__/fixtures/orders"

import errorsMessages from "~/messages/en-US/errors.json"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json"
import { ROUTES } from "~/src/routes"

const UUID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/u

const { refund } = ordersMessages.detail

const PAID_ORDER = adminOrderDetail()

const openRefund = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: refund.open }))

  return screen.findByRole("dialog", { name: refund.title })
}

const requestKeys = () => vi.mocked(present(refundOrderMutation.mutationFn)).mock.calls.map(([{ idempotencyKey }]) => idempotencyKey)

beforeEach(() => {
  vi.spyOn(refundOrderMutation, "mutationFn").mockResolvedValue({
    amount: { amount: 189, currency: DEFAULT_CURRENCY.CODE },
    id: "re_1",
    status: POLAR.REFUND.STATUS.SUCCEEDED,
  })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("refunding an order", () => {
  it("refunds what is left of the order in Polar by default, with the reason and a note, and refreshes the order", async () => {
    const { invalidateQueries, user } = await renderOrder()

    const dialog = await openRefund(user)

    expect(within(dialog).getByText(formattedText({ message: refund.description, values: { refundable: "$189.00" } }))).toBeVisible()
    expect(within(dialog).getByLabelText(refund.amount)).toHaveValue("$189.00")

    await user.click(within(dialog).getByRole("button", { name: new RegExp(refund.reason, "u") }))
    await user.click(await screen.findByRole("option", { name: refund.reasons.satisfaction_guarantee }))
    await fill({ field: within(dialog).getByLabelText(refund.comment), text: "Asked by email", user })
    await user.click(within(dialog).getByRole("button", { name: refund.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(formattedText({ message: refund.success, values: { amount: "$189.00" } }))
    })

    expect(refundOrderMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        amount: 189,
        comment: "Asked by email",
        orderId: PAID_ORDER.id,
        reason: POLAR.REFUND.REASON.SATISFACTION_GUARANTEE,
      }),
      expect.anything(),
    )
    expect(requestKeys()).toStrictEqual([expect.stringMatching(UUID)])
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ORDER.QUERY_KEYS.DETAIL })
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: ORDER.QUERY_KEYS.LIST })

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("names the order's currency in the amount hint and takes an amount typed with its currency sign", async () => {
    const { user } = await renderOrder()

    const dialog = await openRefund(user)
    const amount = within(dialog).getByLabelText(refund.amount)

    expect(amount).toHaveAccessibleDescription(formattedText({ message: refund.amountHint, values: { currency: DEFAULT_CURRENCY.CODE } }))
    expect(amount).toHaveAttribute("spellcheck", "false")

    await user.clear(amount)
    await fill({ field: amount, text: "$20.50", user })
    await user.click(within(dialog).getByRole("button", { name: refund.confirm }))

    await waitFor(() => {
      expect(refundOrderMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ amount: 20.5 }), expect.anything())
    })
  })

  it("refunds part of the order without a note", async () => {
    const { user } = await renderOrder()

    const dialog = await openRefund(user)
    await user.clear(within(dialog).getByLabelText(refund.amount))
    await fill({ field: within(dialog).getByLabelText(refund.amount), text: "20.50", user })
    await user.click(within(dialog).getByRole("button", { name: refund.confirm }))

    await waitFor(() => {
      expect(refundOrderMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ amount: 20.5, orderId: PAID_ORDER.id, reason: POLAR.REFUND.REASON.CUSTOMER_REQUEST }),
        expect.anything(),
      )
    })
  })

  it("refuses an amount above what is left or below zero, and a note that is too long, before asking Polar", async () => {
    const { user } = await renderOrder()

    const dialog = await openRefund(user)
    await user.clear(within(dialog).getByLabelText(refund.amount))
    await fill({ field: within(dialog).getByLabelText(refund.amount), text: "500", user })
    await fill({ field: within(dialog).getByLabelText(refund.comment), text: "x".repeat(ORDER.REFUND.COMMENT_MAX_LENGTH + 1), user })
    await user.click(within(dialog).getByRole("button", { name: refund.confirm }))

    await expect(
      within(dialog).findByText(formattedText({ message: refund.validations.amountRange, values: { refundableAmount: "$189.00" } })),
    ).resolves.toBeVisible()
    expect(
      within(dialog).getByText(
        matchableText({ message: refund.validations.commentTooLong, values: { commentMaxLength: ORDER.REFUND.COMMENT_MAX_LENGTH } }),
      ),
    ).toBeVisible()

    await user.clear(within(dialog).getByLabelText(refund.amount))
    await user.click(within(dialog).getByRole("button", { name: refund.confirm }))

    expect(
      within(dialog).getByText(formattedText({ message: refund.validations.amountRange, values: { refundableAmount: "$189.00" } })),
    ).toBeVisible()
    expect(refundOrderMutation.mutationFn).not.toHaveBeenCalled()
  })

  it.each([
    { message: refund.refused, refusal: ERROR_CODES.VALIDATION_ERROR },
    { message: refund.inProgress, refusal: ERROR_CODES.CONFLICT },
    { message: errorsMessages.codes.INTERNAL_ERROR, refusal: ERROR_CODES.INTERNAL_ERROR },
  ])(
    "says why the refund failed with $refusal.code, keeps the form open and sends the same request key again",
    async ({ message, refusal }) => {
      vi.spyOn(refundOrderMutation, "mutationFn").mockRejectedValue(new AppError(refusal))
      const { user } = await renderOrder()

      const dialog = await openRefund(user)
      await user.click(within(dialog).getByRole("button", { name: refund.confirm }))

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledExactlyOnceWith(message)
      })

      expect(screen.getByRole("dialog", { name: refund.title })).toBeVisible()

      await user.click(within(dialog).getByRole("button", { name: refund.confirm }))
      await waitFor(() => {
        expect(refundOrderMutation.mutationFn).toHaveBeenCalledTimes(2)
      })

      expect(new Set(requestKeys()).size).toBe(1)
    },
  )

  it.each([
    { name: "a fully refunded order", polar: adminPolarOrder({ refundable: { amount: 0, currency: DEFAULT_CURRENCY.CODE } }) },
    { name: "an order Polar did not send", polar: { outcome: READ_OUTCOME.UNAVAILABLE } as const },
  ])("offers no refund for $name", async ({ polar }) => {
    await renderOrder({ polar })

    expect(screen.queryByRole("button", { name: refund.open })).toBeNull()
  })

  it("leaves the order for the dashboard once the admin's role may no longer read orders", async () => {
    const { queryClient, router } = await renderOrder()

    act(() => {
      queryClient.setQueryData(currentSessionQuery.queryKey, createAuthSessionFixture({ role: AUTH.ROLE.EDITOR }))
    })

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: refund.open })).toBeNull()
    })
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.ADMIN.INDEX)
    })
  })
})

describe("the request key of a refund", () => {
  it("sends one request key when the form is submitted twice before it renders again", async () => {
    vi.spyOn(refundOrderMutation, "mutationFn").mockReturnValue(Promise.withResolvers<never>().promise)
    const { user } = await renderOrder()

    const amount = within(await openRefund(user)).getByLabelText(refund.amount)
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
    vi.spyOn(refundOrderMutation, "mutationFn").mockRejectedValue(new AppError(ERROR_CODES.INTERNAL_ERROR))
    const { user } = await renderOrder()

    const refused = await openRefund(user)
    await user.click(within(refused).getByRole("button", { name: refund.confirm }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledOnce()
    })
    await user.click(within(refused).getByRole("button", { name: refund.cancel }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    const reopened = await openRefund(user)
    await user.click(within(reopened).getByRole("button", { name: refund.confirm }))
    await waitFor(() => {
      expect(requestKeys()).toHaveLength(2)
    })

    expect(new Set(requestKeys()).size).toBe(2)
  })
})
