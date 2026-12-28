import { screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import {
  archivePolarProductMutation,
  createPolarProductMutation,
  polarProductsQuery,
  updatePolarProductMutation,
} from "~/src/integrations/polar/polar.products"
import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"
import { AppError } from "~/src/modules/_core/utils/errors"
import { productSalesQuery } from "~/src/modules/order/use-cases/get-product-sales"

import { fill } from "~/src/lib/testing/lib/fill"
import { renderPage } from "~/src/lib/testing/render/page"

import { adminPolarProduct } from "~/src/presentation/components/custom/admin/products/__test__/fixtures/products"

import errorsMessages from "~/messages/en-US/errors.json"
import productsMessages from "~/messages/en-US/pages.admin.products.json"
import { ROUTES } from "~/src/routes"

const { actions, archive, form } = productsMessages
const { statusLabels } = productsMessages.table

const CORE = adminPolarProduct({ id: "prod_core_tier", name: "Core tier", statusLocked: true })

const PLAN = {
  ...adminPolarProduct({
    id: "prod_plan",
    name: "Team plan",
    status: POLAR.PRODUCT.STATUS.PRIVATE,
    visibility: POLAR.PRODUCT.STATUS.PRIVATE,
  }),
  description: undefined,
}

const RETIRED = adminPolarProduct({
  id: "prod_retired",
  name: "Retired kit",
  status: POLAR.PRODUCT.STATUS.ARCHIVED,
  visibility: POLAR.PRODUCT.STATUS.DRAFT,
})

type User = ReturnType<typeof userEvent.setup>

const renderProducts = async () => {
  const page = await renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: ROUTES.ADMIN.PRODUCTS,

    seed: (queryClient) => {
      queryClient.setQueryData(polarProductsQuery.queryKey, { outcome: READ_OUTCOME.READY, products: [CORE, PLAN, RETIRED] })
      queryClient.setQueryData(productSalesQuery.queryKey, { products: [] })
    },
  })
  const invalidateQueries = vi.spyOn(page.queryClient, "invalidateQueries").mockResolvedValue()

  return { ...page, invalidateQueries }
}

const openMenu = async ({ product, user }: { readonly product: string; readonly user: User }): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: formattedText({ message: actions.menu, values: { product } }) }))

  return screen.findByRole("menu")
}

const openEditor = async ({ product, user }: { readonly product: string; readonly user: User }): Promise<HTMLElement> => {
  await user.click(within(await openMenu({ product, user })).getByRole("menuitem", { name: actions.edit }))

  return screen.findByRole("dialog", { name: formattedText({ message: form.editTitle, values: { product } }) })
}

const chooseStatus = async ({
  dialog,
  status,
  user,
}: {
  readonly dialog: HTMLElement
  readonly status: string
  readonly user: User
}): Promise<void> => {
  await user.click(within(dialog).getByRole("button", { name: new RegExp(form.status, "u") }))
  await user.click(await screen.findByRole("option", { name: status }))
}

beforeEach(() => {
  vi.spyOn(archivePolarProductMutation, "mutationFn").mockResolvedValue({ id: PLAN.id })
  vi.spyOn(createPolarProductMutation, "mutationFn").mockResolvedValue({ id: "prod_new" })
  vi.spyOn(updatePolarProductMutation, "mutationFn").mockResolvedValue({ id: PLAN.id })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("creating a product", () => {
  it("creates a one-time product in Polar from the page header and refreshes the list", async () => {
    const { invalidateQueries, user } = await renderProducts()

    await user.click(screen.getByRole("button", { name: actions.new }))
    const dialog = await screen.findByRole("dialog", { name: form.createTitle })

    expect(within(dialog).getByText(form.createDescription)).toBeVisible()

    await fill({ field: within(dialog).getByLabelText(form.name), text: "Course add-on", user })
    await fill({ field: within(dialog).getByLabelText(form.description), text: "Lifetime access to one course", user })
    await user.type(within(dialog).getByLabelText(form.price), "19.50")
    await chooseStatus({ dialog, status: statusLabels.private, user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(formattedText({ message: form.created, values: { product: "Course add-on" } }))
    })

    expect(createPolarProductMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      {
        description: "Lifetime access to one course",
        name: "Course add-on",
        price: 19.5,
        visibility: POLAR.PRODUCT.STATUS.PRIVATE,
      },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: POLAR.PRODUCT.QUERY_KEY })

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("takes a price typed with its currency sign, with spell checking off", async () => {
    const { user } = await renderProducts()

    await user.click(screen.getByRole("button", { name: actions.new }))
    const dialog = await screen.findByRole("dialog", { name: form.createTitle })
    const price = within(dialog).getByLabelText(form.price)

    expect(price).toHaveAttribute("spellcheck", "false")

    await fill({ field: within(dialog).getByLabelText(form.name), text: "Course add-on", user })
    await fill({ field: within(dialog).getByLabelText(form.description), text: "Lifetime access to one course", user })
    await user.type(price, "$19.50")
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await waitFor(() => {
      expect(createPolarProductMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ price: 19.5 }),
        expect.anything(),
      )
    })
  })

  it("says why Polar refused a new product and keeps the form open", async () => {
    vi.spyOn(createPolarProductMutation, "mutationFn").mockRejectedValue(new AppError(ERROR_CODES.FORBIDDEN))
    const { user } = await renderProducts()

    await user.click(screen.getByRole("button", { name: actions.new }))
    const dialog = await screen.findByRole("dialog", { name: form.createTitle })
    await fill({ field: within(dialog).getByLabelText(form.name), text: "Course add-on", user })
    await fill({ field: within(dialog).getByLabelText(form.description), text: "Lifetime access to one course", user })
    await user.type(within(dialog).getByLabelText(form.price), "19.50")
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.FORBIDDEN)
    })

    expect(toast.success).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog", { name: form.createTitle })).toBeVisible()
  })

  it("says what a new product still needs before anything goes to Polar, and starts empty again after a cancel", async () => {
    const { user } = await renderProducts()

    await user.click(screen.getByRole("button", { name: actions.new }))
    const dialog = await screen.findByRole("dialog", { name: form.createTitle })
    await fill({ field: within(dialog).getByLabelText(form.name), text: "Ad", user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await expect(
      within(dialog).findByText(matchableText({ message: form.validations.nameTooShort, values: { nameMinLength: 3 } })),
    ).resolves.toBeVisible()
    expect(within(dialog).getByText(form.validations.descriptionRequired)).toBeVisible()
    expect(
      within(dialog).getByText(formattedText({ message: form.validations.priceTooLow, values: { minimumPrice: "$0.50" } })),
    ).toBeVisible()
    expect(within(dialog).getByText(formattedText({ message: form.priceHint, values: { currency: DEFAULT_CURRENCY.CODE } }))).toBeVisible()
    expect(createPolarProductMutation.mutationFn).not.toHaveBeenCalled()

    await user.click(within(dialog).getByRole("button", { name: form.cancel }))
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
    await user.click(screen.getByRole("button", { name: actions.new }))

    expect(within(await screen.findByRole("dialog", { name: form.createTitle })).getByLabelText(form.name)).toHaveValue("")
  })
})

describe("editing a product", () => {
  it("saves a product's name, description and status in Polar from its menu", async () => {
    const { invalidateQueries, user } = await renderProducts()

    const dialog = await openEditor({ product: PLAN.name, user })

    expect(within(dialog).getByText(form.editDescription)).toBeVisible()
    expect(within(dialog).getByLabelText(form.name)).toHaveValue(PLAN.name)
    expect(within(dialog).getByLabelText(form.description)).toHaveValue("")
    expect(within(dialog).queryByLabelText(form.price)).toBeNull()

    await user.clear(within(dialog).getByLabelText(form.name))
    await fill({ field: within(dialog).getByLabelText(form.name), text: "Team plan, renamed", user })
    await fill({ field: within(dialog).getByLabelText(form.description), text: "Monthly access for the whole team", user })
    await chooseStatus({ dialog, status: statusLabels.draft, user })
    await user.click(within(dialog).getByRole("button", { name: form.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        formattedText({ message: form.saved, values: { product: "Team plan, renamed" } }),
      )
    })

    expect(updatePolarProductMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      {
        description: "Monthly access for the whole team",
        name: "Team plan, renamed",
        productId: PLAN.id,
        visibility: POLAR.PRODUCT.STATUS.DRAFT,
      },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: POLAR.PRODUCT.QUERY_KEY })
  })

  it("edits the text of a product the pricing page sells but leaves its status alone, and offers no archive", async () => {
    const { user } = await renderProducts()

    expect(
      within(await openMenu({ product: CORE.name, user }))
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toStrictEqual([actions.edit])

    await user.keyboard("{Escape}")
    const dialog = await openEditor({ product: CORE.name, user })

    expect(within(dialog).getByRole("button", { name: new RegExp(form.status, "u") })).toBeDisabled()
    expect(within(dialog).getByText(form.statusLocked)).toBeVisible()
    expect(within(dialog).getByLabelText(form.description)).toHaveValue(CORE.description)

    await user.click(within(dialog).getByRole("button", { name: form.save }))

    await waitFor(() => {
      expect(updatePolarProductMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
        { description: CORE.description, name: CORE.name, productId: CORE.id },
        expect.anything(),
      )
    })
  })

  it("says why Polar refused a change and keeps the form open", async () => {
    vi.spyOn(updatePolarProductMutation, "mutationFn").mockRejectedValue(new AppError(ERROR_CODES.NOT_FOUND))
    const { user } = await renderProducts()

    const dialog = await openEditor({ product: PLAN.name, user })
    await fill({ field: within(dialog).getByLabelText(form.description), text: "Monthly access for the whole team", user })
    await user.click(within(dialog).getByRole("button", { name: form.save }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.NOT_FOUND)
    })

    expect(toast.success).not.toHaveBeenCalled()
    expect(screen.getByRole("dialog", { name: formattedText({ message: form.editTitle, values: { product: PLAN.name } }) })).toBeVisible()
  })
})

describe("archiving a product", () => {
  it("archives a product after confirmation, and keeps it when the confirmation is cancelled", async () => {
    const { invalidateQueries, user } = await renderProducts()

    await user.click(within(await openMenu({ product: PLAN.name, user })).getByRole("menuitem", { name: actions.archive }))
    const cancelled = await screen.findByRole("alertdialog")

    expect(
      within(cancelled).getByRole("heading", { name: formattedText({ message: archive.archive.title, values: { product: PLAN.name } }) }),
    ).toBeVisible()
    expect(within(cancelled).getByText(archive.archive.body)).toBeVisible()

    await user.click(within(cancelled).getByRole("button", { name: archive.cancel }))

    expect(archivePolarProductMutation.mutationFn).not.toHaveBeenCalled()

    await user.click(within(await openMenu({ product: PLAN.name, user })).getByRole("menuitem", { name: actions.archive }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: archive.archive.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        formattedText({ message: archive.archive.success, values: { product: PLAN.name } }),
      )
    })

    expect(archivePolarProductMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      { archived: true, productId: PLAN.id },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: POLAR.PRODUCT.QUERY_KEY })
  })

  it("restores an archived product after confirmation", async () => {
    const { user } = await renderProducts()

    await user.click(within(await openMenu({ product: RETIRED.name, user })).getByRole("menuitem", { name: actions.restore }))
    const confirm = await screen.findByRole("alertdialog")

    expect(
      within(confirm).getByRole("heading", { name: formattedText({ message: archive.restore.title, values: { product: RETIRED.name } }) }),
    ).toBeVisible()

    await user.click(within(confirm).getByRole("button", { name: archive.restore.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        formattedText({ message: archive.restore.success, values: { product: RETIRED.name } }),
      )
    })

    expect(archivePolarProductMutation.mutationFn).toHaveBeenCalledExactlyOnceWith(
      { archived: false, productId: RETIRED.id },
      expect.anything(),
    )
  })

  it("says why Polar refused to archive a product", async () => {
    vi.spyOn(archivePolarProductMutation, "mutationFn").mockRejectedValue(new AppError(ERROR_CODES.FORBIDDEN))
    const { user } = await renderProducts()

    await user.click(within(await openMenu({ product: PLAN.name, user })).getByRole("menuitem", { name: actions.archive }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: archive.archive.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.FORBIDDEN)
    })
  })
})
