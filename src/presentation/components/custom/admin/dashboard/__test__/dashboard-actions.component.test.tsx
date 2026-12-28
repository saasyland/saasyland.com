import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ADMIN_NAVIGATION } from "~/src/modules/_core/constants/admin-navigation"

import { renderWithRouter } from "~/src/lib/testing/render/render"

import { adminQueryClient } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { DashboardActions } from "~/src/presentation/components/custom/admin/dashboard/actions"
import { AdminDashboardPending } from "~/src/presentation/components/custom/admin/dashboard/admin-dashboard-pending"

const TEST_ACTION = await vi.hoisted(async () => {
  const { FileDown } = await import("lucide-react")
  const { ROUTES } = await import("~/src/routes")

  return {
    icon: FileDown,
    label: "navigation.reports.dashboard.exportReport",
    permission: { admin: ["access"] },
    to: ROUTES.ADMIN.SETTINGS,
  } as const
})

const TEST_ACTION_LABEL = "Export report"

vi.mock(import("~/src/modules/_core/constants/admin-navigation"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ADMIN_NAVIGATION: Object.assign(actual.ADMIN_NAVIGATION, { DASHBOARD_ACTIONS: [TEST_ACTION] }) }
})

const messages = {
  navigation: { reports: { dashboard: { exportReport: TEST_ACTION_LABEL } } },
}

describe("dashboard actions", () => {
  it("links every action of the list, labelled by its message key, and nothing else", () => {
    renderWithRouter({
      queryClient: adminQueryClient(),
      ui: (
        <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
          <DashboardActions />
        </IntlProvider>
      ),
    })

    expect(screen.getByRole("link", { name: TEST_ACTION_LABEL })).toHaveAttribute("href", TEST_ACTION.to)
    expect(screen.getAllByRole("link")).toHaveLength(ADMIN_NAVIGATION.DASHBOARD_ACTIONS.length)
    expect(screen.queryByRole("button")).toBeNull()
  })

  it("draws a button placeholder for every action and one for the period", () => {
    const { container } = renderWithRouter({ queryClient: adminQueryClient(), ui: <AdminDashboardPending /> })

    expect(container.querySelectorAll(".h-9.w-32.rounded-md")).toHaveLength(ADMIN_NAVIGATION.DASHBOARD_ACTIONS.length + 1)
  })
})
