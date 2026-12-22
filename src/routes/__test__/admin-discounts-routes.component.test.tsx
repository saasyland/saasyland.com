import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { fill } from "~/src/platform/testing/lib/fill"
import { present } from "~/src/platform/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { busyMarkup, markupOf } from "~/src/platform/testing/lib/skeleton"

import {
  POLAR_DISCOUNTS_QUERY_KEY,
  POLAR_DISCOUNT_DURATION,
  POLAR_DISCOUNT_STATUS,
  POLAR_DISCOUNT_TYPE,
} from "~/src/integrations/polar/polar.constants"
import {
  type PolarDiscountCode,
  type PolarDiscountCodes,
  type createPolarDiscountMutation,
  type deletePolarDiscountMutation,
  polarDiscountsQuery,
} from "~/src/integrations/polar/polar.discounts"
import { formattedText, getTestMessages, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { POLAR_READ } from "~/src/modules/order/order.constants"

import { Route as DiscountsRoute } from "~/src/routes/admin.discounts.index"

import { downloadFile } from "~/src/lib/download"

import { adminQueryClient, renderAdminPage } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminDiscountsPending } from "~/src/presentation/components/custom/admin/products/admin-discounts-pending"
import { NewPolarDiscountButton } from "~/src/presentation/components/custom/admin/products/new-polar-discount-button"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import errorsMessages from "~/messages/en-US/errors.json"
import discountsMessages from "~/messages/en-US/pages.admin.discounts.json"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("~/src/lib/download"), { spy: true })

const mutations = vi.hoisted(() => ({
  create: vi.fn<NonNullable<typeof createPolarDiscountMutation.mutationFn>>(),
  delete: vi.fn<NonNullable<typeof deletePolarDiscountMutation.mutationFn>>(),
}))

vi.mock(import("~/src/integrations/polar/polar.discounts"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    createPolarDiscountMutation: { ...actual.createPolarDiscountMutation, mutationFn: mutations.create },
    deletePolarDiscountMutation: { ...actual.deletePolarDiscountMutation, mutationFn: mutations.delete },
  }
})

const { actions, delete: removal, form, table } = discountsMessages

const SPRING: PolarDiscountCode = {
  amount: { percent: 15, type: POLAR_DISCOUNT_TYPE.PERCENTAGE },
  code: "SPRING",
  duration: POLAR_DISCOUNT_DURATION.ONCE,
  id: "disc_spring",
  name: "Spring sale",
  products: [],
  redemptions: 2,
  status: POLAR_DISCOUNT_STATUS.ACTIVE,
}

const TEAM: PolarDiscountCode = {
  amount: { amounts: [{ amount: 10, currency: "USD" }], type: POLAR_DISCOUNT_TYPE.FIXED },
  code: "TEAM",
  duration: POLAR_DISCOUNT_DURATION.REPEATING,
  endsAt: "2026-12-31T12:00:00.000Z",
  id: "disc_team",
  maxRedemptions: 5,
  months: 3,
  name: "Team plan",
  products: ["Team plan"],
  redemptions: 5,
  status: POLAR_DISCOUNT_STATUS.USED_UP,
}

const WINTER: PolarDiscountCode = {
  amount: { percent: 10, type: POLAR_DISCOUNT_TYPE.PERCENTAGE },
  code: "WINTER",
  duration: POLAR_DISCOUNT_DURATION.FOREVER,
  id: "disc_winter",
  name: "Winter",
  products: [],
  redemptions: 0,
  status: POLAR_DISCOUNT_STATUS.EXPIRED,
}

const LISTED: PolarDiscountCodes = { discounts: [SPRING, TEAM, WINTER], read: POLAR_READ.AVAILABLE }

type User = ReturnType<typeof userEvent.setup>

const renderDiscounts = (codes: PolarDiscountCodes = LISTED) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(polarDiscountsQuery.queryKey, codes)
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  renderAdminPage({ Page: DiscountsRoute.options.component, path: "/admin/discounts", queryClient })

  return { invalidateQueries, user: userEvent.setup({ delay: null }) }
}

const rowOf = (code: string): HTMLElement => {
  const row = present(screen.getByText(code, { selector: "span" }).closest("tr"))

  return row
}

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
  mutations.create.mockReset().mockResolvedValue({ id: "disc_new" })
  mutations.delete.mockReset().mockResolvedValue({ id: SPRING.id })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("admin discount codes", () => {
  it("lists each code with what it takes off, the payments it applies to, its uses, its end and its status", async () => {
    renderDiscounts()

    await expect(screen.findByRole("heading", { name: discountsMessages.title })).resolves.toBeVisible()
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

  it("says when Polar did not send the codes, and when there are none yet", () => {
    renderDiscounts({ discounts: [], read: POLAR_READ.UNAVAILABLE })

    expect(screen.getByRole("status")).toHaveTextContent(discountsMessages.unavailable.title + discountsMessages.unavailable.description)
  })

  it("says when the organisation has no codes yet", () => {
    renderDiscounts({ discounts: [], read: POLAR_READ.AVAILABLE })

    expect(screen.getByText(table.empty)).toBeVisible()
    expect(screen.getByText(table.emptyDescription)).toBeVisible()
  })

  it("exports the codes as the table shows them", async () => {
    vi.mocked(downloadFile).mockReset().mockReturnValue()
    const { user } = renderDiscounts()

    await user.click(screen.getByRole("button", { name: gridMessages.toolbar.export }))

    await waitFor(() => {
      expect(downloadFile).toHaveBeenCalledOnce()
    })

    const [exported] = present(vi.mocked(downloadFile).mock.lastCall)

    expect(exported.content.replace("﻿", "").split("\r\n").slice(1, 3)).toStrictEqual([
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
    const { invalidateQueries, user } = renderDiscounts()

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

    expect(mutations.create).toHaveBeenCalledExactlyOnceWith(
      {
        amount: 20,
        amountType: POLAR_DISCOUNT_TYPE.PERCENTAGE,
        code: "LAUNCH20",
        duration: POLAR_DISCOUNT_DURATION.ONCE,
        endsAt: "2026-12-31T23:59:59.999Z",
        maxRedemptions: 100,
        name: "Launch week",
      },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: POLAR_DISCOUNTS_QUERY_KEY })

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("creates a fixed amount off a number of months of payments", async () => {
    const { user } = renderDiscounts()

    const dialog = await openCreator(user)
    await fill({ field: within(dialog).getByLabelText(form.name), text: "Team offer", user })
    await fill({ field: within(dialog).getByLabelText(form.code), text: "TEAM6", user })
    await choose({ dialog, options: [form.type, form.types.fixed], user })
    await fill({ field: within(dialog).getByLabelText(form.amounts.fixed), text: "12.50", user })

    expect(within(dialog).getByText(formattedText({ message: form.amountHints.fixed, values: { currency: "USD" } }))).toBeVisible()

    await choose({ dialog, options: [form.duration, form.durations.repeating], user })
    await fill({ field: within(dialog).getByLabelText(form.months), text: "6", user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await waitFor(() => {
      expect(mutations.create).toHaveBeenCalledExactlyOnceWith(
        {
          amount: 12.5,
          amountType: POLAR_DISCOUNT_TYPE.FIXED,
          code: "TEAM6",
          duration: POLAR_DISCOUNT_DURATION.REPEATING,
          months: 6,
          name: "Team offer",
        },
        expect.anything(),
      )
    })
  })

  it("takes a fixed amount typed with its currency sign, with spell checking off for the code and the numbers", async () => {
    const { user } = renderDiscounts()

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
      expect(mutations.create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ amount: 12.5 }), expect.anything())
    })
  })

  it("says what a code still needs before anything goes to Polar", async () => {
    const { user } = renderDiscounts()

    const dialog = await openCreator(user)
    await fill({ field: within(dialog).getByLabelText(form.code), text: "spring", user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await expect(within(dialog).findByText(form.validations.nameRequired)).resolves.toBeVisible()
    expect(within(dialog).getByText(form.validations.codeTaken)).toBeVisible()
    expect(within(dialog).getByText(matchableText({ message: form.validations.percentRange, values: { max: 100, min: 1 } }))).toBeVisible()

    await user.clear(within(dialog).getByLabelText(form.code))
    await fill({ field: within(dialog).getByLabelText(form.code), text: "S P", user })
    await choose({ dialog, options: [form.type, form.types.fixed], user })
    await choose({ dialog, options: [form.duration, form.durations.repeating], user })
    await fill({ field: within(dialog).getByLabelText(form.maxRedemptions), text: "0", user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await expect(
      within(dialog).findByText(matchableText({ message: form.validations.codeFormat, values: { max: 256, min: 3 } })),
    ).resolves.toBeVisible()
    expect(within(dialog).getByText(formattedText({ message: form.validations.amountTooLow, values: { min: "$0.01" } }))).toBeVisible()
    expect(within(dialog).getAllByText(form.validations.countInvalid)).toHaveLength(2)
    expect(mutations.create).not.toHaveBeenCalled()
  })

  it("says why Polar refused the code and keeps the form open", async () => {
    mutations.create.mockRejectedValueOnce(new AppError(ERROR_CODES.FORBIDDEN))
    const { user } = renderDiscounts()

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
    const { invalidateQueries, user } = renderDiscounts()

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

    expect(mutations.delete).toHaveBeenCalledExactlyOnceWith({ discountId: SPRING.id }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: POLAR_DISCOUNTS_QUERY_KEY })
  })

  it("says why Polar refused to delete a code", async () => {
    mutations.delete.mockRejectedValueOnce(new AppError(ERROR_CODES.NOT_FOUND))
    const { user } = renderDiscounts()

    await user.click(screen.getByRole("button", { name: formattedText({ message: actions.menu, values: { code: SPRING.code } }) }))
    await user.click(within(await screen.findByRole("menu")).getByRole("menuitem", { name: actions.delete }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: removal.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.NOT_FOUND)
    })
  })
})

describe("a discount code's last day", () => {
  it("ends the last day at midnight in UTC when the page knows no time zone", async () => {
    const queryClient = adminQueryClient()
    queryClient.setQueryData(polarDiscountsQuery.queryKey, LISTED)
    vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
    renderWithRouter({
      queryClient,
      ui: (
        <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={getTestMessages("en-US")}>
          <NewPolarDiscountButton />
        </IntlProvider>
      ),
    })
    const user = userEvent.setup({ delay: null })

    const dialog = await openCreator(user)
    await fill({ field: within(dialog).getByLabelText(form.name), text: "Launch week", user })
    await fill({ field: within(dialog).getByLabelText(form.code), text: "LAUNCH20", user })
    await fill({ field: within(dialog).getByLabelText(form.amounts.percentage), text: "20", user })
    await fill({ field: within(dialog).getByLabelText(form.endsOn), text: "2026-12-31", user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await waitFor(() => {
      expect(mutations.create).toHaveBeenCalledWith(expect.objectContaining({ endsAt: "2026-12-31T23:59:59.999Z" }), expect.anything())
    })
  })
})

describe("admin discount codes skeleton", () => {
  it("renders the skeleton of the discount codes page", () => {
    const page = markupOf(<AdminDiscountsPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path: "/admin/discounts", routeTree }), ui: <AdminPending /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })
})
