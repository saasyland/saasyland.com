import { QueryClient } from "@tanstack/react-query"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { createPolarDiscountMutation, polarDiscountsQuery } from "~/src/integrations/polar/polar.discounts"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"

import { fill } from "~/src/lib/testing/lib/fill"
import { renderWithRouter } from "~/src/lib/testing/render/render"

import { NewPolarDiscountButton } from "~/src/presentation/components/custom/admin/products/new-polar-discount-button"

import discountsMessages from "~/messages/en-US/pages.admin.discounts.json"

const { actions, form } = discountsMessages

describe("a new discount code", () => {
  it("ends the last day at midnight in UTC when the page knows no time zone", async () => {
    vi.spyOn(createPolarDiscountMutation, "mutationFn").mockResolvedValue({ id: "disc_new" })
    const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
    queryClient.setQueryData(polarDiscountsQuery.queryKey, { discounts: [], outcome: READ_OUTCOME.READY })
    vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
    const user = userEvent.setup({ delay: null })
    renderWithRouter({
      queryClient,
      ui: (
        <IntlProvider formats={I18N.FORMATS} locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
          <NewPolarDiscountButton />
        </IntlProvider>
      ),
    })

    await user.click(await screen.findByRole("button", { name: actions.new }))
    const dialog = within(await screen.findByRole("dialog", { name: form.title }))
    await fill({ field: dialog.getByLabelText(form.name), text: "Launch week", user })
    await fill({ field: dialog.getByLabelText(form.code), text: "LAUNCH20", user })
    await fill({ field: dialog.getByLabelText(form.amounts.percentage), text: "20", user })
    await fill({ field: dialog.getByLabelText(form.endsOn), text: "2026-12-31", user })
    await user.click(dialog.getByRole("button", { name: form.create }))

    await waitFor(() => {
      expect(createPolarDiscountMutation.mutationFn).toHaveBeenCalledWith(
        expect.objectContaining({ endsAt: "2026-12-31T23:59:59.999Z" }),
        expect.anything(),
      )
    })
  })
})
