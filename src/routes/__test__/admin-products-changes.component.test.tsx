import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { POLAR_PRODUCTS_QUERY_KEY, POLAR_PRODUCT_STATUS, POLAR_PRODUCT_VISIBILITY } from "~/src/integrations/polar/polar.constants"
import {
  type PolarCatalogueProduct,
  type archivePolarProductMutation,
  type createPolarProductMutation,
  polarProductsQuery,
  type updatePolarProductMutation,
} from "~/src/integrations/polar/polar.products"
import { formattedText, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { AppError } from "~/src/modules/_core/utils/errors"
import { productSalesQuery } from "~/src/modules/order/use-cases/get-product-sales"

import { Route as ProductsRoute } from "~/src/routes/admin.products.index"

import { fill } from "~/src/lib/testing/lib/fill"

import { adminQueryClient, renderAdminPage } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { adminPolarProduct } from "~/src/presentation/components/custom/admin/products/__test__/products.fixtures"

import errorsMessages from "~/messages/en-US/errors.json"
import productsMessages from "~/messages/en-US/pages.admin.products.json"

const mutations = vi.hoisted(() => ({
  archive: vi.fn<NonNullable<typeof archivePolarProductMutation.mutationFn>>(),
  create: vi.fn<NonNullable<typeof createPolarProductMutation.mutationFn>>(),
  update: vi.fn<NonNullable<typeof updatePolarProductMutation.mutationFn>>(),
}))

vi.mock(import("~/src/integrations/polar/polar.products"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    archivePolarProductMutation: { ...actual.archivePolarProductMutation, mutationFn: mutations.archive },
    createPolarProductMutation: { ...actual.createPolarProductMutation, mutationFn: mutations.create },
    updatePolarProductMutation: { ...actual.updatePolarProductMutation, mutationFn: mutations.update },
  }
})

const { actions, archive, form } = productsMessages
const { statusLabels } = productsMessages.table

const CORE = adminPolarProduct({ id: "prod_core_tier", name: "Core tier", statusLocked: true })

const PLAN = {
  ...adminPolarProduct({
    id: "prod_plan",
    name: "Team plan",
    status: POLAR_PRODUCT_STATUS.PRIVATE,
    visibility: POLAR_PRODUCT_VISIBILITY.PRIVATE,
  }),
  description: undefined,
}

const RETIRED = adminPolarProduct({
  id: "prod_retired",
  name: "Retired kit",
  status: POLAR_PRODUCT_STATUS.ARCHIVED,
  visibility: POLAR_PRODUCT_VISIBILITY.DRAFT,
})

const PRODUCTS: PolarCatalogueProduct[] = [CORE, PLAN, RETIRED]

type User = ReturnType<typeof userEvent.setup>

const renderProducts = () => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(polarProductsQuery.queryKey, { outcome: READ_OUTCOME.READY, products: PRODUCTS })
  queryClient.setQueryData(productSalesQuery.queryKey, { products: [] })
  const invalidateQueries = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  renderAdminPage({ Page: ProductsRoute.options.component, path: "/admin/products", queryClient })

  return { invalidateQueries, user: userEvent.setup({ delay: null }) }
}

const openMenu = async ({ product, user }: { readonly product: string; readonly user: User }): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: formattedText({ message: actions.menu, values: { product } }) }))

  return screen.findByRole("menu")
}

const openEditor = async ({ product, user }: { readonly product: string; readonly user: User }): Promise<HTMLElement> => {
  await user.click(within(await openMenu({ product, user })).getByRole("menuitem", { name: actions.edit }))

  return screen.findByRole("dialog", { name: formattedText({ message: form.editTitle, values: { product } }) })
}

const replaceText = async ({
  field,
  text,
  user,
}: {
  readonly field: HTMLElement
  readonly text: string
  readonly user: User
}): Promise<void> => {
  await user.clear(field)
  await fill({ field, text, user })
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
  mutations.archive.mockReset().mockResolvedValue({ id: PLAN.id })
  mutations.create.mockReset().mockResolvedValue({ id: "prod_new" })
  mutations.update.mockReset().mockResolvedValue({ id: PLAN.id })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("creating a product", () => {
  it("creates a one-time product in Polar from the page header and refreshes the list", async () => {
    const { invalidateQueries, user } = renderProducts()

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

    expect(mutations.create).toHaveBeenCalledExactlyOnceWith(
      {
        description: "Lifetime access to one course",
        name: "Course add-on",
        price: 19.5,
        visibility: POLAR_PRODUCT_VISIBILITY.PRIVATE,
      },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: POLAR_PRODUCTS_QUERY_KEY })

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("takes a price typed with its currency sign, with spell checking off", async () => {
    const { user } = renderProducts()

    await user.click(screen.getByRole("button", { name: actions.new }))
    const dialog = await screen.findByRole("dialog", { name: form.createTitle })
    const price = within(dialog).getByLabelText(form.price)

    expect(price).toHaveAttribute("spellcheck", "false")

    await fill({ field: within(dialog).getByLabelText(form.name), text: "Course add-on", user })
    await fill({ field: within(dialog).getByLabelText(form.description), text: "Lifetime access to one course", user })
    await user.type(price, "$19.50")
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await waitFor(() => {
      expect(mutations.create).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ price: 19.5 }), expect.anything())
    })
  })

  it("says why Polar refused a new product and keeps the form open", async () => {
    mutations.create.mockRejectedValueOnce(new AppError(ERROR_CODES.FORBIDDEN))
    const { user } = renderProducts()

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
    const { user } = renderProducts()

    await user.click(screen.getByRole("button", { name: actions.new }))
    const dialog = await screen.findByRole("dialog", { name: form.createTitle })
    await fill({ field: within(dialog).getByLabelText(form.name), text: "Ad", user })
    await user.click(within(dialog).getByRole("button", { name: form.create }))

    await expect(
      within(dialog).findByText(matchableText({ message: form.validations.nameTooShort, values: { min: 3 } })),
    ).resolves.toBeVisible()
    expect(within(dialog).getByText(form.validations.descriptionRequired)).toBeVisible()
    expect(within(dialog).getByText(formattedText({ message: form.validations.priceTooLow, values: { min: "$0.50" } }))).toBeVisible()
    expect(within(dialog).getByText(formattedText({ message: form.priceHint, values: { currency: "USD" } }))).toBeVisible()
    expect(mutations.create).not.toHaveBeenCalled()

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
    const { invalidateQueries, user } = renderProducts()

    const dialog = await openEditor({ product: PLAN.name, user })

    expect(within(dialog).getByText(form.editDescription)).toBeVisible()
    expect(within(dialog).getByLabelText(form.name)).toHaveValue(PLAN.name)
    expect(within(dialog).getByLabelText(form.description)).toHaveValue("")
    expect(within(dialog).queryByLabelText(form.price)).toBeNull()

    await replaceText({ field: within(dialog).getByLabelText(form.name), text: "Team plan, renamed", user })
    await fill({ field: within(dialog).getByLabelText(form.description), text: "Monthly access for the whole team", user })
    await chooseStatus({ dialog, status: statusLabels.draft, user })
    await user.click(within(dialog).getByRole("button", { name: form.save }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        formattedText({ message: form.saved, values: { product: "Team plan, renamed" } }),
      )
    })

    expect(mutations.update).toHaveBeenCalledExactlyOnceWith(
      {
        description: "Monthly access for the whole team",
        name: "Team plan, renamed",
        productId: PLAN.id,
        visibility: POLAR_PRODUCT_VISIBILITY.DRAFT,
      },
      expect.anything(),
    )
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: POLAR_PRODUCTS_QUERY_KEY })
  })

  it("edits the text of a product the pricing page sells but leaves its status alone, and offers no archive", async () => {
    const { user } = renderProducts()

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
      expect(mutations.update).toHaveBeenCalledExactlyOnceWith(
        { description: CORE.description, name: CORE.name, productId: CORE.id },
        expect.anything(),
      )
    })
  })

  it("says why Polar refused a change and keeps the form open", async () => {
    mutations.update.mockRejectedValueOnce(new AppError(ERROR_CODES.NOT_FOUND))
    const { user } = renderProducts()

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
    const { invalidateQueries, user } = renderProducts()

    await user.click(within(await openMenu({ product: PLAN.name, user })).getByRole("menuitem", { name: actions.archive }))
    const cancelled = await screen.findByRole("alertdialog")

    expect(
      within(cancelled).getByRole("heading", { name: formattedText({ message: archive.archive.title, values: { product: PLAN.name } }) }),
    ).toBeVisible()
    expect(within(cancelled).getByText(archive.archive.body)).toBeVisible()

    await user.click(within(cancelled).getByRole("button", { name: archive.cancel }))

    expect(mutations.archive).not.toHaveBeenCalled()

    await user.click(within(await openMenu({ product: PLAN.name, user })).getByRole("menuitem", { name: actions.archive }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: archive.archive.confirm }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        formattedText({ message: archive.archive.success, values: { product: PLAN.name } }),
      )
    })

    expect(mutations.archive).toHaveBeenCalledExactlyOnceWith({ archived: true, productId: PLAN.id }, expect.anything())
    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: POLAR_PRODUCTS_QUERY_KEY })
  })

  it("restores an archived product after confirmation", async () => {
    const { user } = renderProducts()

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

    expect(mutations.archive).toHaveBeenCalledExactlyOnceWith({ archived: false, productId: RETIRED.id }, expect.anything())
  })

  it("says why Polar refused to archive a product", async () => {
    mutations.archive.mockRejectedValueOnce(new AppError(ERROR_CODES.FORBIDDEN))
    const { user } = renderProducts()

    await user.click(within(await openMenu({ product: PLAN.name, user })).getByRole("menuitem", { name: actions.archive }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: archive.archive.confirm }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.FORBIDDEN)
    })
  })
})
