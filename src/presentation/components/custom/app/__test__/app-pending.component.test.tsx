import { cleanup } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { busyMarkup, markupOf } from "~/src/platform/testing/lib/skeleton"

import { AppDeleteAccountPending } from "~/src/presentation/components/custom/app/app-delete-account-pending"
import { AppPending } from "~/src/presentation/components/custom/app/app-pending"
import { AppSettingsPending } from "~/src/presentation/components/custom/app/app-settings-pending"

import { routeTree } from "~/src/routeTree.gen"

afterEach(cleanup)

describe("customer app skeletons", () => {
  it.each(["/app/settings", "/ja-JP/app/settings"])("renders the settings skeleton at %s", (path) => {
    const page = markupOf(<AppSettingsPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <AppPending /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })

  it("renders the account deletion skeleton on the page the deletion link opens", () => {
    const page = markupOf(<AppDeleteAccountPending />)
    const { container } = renderWithRouter({
      router: createTestRouter({ path: "/app/settings/delete-account?token=abc", routeTree }),
      ui: <AppPending />,
    })

    expect(busyMarkup(container)).toBe(page)
  })

  it("renders only the app chrome for a path without a page skeleton", () => {
    const { container } = renderWithRouter({ router: createTestRouter({ path: "/app/unknown", routeTree }), ui: <AppPending /> })

    expect(container.firstElementChild).not.toBeNull()
    expect(container.querySelector('[aria-busy="true"]')).toBeNull()
  })
})
