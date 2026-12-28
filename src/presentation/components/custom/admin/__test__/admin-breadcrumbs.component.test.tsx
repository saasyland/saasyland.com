import { screen } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { breadcrumbDividers, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminBreadcrumbs } from "~/src/presentation/components/custom/admin/admin-breadcrumbs"

import authNavigation from "~/messages/en-US/navigation.auth.json"
import coursesNavigation from "~/messages/en-US/navigation.courses.json"
import { ROUTES } from "~/src/routes"

describe("admin breadcrumbs", () => {
  it("leaves a sub-page out when its area does not name it", () => {
    const { container } = renderAdmin({ path: `${ROUTES.ADMIN.SETTINGS}/unknown`, ui: <AdminBreadcrumbs /> })

    expect(screen.getByRole("link", { name: authNavigation.admin.settings })).toHaveAttribute("href", ROUTES.ADMIN.SETTINGS)
    expect(breadcrumbDividers(container)).toHaveLength(1)
    expect(container.querySelector('[aria-current="page"]')).toBeNull()
  })

  it("names a sub-page when its area does", () => {
    const { container } = renderAdmin({ path: ROUTES.ADMIN.COURSES.CREATE, ui: <AdminBreadcrumbs /> })

    expect(screen.getByRole("link", { name: coursesNavigation.admin.courses })).toHaveAttribute("href", ROUTES.ADMIN.COURSES.INDEX)
    expect(screen.getByText(coursesNavigation.breadcrumbs.create)).toHaveAttribute("aria-current", "page")
    expect(breadcrumbDividers(container)).toHaveLength(2)
  })

  it.each([ROUTES.HOME, ROUTES.APP.INDEX])("draws nothing outside the admin console at %s", (path) => {
    const { container } = renderAdmin({ path, ui: <AdminBreadcrumbs /> })

    expect(container).toBeEmptyDOMElement()
  })
})
