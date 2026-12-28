import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminUsersInvitationsPending } from "~/src/presentation/components/custom/admin/users/admin-users-invitations-pending"
import { AdminUsersPending } from "~/src/presentation/components/custom/admin/users/admin-users-pending"

import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

describe("admin invitations skeletons", () => {
  it.each([
    [ROUTES.ADMIN.USERS.INVITATIONS, AdminPending],
    [localizePathname({ locale: I18N.SUPPORTED_LOCALE.DE_DE, pathname: ROUTES.ADMIN.USERS.INVITATIONS }), AdminUsersPending],
  ])("renders the skeleton of the page at %s", (path, Layout) => {
    const page = markupOf(<AdminUsersInvitationsPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <Layout /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })
})
