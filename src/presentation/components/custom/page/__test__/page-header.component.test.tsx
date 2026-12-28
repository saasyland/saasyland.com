import { linkOptions } from "@tanstack/react-router"
import { screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { renderWithRouter } from "~/src/lib/testing/render/render"

import { PageHeader } from "~/src/presentation/components/custom/page/page-header"

import { ROUTES } from "~/src/routes"

const TITLE = "Orders"

describe(PageHeader, () => {
  it("draws the title alone, above the rule, when the page gives nothing else", () => {
    renderWithRouter({ ui: <PageHeader title={TITLE} /> })

    expect(screen.getByRole("heading", { level: 1, name: TITLE })).toBeVisible()
    expect(screen.getByRole("banner").textContent).toBe(TITLE)
    expect(screen.getByRole("banner")).toHaveClass("pb-6")
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
  })

  it("draws the way back, the description, the page's own line, its actions and its tabs, which sit on the rule", () => {
    renderWithRouter({
      ui: (
        <PageHeader
          actions={<button type="button">Refund</button>}
          back={{ label: "All orders", link: linkOptions({ to: ROUTES.ADMIN.ORDERS.INDEX }) }}
          className="mb-4"
          description="Every order of the shop"
          tabs={<nav aria-label="Views" />}
          title={TITLE}
        >
          <output>Paid</output>
        </PageHeader>
      ),
    })

    expect(screen.getByRole("link", { name: "All orders" })).toHaveAttribute("href", ROUTES.ADMIN.ORDERS.INDEX)
    expect(screen.getByText("Every order of the shop")).toBeVisible()
    expect(screen.getByRole("status")).toHaveTextContent("Paid")
    expect(screen.getByRole("button", { name: "Refund" })).toBeVisible()
    expect(screen.getByRole("banner")).toContainElement(screen.getByRole("navigation", { name: "Views" }))
    expect(screen.getByRole("banner")).toHaveClass("mb-4")
    expect(screen.getByRole("banner")).not.toHaveClass("pb-6")
  })
})
