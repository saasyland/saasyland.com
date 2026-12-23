import { memo } from "react"

import type { Outlet } from "@tanstack/react-router"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { busyMarkup, markupOf } from "~/src/platform/testing/lib/skeleton"

import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminUsersInvitationsPending } from "~/src/presentation/components/custom/admin/users/admin-users-invitations-pending"
import { AdminUsersPending } from "~/src/presentation/components/custom/admin/users/admin-users-pending"

import { routeTree } from "~/src/routeTree.gen"

const outlet = vi.hoisted(() => vi.fn<() => typeof Outlet>())

vi.mock(import("@tanstack/react-router"), async (importOriginal) => ({
  ...(await importOriginal()),

  get Outlet() {
    return outlet()
  },
}))

beforeEach(() => {
  outlet.mockReturnValue(memo(() => null))
})

vi.mock(import("~/src/hooks/use-mobile"), () => ({ useIsMobile: () => false }))

describe("admin invitations skeletons", () => {
  it.each([
    ["/admin/users/invitations", AdminPending],
    ["/de-DE/admin/users/invitations", AdminUsersPending],
  ])("renders the skeleton of the page at %s", (path, Layout) => {
    const page = markupOf(<AdminUsersInvitationsPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <Layout /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })
})
