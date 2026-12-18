import { screen, within } from "@testing-library/react"
import { createTranslator } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { POLAR_DISPUTE_STATUS } from "~/src/integrations/polar/polar.constants"
import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { POLAR_READ } from "~/src/modules/order/order.constants"
import type { Order } from "~/src/modules/order/order.types"
import { orderPolarQuery } from "~/src/modules/order/use-cases/get-order-polar"

import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { OrderDisputes } from "~/src/presentation/components/custom/admin/payments/order-disputes"

import authDatesMessages from "~/messages/en-US/auth.dates.json"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json"

const labels = ordersMessages.detail.disputes
const OPENED_AT = new Date("2026-11-20T10:00:00.000Z")
const EVIDENCE_DUE_BY = "2026-11-27T10:00:00.000Z"
const EVIDENCE_DUE_AT = new Date(EVIDENCE_DUE_BY)

const dates = createTranslator({ formats: I18N.FORMATS, locale: "en-US", messages: authDatesMessages, timeZone: I18N.DEFAULT_TIMEZONE })
const dateTime = (value: Date): string => dates("dateTime", { value })

const dispute = (overrides: Partial<Order["dispute"]> = {}): Order["dispute"] => ({
  amount: { amount: 236.81, currency: "USD" },
  evidenceDueBy: null,
  id: "dsp_lost",
  openedAt: OPENED_AT,
  reason: "product_not_received",
  status: POLAR_DISPUTE_STATUS.LOST,
  ...overrides,
})

const ORDER_ID = "ord_disputed"

const renderDisputes = (disputes: Order["polarDetail"]["disputes"]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(orderPolarQuery({ orderId: ORDER_ID }).queryKey, { disputes, polar: { read: POLAR_READ.UNAVAILABLE } })

  return renderAdmin({ queryClient, ui: <OrderDisputes orderId={ORDER_ID} /> })
}

const card = async (): Promise<HTMLElement> => {
  const heading = await screen.findByRole("heading", { level: 2, name: labels.title })

  const container = heading.closest<HTMLElement>("[data-slot=card]")
  if (container === null) {
    throw new Error("The disputes heading is outside a card")
  }

  return container
}

const detailsOf = (item: HTMLElement): Record<string, string> =>
  Object.fromEntries(
    within(item)
      .getAllByRole("term")
      .map((term) => [matchedText(term.textContent), matchedText(term.nextElementSibling?.textContent ?? "")]),
  )

describe("payment disputes on the order page", () => {
  it("lists each dispute with its status, amount, opening time, reason in words and evidence deadline, and what it means for a licence", async () => {
    renderDisputes({
      disputes: [
        dispute({ evidenceDueBy: EVIDENCE_DUE_BY, id: "dsp_open", reason: null, status: POLAR_DISPUTE_STATUS.NEEDS_RESPONSE }),
        dispute(),
      ],
      read: POLAR_READ.AVAILABLE,
    })

    const [open, lost] = within(await card()).getAllByRole("listitem")
    if (open === undefined || lost === undefined) {
      throw new Error("Both disputes must be listed")
    }

    expect(within(open).getByText(labels.status.needs_response)).toBeVisible()
    expect(within(open).getByText("dsp_open")).toBeVisible()
    expect(detailsOf(open)).toStrictEqual({
      [labels.fields.amount]: "$236.81",
      [labels.fields.evidenceDueBy]: matchedText(dateTime(EVIDENCE_DUE_AT)),
      [labels.fields.openedAt]: matchedText(dateTime(OPENED_AT)),
      [labels.fields.reason]: ordersMessages.detail.none,
    })
    expect(within(lost).getByText(labels.status.lost)).toBeVisible()
    expect(detailsOf(lost)).toMatchObject({
      [labels.fields.evidenceDueBy]: ordersMessages.detail.none,
      [labels.fields.reason]: "product not received",
    })
    expect(within(await card()).getByText(labels.licence)).toBeVisible()
  })

  it("says when no dispute was opened on the payment", async () => {
    renderDisputes({ disputes: [], read: POLAR_READ.AVAILABLE })

    expect(within(await card()).getByText(labels.none)).toBeVisible()
    expect(screen.queryByText(labels.licence)).toBeNull()
  })

  it("explains, without an error, that Polar did not share the disputes", async () => {
    renderDisputes({ read: POLAR_READ.UNAVAILABLE })

    const status = within(await card()).getByRole("status")
    expect(status).toHaveTextContent(labels.unavailable.title)
    expect(status).toHaveTextContent(labels.unavailable.description)
  })
})
