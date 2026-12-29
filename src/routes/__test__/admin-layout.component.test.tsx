import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { renderPage } from "~/src/lib/testing/render/page"

import { seedAdminQueries } from "~/src/presentation/components/custom/admin/__test__/fixtures"

import navigationMessages from "~/messages/en-US/navigation.auth.json"
import adminMessages from "~/messages/en-US/pages.admin.json"
import sidebarMessages from "~/messages/en-US/pages.admin.sidebar.json"
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

describe("admin layout", () => {
  it.each([ROUTES.ADMIN.INDEX, ROUTES.ADMIN.ORDERS.INDEX])(
    "draws the sidebar, the breadcrumbs and a wordmark that links to the home page at %s",
    async (path) => {
      await renderPage({ account: { role: AUTH.ROLE.ADMIN }, path, seed: seedAdminQueries })

      const sidebar = within(screen.getByRole("navigation", { name: sidebarMessages.navigationLabel }))

      expect(sidebar.getByRole("link", { name: navigationMessages.admin.dashboard })).toHaveAttribute("href", ROUTES.ADMIN.INDEX)
      expect(screen.getByRole("navigation", { name: adminMessages.components.breadcrumbs.home })).toBeVisible()
      expect(screen.getByRole("link", { name: APP_NAME })).toHaveAttribute("href", ROUTES.HOME)
    },
  )
})
