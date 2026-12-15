import { queryOptions } from "@tanstack/react-query"
import { linkOptions } from "@tanstack/react-router"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { fill } from "~/src/platform/testing/lib/fill"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { AppError, ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { LICENSE_ASSIGNMENT_REFUSAL, LICENSE_MUTATION_KEYS, LICENSE_QUERY_KEYS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import type { assignUnlicensedOrderMutation } from "~/src/modules/license/use-cases/assign-unlicensed-order"
import { unlicensedOrdersQuery } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import type { searchUsers } from "~/src/modules/user/use-cases/search-users"
import { USER_QUERY_KEYS } from "~/src/modules/user/user.constants"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UnlicensedOrders } from "~/src/presentation/components/custom/admin/license/unlicensed-orders"

import dashboardMessages from "~/messages/en-US/dashboard.license.json"
import errorsMessages from "~/messages/en-US/errors.json"

const assignMock = vi.hoisted(() => vi.fn<NonNullable<typeof assignUnlicensedOrderMutation.mutationFn>>())

const ACCOUNTS: Awaited<ReturnType<typeof searchUsers>> = [
  {
    detail: "ada@example.test",
    id: "user-ada",
    link: linkOptions({ params: { userId: "user-ada" }, to: "/admin/users/$userId" }),
    title: "Ada Lovelace",
  },
  {
    detail: "grace@example.test",
    id: "user-grace",
    link: linkOptions({ params: { userId: "user-grace" }, to: "/admin/users/$userId" }),
    title: "Grace Hopper",
  },
]

vi.mock(import("~/src/modules/license/use-cases/assign-unlicensed-order"), () => ({
  assignUnlicensedOrderMutation: { mutationFn: assignMock, mutationKey: LICENSE_MUTATION_KEYS.ASSIGN_ORDER },
}))

vi.mock(import("~/src/modules/user/use-cases/search-users"), () => ({
  searchUsersQuery: ({ text }: { readonly text: string }) =>
    queryOptions({
      queryFn: (): ReturnType<typeof searchUsers> =>
        Promise.resolve(ACCOUNTS.filter(({ title }) => title.toLowerCase().includes(text.toLowerCase()))),
      queryKey: [...USER_QUERY_KEYS.SEARCH, text],
    }),
}))

const { assign: copy } = dashboardMessages.unlicensedOrders

const ORDER: License["unlicensedOrder"] = {
  amount: 719.2,
  currency: "EUR",
  customerId: "cus_unmatched",
  id: "ord_unmatched",
  placedAt: new Date("2026-11-16T09:30:00.000Z"),
  polarUrl: "https://sandbox.polar.sh/dashboard/saasyland/sales/ord_unmatched",
}

const renderPanel = (role: string = ROLE_CODES.ADMIN) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ role }))
  queryClient.setQueryData(unlicensedOrdersQuery.queryKey, { rows: [ORDER] })
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  renderAdmin(<UnlicensedOrders />, { queryClient })
  return { invalidateQueries, user: userEvent.setup({ delay: null }) }
}

const openAssign = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  await user.click(await screen.findByRole("button", { name: formattedText(copy.menu, { order: ORDER.id }) }))
  await user.click(await screen.findByRole("menuitem", { name: copy.open }))
  return screen.findByRole("dialog", { name: copy.title })
}

const chooseAccount = async (user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, name: string): Promise<void> => {
  await fill(user, within(dialog).getByRole("combobox", { name: copy.account }), name.slice(0, 3))
  await user.click(await screen.findByRole("option", { name: new RegExp(name, "u") }))
}

beforeEach(() => {
  assignMock.mockReset().mockResolvedValue({ account: { email: "ada@example.test", name: "Ada Lovelace" } })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("assigning a paid order without a licence", () => {
  it("assigns the order to the account the admin picks, refreshes the licences and closes", async () => {
    const { invalidateQueries, user } = renderPanel()

    const dialog = await openAssign(user)
    expect(within(dialog).getByText(formattedText(copy.description, { order: ORDER.id }))).toBeVisible()
    await chooseAccount(user, dialog, "Ada Lovelace")
    await user.click(within(dialog).getByRole("button", { name: copy.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        formattedText(copy.success, { email: "ada@example.test", name: "Ada Lovelace" }),
      )
    })
    expect(assignMock).toHaveBeenCalledExactlyOnceWith({ orderId: ORDER.id, userId: "user-ada" }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: LICENSE_QUERY_KEYS.ALL })
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("lists the accounts that match the search with their email, and says when none does", async () => {
    const { user } = renderPanel()

    const dialog = await openAssign(user)
    await fill(user, within(dialog).getByRole("combobox", { name: copy.account }), "Grace")
    expect(await screen.findByRole("option", { name: /Grace Hopper/u })).toHaveTextContent("grace@example.test")
    await user.clear(within(dialog).getByRole("combobox", { name: copy.account }))
    await fill(user, within(dialog).getByRole("combobox", { name: copy.account }), "Nobody")

    expect(await screen.findByText(copy.empty)).toBeVisible()
  })

  it("asks for an account before it assigns anything", async () => {
    const { user } = renderPanel()

    const dialog = await openAssign(user)
    await user.click(within(dialog).getByRole("button", { name: copy.confirm }))

    expect(await within(dialog).findByText(copy.validations.accountRequired)).toBeVisible()
    expect(assignMock).not.toHaveBeenCalled()
  })

  it("forgets the chosen account once the admin clears the field", async () => {
    const { user } = renderPanel()

    const dialog = await openAssign(user)
    await chooseAccount(user, dialog, "Ada Lovelace")
    await user.clear(within(dialog).getByRole("combobox", { name: copy.account }))
    await user.tab()
    await user.click(within(dialog).getByRole("button", { name: copy.confirm }))

    expect(await within(dialog).findByText(copy.validations.accountRequired)).toBeVisible()
    expect(assignMock).not.toHaveBeenCalled()
  })

  it.each([LICENSE_ASSIGNMENT_REFUSAL.ACCOUNT_LICENSED, LICENSE_ASSIGNMENT_REFUSAL.CUSTOMER_LINKED])(
    "explains why the order was not assigned when the server refuses with %s, and stays open",
    async (refused) => {
      assignMock.mockResolvedValue({ refused })
      const { invalidateQueries, user } = renderPanel()

      const dialog = await openAssign(user)
      await chooseAccount(user, dialog, "Grace Hopper")
      await user.click(within(dialog).getByRole("button", { name: copy.confirm }))

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledExactlyOnceWith(copy.refused[refused])
      })
      expect(invalidateQueries).not.toHaveBeenCalled()
      expect(screen.getByRole("dialog", { name: copy.title })).toBeVisible()
    },
  )

  it("shows the error when the assignment fails", async () => {
    assignMock.mockRejectedValue(new AppError(ERROR_CODES.CONFLICT))
    const { user } = renderPanel()

    const dialog = await openAssign(user)
    await chooseAccount(user, dialog, "Ada Lovelace")
    await user.click(within(dialog).getByRole("button", { name: copy.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.CONFLICT)
    })
  })

  it("offers no order menu to a role that may not assign licences", async () => {
    renderPanel(ROLE_CODES.EDITOR)

    expect(await screen.findByRole("link", { name: `Open order ${ORDER.id} in Polar` })).toBeVisible()
    expect(screen.queryByRole("button", { name: formattedText(copy.menu, { order: ORDER.id }) })).toBeNull()
  })
})
