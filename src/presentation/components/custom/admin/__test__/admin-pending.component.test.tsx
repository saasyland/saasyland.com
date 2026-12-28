import { cleanup } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { busyMarkup } from "~/src/lib/testing/lib/skeleton"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { adminQueryClient, breadcrumbDividers } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminDashboardPending } from "~/src/presentation/components/custom/admin/dashboard/admin-dashboard-pending"
import { SettingsPending } from "~/src/presentation/components/custom/settings/settings-pending"

import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

describe("admin skeletons", () => {
  it.each([
    [ROUTES.ADMIN.INDEX, AdminDashboardPending],
    ["/de-DE/admin/settings", SettingsPending],
  ])("renders the skeleton of the page at %s", (path, Page) => {
    const queryClient = adminQueryClient()
    const router = createTestRouter({ path, routeTree })
    const page = renderWithRouter({ queryClient, router, ui: <Page /> }).container.innerHTML
    cleanup()
    const { container } = renderWithRouter({ queryClient, router, ui: <AdminPending /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })

  it("renders only the layout chrome at /admin/unknown", () => {
    const { container } = renderWithRouter({ router: createTestRouter({ path: "/admin/unknown", routeTree }), ui: <AdminPending /> })

    expect(container.firstElementChild).not.toBeNull()
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
  })

  it.each([
    [ROUTES.ADMIN.INDEX, 1],
    ["/admin/unknown/create", 0],
  ])("draws the breadcrumb trail of %s", (path, dividers) => {
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <AdminPending /> })

    expect(breadcrumbDividers(container)).toHaveLength(dividers)
  })
})
