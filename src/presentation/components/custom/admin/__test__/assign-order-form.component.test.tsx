import { queryOptions } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { fill } from "~/src/platform/testing/lib/fill"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import type { SearchHit } from "~/src/modules/_core/utils/search"
import { LICENSE_ASSIGNMENT_REFUSAL, LICENSE_MUTATION_KEYS, LICENSE_QUERY_KEYS } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import type { assignUnlicensedOrderMutation } from "~/src/modules/license/use-cases/assign-unlicensed-order"
import { unlicensedOrdersQuery } from "~/src/modules/license/use-cases/get-unlicensed-orders"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { USER_QUERY_KEYS } from "~/src/modules/user/user.constants"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { UnlicensedOrders } from "~/src/presentation/components/custom/admin/license/unlicensed-orders"

import dashboardMessages from "~/messages/en-US/dashboard.license.json"
import errorsMessages from "~/messages/en-US/errors.json"

const assignMock = vi.hoisted(() => vi.fn<NonNullable<typeof assignUnlicensedOrderMutation.mutationFn>>())

const ACCOUNTS: readonly SearchHit[] = [
  { detail: "ada@example.test", id: "user-ada", title: "Ada Lovelace", to: "/admin/users/user-ada" },
  { detail: "grace@example.test", id: "user-grace", title: "Grace Hopper", to: "/admin/users/user-grace" },
]

vi.mock(import("~/src/modules/license/use-cases/assign-unlicensed-order"), () => ({
  assignUnlicensedOrderMutation: { mutationFn: assignMock, mutationKey: LICENSE_MUTATION_KEYS.ASSIGN_ORDER },
}))

vi.mock(import("~/src/modules/user/use-cases/search-users"), () => ({
  searchUsersQuery: ({ text }: { readonly text: string }) =>
    queryOptions({
      queryFn: (): Promise<readonly SearchHit[]> =>
        Promise.resolve(ACCOUNTS.filter(({ title }) => title.toLowerCase().includes(text.toLowerCase()))),

      queryKey: [...USER_QUERY_KEYS.SEARCH, text],
    }),
}))

const { assign } = dashboardMessages.unlicensedOrders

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
  renderAdmin({ queryClient, ui: <UnlicensedOrders /> })

  return { invalidateQueries, user: userEvent.setup({ delay: null }) }
}

const openAssign = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  await user.click(await screen.findByRole("button", { name: formattedText({ message: assign.menu, values: { order: ORDER.id } }) }))
  await user.click(await screen.findByRole("menuitem", { name: assign.open }))

  return screen.findByRole("dialog", { name: assign.title })
}

const chooseAccount = async ({
  dialog,
  name,
  user,
}: {
  readonly dialog: HTMLElement
  readonly name: string
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<void> => {
  await fill({ field: within(dialog).getByRole("combobox", { name: assign.account }), text: name.slice(0, 3), user })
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

    expect(within(dialog).getByText(formattedText({ message: assign.description, values: { order: ORDER.id } }))).toBeVisible()

    await chooseAccount({ dialog, name: "Ada Lovelace", user })
    await user.click(within(dialog).getByRole("button", { name: assign.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        formattedText({ message: assign.success, values: { email: "ada@example.test", name: "Ada Lovelace" } }),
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
    await fill({ field: within(dialog).getByRole("combobox", { name: assign.account }), text: "Grace", user })

    await expect(screen.findByRole("option", { name: /Grace Hopper/u })).resolves.toHaveTextContent("grace@example.test")

    await user.clear(within(dialog).getByRole("combobox", { name: assign.account }))
    await fill({ field: within(dialog).getByRole("combobox", { name: assign.account }), text: "Nobody", user })

    await expect(screen.findByText(assign.empty)).resolves.toBeVisible()
  })

  it("asks for an account before it assigns anything", async () => {
    const { user } = renderPanel()

    const dialog = await openAssign(user)
    await user.click(within(dialog).getByRole("button", { name: assign.confirm }))

    await expect(within(dialog).findByText(assign.validations.accountRequired)).resolves.toBeVisible()
    expect(assignMock).not.toHaveBeenCalled()
  })

  it("forgets the chosen account once the admin clears the field", async () => {
    const { user } = renderPanel()

    const dialog = await openAssign(user)
    await chooseAccount({ dialog, name: "Ada Lovelace", user })
    await user.clear(within(dialog).getByRole("combobox", { name: assign.account }))
    await user.tab()
    await user.click(within(dialog).getByRole("button", { name: assign.confirm }))

    await expect(within(dialog).findByText(assign.validations.accountRequired)).resolves.toBeVisible()
    expect(assignMock).not.toHaveBeenCalled()
  })

  it.each([LICENSE_ASSIGNMENT_REFUSAL.ACCOUNT_LICENSED, LICENSE_ASSIGNMENT_REFUSAL.CUSTOMER_LINKED])(
    "explains why the order was not assigned when the server refuses with %s, and stays open",
    async (refused) => {
      assignMock.mockResolvedValue({ refused })
      const { invalidateQueries, user } = renderPanel()

      const dialog = await openAssign(user)
      await chooseAccount({ dialog, name: "Grace Hopper", user })
      await user.click(within(dialog).getByRole("button", { name: assign.confirm }))

      await waitFor(() => {
        expect(toast.error).toHaveBeenCalledExactlyOnceWith(assign.refused[refused])
      })

      expect(invalidateQueries).not.toHaveBeenCalled()
      expect(screen.getByRole("dialog", { name: assign.title })).toBeVisible()
    },
  )

  it("shows the error when the assignment fails", async () => {
    assignMock.mockRejectedValue(new AppError(ERROR_CODES.CONFLICT))
    const { user } = renderPanel()

    const dialog = await openAssign(user)
    await chooseAccount({ dialog, name: "Ada Lovelace", user })
    await user.click(within(dialog).getByRole("button", { name: assign.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.CONFLICT)
    })
  })

  it("offers no order menu to a role that may not assign licences", async () => {
    renderPanel(ROLE_CODES.EDITOR)

    await expect(screen.findByRole("link", { name: `Open order ${ORDER.id} in Polar` })).resolves.toBeVisible()
    expect(screen.queryByRole("button", { name: formattedText({ message: assign.menu, values: { order: ORDER.id } }) })).toBeNull()
  })
})
