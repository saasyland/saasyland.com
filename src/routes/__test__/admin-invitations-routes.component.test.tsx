import type * as RouterModule from "@tanstack/react-router"
import { describe, expect, it, vi } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { busyMarkup, markupOf } from "~/src/platform/testing/lib/skeleton"

import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminUsersInvitationsPending } from "~/src/presentation/components/custom/admin/users/admin-users-invitations-pending"
import { AdminUsersPending } from "~/src/presentation/components/custom/admin/users/admin-users-pending"

import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("~/src/hooks/use-mobile"), () => ({ useIsMobile: () => false }))
vi.mock("@tanstack/react-router", async (importOriginal) => ({ ...(await importOriginal<typeof RouterModule>()), Outlet: () => null }))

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
