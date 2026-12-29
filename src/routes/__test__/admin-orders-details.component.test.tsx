import { render, screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { READ_OUTCOME } from "~/src/modules/_core/constants/read-outcome"

import { present } from "~/src/lib/testing/lib/present"

import { renderOrder } from "~/src/presentation/components/custom/admin/payments/__test__/fixtures/order-page"
import { adminOrderDetail, adminPolarOrder } from "~/src/presentation/components/custom/admin/payments/__test__/fixtures/orders"
import { AdminOrderPending } from "~/src/presentation/components/custom/admin/payments/admin-order-pending"

import countriesMessages from "~/messages/en-US/countries.json"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json"
import { ROUTES } from "~/src/routes"

const { detail } = ordersMessages
const polarLabels = detail.polar

const valueIn = ({ term, title }: { readonly term: string; readonly title: string }) => {
  const card = present(screen.getByRole("heading", { level: 2, name: title }).closest<HTMLElement>("[data-slot=card]"))

  return within(card).getByText(term, { exact: true, selector: "dt" }).nextElementSibling
}

const valueOf = (term: string) => valueIn({ term, title: detail.mirror.title })

const polarValue = (term: string) => valueIn({ term, title: polarLabels.title })

describe("order page", () => {
  it("shows the saved copy with its account, its discount and its billing country, and links to the order in Polar", async () => {
    await renderOrder()

    expect(screen.getByRole("heading", { level: 1, name: "Complete" })).toBeVisible()
    expect(screen.getByRole("link", { name: detail.openInPolar })).toHaveAttribute(
      "href",
      "https://sandbox.polar.sh/dashboard/saasyland/sales/ord_complete",
    )
    expect(screen.getByRole("link", { name: detail.back })).toHaveAttribute("href", ROUTES.ADMIN.ORDERS.INDEX)
    expect(valueOf(detail.mirror.fields.invoiceNumber)).toHaveTextContent("SAASY-0001")
    expect(valueOf(detail.mirror.fields.subscription)).toHaveTextContent(detail.none)
    expect(valueOf(detail.mirror.fields.customerId)).toHaveTextContent("cus_ada")
    expect(valueOf(detail.mirror.fields.discount)).toHaveTextContent("Launch week (LAUNCH)")
    expect(valueOf(detail.mirror.fields.discountAmount)).toHaveTextContent("$49.75")
    expect(valueOf(detail.mirror.fields.billingCountry)).toHaveTextContent(countriesMessages.DE)
    expect(screen.getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/admin/users/ada")
  })

  it("shows Polar's live payment with its discount code, country, invoice and disputes", async () => {
    await renderOrder()

    expect(polarValue(polarLabels.amounts.subtotal)).toHaveTextContent("$248.75")
    expect(polarValue(polarLabels.amounts.discount)).toHaveTextContent("$49.75")
    expect(polarValue(polarLabels.amounts.refundedTax)).toHaveTextContent("$1.60")
    expect(polarValue(polarLabels.fields.discountName)).toHaveTextContent("Launch week (LAUNCH)")
    expect(polarValue(polarLabels.fields.billingCountry)).toHaveTextContent(countriesMessages.DE)
    expect(polarValue(polarLabels.fields.billingName)).toHaveTextContent("Ada GmbH")
    expect(screen.getByRole("heading", { level: 2, name: detail.disputes.title })).toBeVisible()
    expect(screen.getByText(detail.disputes.none)).toBeVisible()
    expect(screen.getByRole("link", { name: polarLabels.invoice })).toHaveAttribute(
      "href",
      "https://sandbox.polar.sh/invoices/ord_complete.pdf",
    )
  })

  it("names a discount without a code and says what Polar did not give", async () => {
    await renderOrder({
      order: adminOrderDetail({ billingCountry: undefined, discount: undefined, invoiceNumber: null, subscriptionId: "sub_monthly" }),
      polar: {
        ...adminPolarOrder(),
        billingCountry: undefined,
        billingName: null,
        customerEmail: undefined,
        customerName: "",
        discountCode: null,
        invoiceUrl: undefined,
      },
    })

    expect(valueOf(detail.mirror.fields.discount)).toHaveTextContent(detail.none)
    expect(valueOf(detail.mirror.fields.discountAmount)).toHaveTextContent(detail.none)
    expect(valueOf(detail.mirror.fields.billingCountry)).toHaveTextContent(detail.none)

    expect(polarValue(polarLabels.fields.discountName)).toHaveTextContent("Launch week")
    expect(polarValue(polarLabels.fields.billingCountry)).toHaveTextContent(detail.none)
    expect(polarValue(polarLabels.fields.billingName)).toHaveTextContent(detail.none)
    expect(polarValue(polarLabels.fields.customerEmail)).toHaveTextContent(detail.none)
    expect(polarValue(polarLabels.fields.customerName)).toHaveTextContent(detail.none)
    expect(valueOf(detail.mirror.fields.invoiceNumber)).toHaveTextContent(detail.none)
    expect(valueOf(detail.mirror.fields.subscription)).toHaveTextContent("sub_monthly")
    expect(screen.getByText(polarLabels.noInvoice)).toBeVisible()
  })

  it("says when the saved copy does not hold the discount and billing country yet", async () => {
    await renderOrder({
      order: adminOrderDetail({ billingCountry: undefined, discount: undefined, termsCopied: false }),
      polar: adminPolarOrder(),
    })

    for (const field of [detail.mirror.fields.discount, detail.mirror.fields.discountAmount, detail.mirror.fields.billingCountry]) {
      expect(valueOf(field)).toHaveTextContent(detail.mirror.notCopied)
    }
  })

  it("says no discount applied when the order had none", async () => {
    await renderOrder({ polar: { ...adminPolarOrder(), discountCode: undefined, discountName: undefined } })

    expect(polarValue(polarLabels.fields.discountName)).toHaveTextContent(detail.none)
  })

  it("says that Polar has no name for the customer", async () => {
    await renderOrder({ polar: adminPolarOrder({ customerName: null }) })

    expect(polarValue(polarLabels.fields.customerName)).toHaveTextContent(detail.none)
  })

  it("says no discount applied when Polar gives a code without a discount's name", async () => {
    await renderOrder({ polar: adminPolarOrder({ discountName: undefined }) })

    expect(polarValue(polarLabels.fields.discountName)).toHaveTextContent(detail.none)
    expect(polarValue(polarLabels.fields.discountName)).not.toHaveTextContent("LAUNCH")
  })

  it("keeps the saved copy and says so when Polar cannot be read, and says when no account matches", async () => {
    await renderOrder({ order: adminOrderDetail({ user: null }), polar: { outcome: READ_OUTCOME.UNAVAILABLE } })

    expect(screen.getByRole("status")).toHaveTextContent(polarLabels.unavailable.title)
    expect(screen.queryByText(polarLabels.amounts.subtotal)).toBeNull()
    expect(valueOf(detail.mirror.fields.total)).toHaveTextContent("$199.00")
    expect(screen.getByText(detail.account.none)).toBeVisible()
  })

  it("renders its skeleton while the order loads", () => {
    const { container } = render(<AdminOrderPending />)

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
  })
})
