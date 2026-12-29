import { QueryClient } from "@tanstack/react-query"
import { cleanup } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { AppDeleteAccountPending } from "~/src/presentation/components/custom/app/app-delete-account-pending"
import { AppPending } from "~/src/presentation/components/custom/app/app-pending"
import { SettingsPending } from "~/src/presentation/components/custom/settings/settings-pending"

import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

describe("customer app skeletons", () => {
  it.each([ROUTES.APP.SETTINGS.INDEX, "/ja-JP/app/settings"])("renders the settings skeleton at %s", (path) => {
    const queryClient = new QueryClient()
    const page = renderWithRouter({ queryClient, ui: <SettingsPending /> }).container.innerHTML
    cleanup()
    const { container } = renderWithRouter({ queryClient, router: createTestRouter({ path, routeTree }), ui: <AppPending /> })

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
