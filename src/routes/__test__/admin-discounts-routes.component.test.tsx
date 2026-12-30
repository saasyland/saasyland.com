import { screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { createPolarDiscountMutation, deletePolarDiscountMutation, polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"
import type { Polar } from "~/src/integrations/polar/polar.types"
import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { AppError } from "~/src/modules/_core/utils/errors"

import { bodyRows, exportedLines } from "~/src/routes/__test__/fixtures/admin-grid"

import { downloadFile } from "~/src/lib/files/download"
import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"
import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { renderPage } from "~/src/lib/testing/render/page"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminDiscountsPending } from "~/src/presentation/components/custom/admin/products/admin-discounts-pending"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import errorsMessages from "~/messages/en-US/errors.json"
import discountsMessages from "~/messages/en-US/pages.admin.discounts.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("~/src/lib/files/download"), { spy: true })

const { actions, form, table } = discountsMessages
const { column } = gridMessages
const removal = discountsMessages.delete

const SPRING: Polar["discountCode"] = {
  amount: { percent: 15, type: POLAR.DISCOUNT.TYPE.PERCENTAGE },
  code: "SPRING",
  duration: POLAR.DISCOUNT.DURATION.ONCE,
  id: "disc_spring",
  name: "Spring sale",
  products: [],
  redemptions: 2,
  status: POLAR.DISCOUNT.STATUS.ACTIVE,
}

const TEAM: Polar["discountCode"] = {
  amount: { amounts: [{ amount: 10, currency: DEFAULT_CURRENCY.CODE }], type: POLAR.DISCOUNT.TYPE.FIXED },
  code: "TEAM",
  duration: POLAR.DISCOUNT.DURATION.REPEATING,
  endsAt: "2026-12-31T12:00:00.000Z",
  id: "disc_team",
  maxRedemptions: 5,
  months: 3,
  name: "Team plan",
  products: ["Team plan"],
  redemptions: 5,
  status: POLAR.DISCOUNT.STATUS.USED_UP,
}

const WINTER: Polar["discountCode"] = {
  amount: { percent: 10, type: POLAR.DISCOUNT.TYPE.PERCENTAGE },
  code: "WINTER",
  duration: POLAR.DISCOUNT.DURATION.FOREVER,
  id: "disc_winter",
  name: "Winter",
  products: [],
  redemptions: 0,
  status: POLAR.DISCOUNT.STATUS.EXPIRED,
}

const LISTED: Polar["discountCodes"] = { discounts: [SPRING, TEAM, WINTER], outcome: READ_OUTCOME.READY }

type User = ReturnType<typeof userEvent.setup>

const renderDiscounts = async (codes: Polar["discountCodes"] = LISTED) => {
  const page = await renderPage({
    account: { role: AUTH.ROLE.ADMIN, timezone: I18N.DEFAULT_TIMEZONE },
    path: ROUTES.ADMIN.DISCOUNTS,

    seed: (queryClient) => {
      queryClient.setQueryData(polarDiscountsQuery.queryKey, codes)
    },
  })
  const invalidateQueries = vi.spyOn(page.queryClient, "invalidateQueries").mockResolvedValue()

  return { ...page, invalidateQueries }
}

const rowOf = (code: string): HTMLElement => present(screen.getByText(code, { selector: "span" }).closest("tr"))

const openCreator = async (user: User): Promise<HTMLElement> => {
  await user.click(await screen.findByRole("button", { name: actions.new }))

  return screen.findByRole("dialog", { name: form.title })
}

const choose = async ({
  dialog,
  options: [label, option],
  user,
}: {
  readonly dialog: HTMLElement
  readonly options: readonly [string, string]
  readonly user: User
}): Promise<void> => {
  await user.click(within(dialog).getByRole("button", { name: new RegExp(label, "u") }))
  await user.click(await screen.findByRole("option", { name: option }))
}

beforeEach(() => {
  vi.spyOn(createPolarDiscountMutation, "mutationFn").mockResolvedValue({ id: "disc_new" })
  vi.spyOn(deletePolarDiscountMutation, "mutationFn").mockResolvedValue({ id: SPRING.id })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("admin discount codes", () => {
  it("lists each code with what it takes off, the payments it applies to, its uses, its end and its status", async () => {
    await renderDiscounts()

    expect(screen.getByRole("heading", { name: discountsMessages.title })).toBeVisible()
    expect(rowOf("SPRING")).toHaveTextContent(
      ["SPRING", "Spring sale", "15%", table.durations.once, "2", table.noEnd, table.statusLabels.active].join(""),
    )
    expect(rowOf("TEAM")).toHaveTextContent(
      [
        "TEAM",
        "Team plan",
        "$10.00",
        matchableText({ message: table.durations.repeating, values: { count: 3 } }),
        "5 of 5",
        "Dec 31, 2026",
        table.statusLabels.usedUp,
      ].join(""),
    )
    expect(rowOf("WINTER")).toHaveTextContent([table.durations.forever, "0", table.noEnd, table.statusLabels.expired].join(""))
  })

  it("says when Polar did not send the codes", async () => {
    await renderDiscounts({ discounts: [], outcome: READ_OUTCOME.UNAVAILABLE })

    expect(screen.getByRole("status")).toHaveTextContent(discountsMessages.unavailable.title + discountsMessages.unavailable.description)
  })

  it("says when the organisation has no codes yet", async () => {
    await renderDiscounts({ discounts: [], outcome: READ_OUTCOME.READY })

    expect(screen.getByText(table.empty)).toBeVisible()
    expect(screen.getByText(table.emptyDescription)).toBeVisible()
  })

  it("sorts the codes by their text", async () => {
    const { user } = await renderDiscounts()

    await user.click(screen.getByRole("button", { name: matchableText({ message: column.menu, values: { column: table.headers.code } }) }))
    await user.click(await screen.findByRole("menuitem", { name: column.sortDescending }))

    await waitFor(() => {
      expect(bodyRows()).toStrictEqual([rowOf("WINTER"), rowOf("TEAM"), rowOf("SPRING")])
    })
  })

  it("exports the codes as the table shows them", async () => {
    vi.mocked(downloadFile).mockReturnValue()
    const { user } = await renderDiscounts()

    const lines = await exportedLines(user)

    expect(lines.slice(1, 3)).toStrictEqual([
      ["SPRING", "15%", table.durations.once, "2", table.noEnd, table.statusLabels.active].join(","),
      [
        "TEAM",
        "$10.00",
        formattedText({ message: table.durations.repeating, values: { count: 3 } }),
        formattedText({ message: table.redemptions.limited, values: { count: 5, max: 5 } }),
        '"Dec 31, 2026"',
        table.statusLabels.usedUp,
      ].join(","),
    ])
  })
})

describe("creating a discount code", () => {
  it("creates a percentage code for the first payment, with a use limit and a last day", async () => {
    const { invalidateQueries, user } = await renderDiscounts()

    const dialog = await openCreator(user)
    await fill({ field: within(dialog).getByLabelText(form.name), text: "Launch week", user })
    await fill({ field: within(dialog).getByLabelText(form.code), text: "LAUNCH20", user })
    await fill({ field: within(dialog).getByLabelText(form.amounts.percentage), text: "20", user })
    await fill({ field: within(dialog).getByLabelText(form.maxRedemptions), text: "100", user })
    await fill({ field: within(dialog).getByLabelText(form.endsOn), text: "2026-12-31", user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(formattedText({ message: form.created, values: { code: "LAUNCH20" } }))
    })

    expect(createPolarDiscountMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      {
        amount: 20,
        amountType: POLAR.DISCOUNT.TYPE.PERCENTAGE,
        code: "LAUNCH20",
        duration: POLAR.DISCOUNT.DURATION.ONCE,
        endsAt: "2026-12-31T23:59:59.999Z",
        maxRedemptions: 100,
        name: "Launch week",
      },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: POLAR.DISCOUNT.QUERY_KEY })

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("creates a fixed amount off a number of months of payments", async () => {
    const { user } = await renderDiscounts()

    const dialog = await openCreator(user)
    await fill({ field: within(dialog).getByLabelText(form.name), text: "Team offer", user })
    await fill({ field: within(dialog).getByLabelText(form.code), text: "TEAM6", user })
    await choose({ dialog, options: [form.type, form.types.fixed], user })
    await fill({ field: within(dialog).getByLabelText(form.amounts.fixed), text: "12.50", user })

    expect(
      within(dialog).getByText(formattedText({ message: form.amountHints.fixed, values: { currency: DEFAULT_CURRENCY.CODE } })),
    ).toBeVisible()

    await choose({ dialog, options: [form.duration, form.durations.repeating], user })
    await fill({ field: within(dialog).getByLabelText(form.months), text: "6", user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await waitFor(() => {
      expect(createPolarDiscountMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
        {
          amount: 12.5,
          amountType: POLAR.DISCOUNT.TYPE.FIXED,
          code: "TEAM6",
          duration: POLAR.DISCOUNT.DURATION.REPEATING,
          months: 6,
          name: "Team offer",
        },
        expect.anything(),
      )
    })
  })

  it("takes a fixed amount typed with its currency sign, with spell checking off for the code and the numbers", async () => {
    const { user } = await renderDiscounts()

    const dialog = await openCreator(user)
    await fill({ field: within(dialog).getByLabelText(form.name), text: "Team offer", user })
    await fill({ field: within(dialog).getByLabelText(form.code), text: "TEAM6", user })
    await choose({ dialog, options: [form.type, form.types.fixed], user })
    await fill({ field: within(dialog).getByLabelText(form.amounts.fixed), text: "$12.50", user })
    for (const label of [form.code, form.amounts.fixed, form.maxRedemptions]) {
      expect(within(dialog).getByLabelText(label)).toHaveAttribute("spellcheck", "false")
    }

    expect(within(dialog).getByLabelText(form.name)).not.toHaveAttribute("spellcheck")

    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await waitFor(() => {
      expect(createPolarDiscountMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ amount: 12.5 }),
        expect.anything(),
      )
    })
  })

  it("says what a code still needs before anything goes to Polar", async () => {
    const { user } = await renderDiscounts()

    const dialog = await openCreator(user)
    await fill({ field: within(dialog).getByLabelText(form.code), text: "spring", user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await expect(within(dialog).findByText(form.validations.nameRequired)).resolves.toBeVisible()
    expect(within(dialog).getByText(form.validations.codeTaken)).toBeVisible()
    expect(
      within(dialog).getByText(matchableText({ message: form.validations.percentRange, values: { percentMax: 100, percentMin: 1 } })),
    ).toBeVisible()

    await user.clear(within(dialog).getByLabelText(form.code))
    await fill({ field: within(dialog).getByLabelText(form.code), text: "S P", user })
    await choose({ dialog, options: [form.type, form.types.fixed], user })
    await choose({ dialog, options: [form.duration, form.durations.repeating], user })
    await fill({ field: within(dialog).getByLabelText(form.maxRedemptions), text: "0", user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await expect(
      within(dialog).findByText(matchableText({ message: form.validations.codeFormat, values: { codeMaxLength: 256, codeMinLength: 3 } })),
    ).resolves.toBeVisible()
    expect(
      within(dialog).getByText(formattedText({ message: form.validations.amountTooLow, values: { minimumAmount: "$0.01" } })),
    ).toBeVisible()
    expect(within(dialog).getAllByText(form.validations.countInvalid)).toHaveLength(2)
    expect(createPolarDiscountMutation.mutationFn).not.toHaveBeenCalled()
  })

  it("says why Polar refused the code and keeps the form open", async () => {
    vi.spyOn(createPolarDiscountMutation, "mutationFn").mockRejectedValue(new AppError(ERROR_CODES.FORBIDDEN))
    const { user } = await renderDiscounts()

    const dialog = await openCreator(user)
    await fill({ field: within(dialog).getByLabelText(form.name), text: "Launch week", user })
    await fill({ field: within(dialog).getByLabelText(form.code), text: "LAUNCH20", user })
    await fill({ field: within(dialog).getByLabelText(form.amounts.percentage), text: "20", user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.FORBIDDEN)
    })

    expect(screen.getByRole("dialog", { name: form.title })).toBeVisible()
  })
})

describe("deleting a discount code", () => {
  it("deletes a code after confirmation and refreshes the list", async () => {
    const { invalidateQueries, user } = await renderDiscounts()

    await user.click(screen.getByRole("button", { name: formattedText({ message: actions.menu, values: { code: SPRING.code } }) }))
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: actions.delete }))
    const confirm = await screen.findByRole("alertdialog")

    expect(
      within(confirm).getByRole("heading", { name: formattedText({ message: removal.title, values: { code: SPRING.code } }) }),
    ).toBeVisible()
    expect(within(confirm).getByText(removal.body)).toBeVisible()

    await user.click(within(confirm).getByRole("button", { name: removal.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(formattedText({ message: removal.success, values: { code: SPRING.code } }))
    })

    expect(deletePolarDiscountMutation.mutationFn).toHaveBeenCalledExactlyOnceWith({ discountId: SPRING.id }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: POLAR.DISCOUNT.QUERY_KEY })
  })

  it("says why Polar refused to delete a code", async () => {
    vi.spyOn(deletePolarDiscountMutation, "mutationFn").mockRejectedValue(new AppError(ERROR_CODES.NOT_FOUND))
    const { user } = await renderDiscounts()

    await user.click(screen.getByRole("button", { name: formattedText({ message: actions.menu, values: { code: SPRING.code } }) }))
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: actions.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: removal.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.NOT_FOUND)
    })
  })
})

describe("admin discount codes skeleton", () => {
  it("renders the skeleton of the discount codes page", () => {
    const page = markupOf(<AdminDiscountsPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path: ROUTES.ADMIN.DISCOUNTS, routeTree }), ui: <AdminPending /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })
})
