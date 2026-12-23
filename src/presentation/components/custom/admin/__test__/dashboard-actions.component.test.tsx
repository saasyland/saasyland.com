import { screen } from "@testing-library/react"
import { FileDown } from "lucide-react"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { ADMIN_DASHBOARD_ACTIONS } from "~/src/data/navigation"

import { adminQueryClient } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { DashboardActions } from "~/src/presentation/components/custom/admin/dashboard/actions"
import { AdminDashboardPending } from "~/src/presentation/components/custom/admin/dashboard/admin-dashboard-pending"

import { ROUTES } from "~/src/routes"

const dashboardActions = vi.hoisted(() => vi.fn<() => typeof ADMIN_DASHBOARD_ACTIONS>())

vi.mock(import("~/src/data/navigation"), async (importOriginal) => {
  const original = await importOriginal()
  dashboardActions.mockReturnValue(original.ADMIN_DASHBOARD_ACTIONS)

  return {
    ...original,

    get ADMIN_DASHBOARD_ACTIONS() {
      return dashboardActions()
    },
  }
})

const TEST_ACTION = {
  icon: FileDown,
  label: "navigation.reports.dashboard.exportReport",
  permission: { admin: ["access"] },
  to: ROUTES.ADMIN.SETTINGS,
} as const

const TEST_ACTION_LABEL = "Export report"

beforeEach(() => {
  dashboardActions.mockReturnValue([TEST_ACTION])
})

const messages = {
  navigation: { reports: { dashboard: { exportReport: TEST_ACTION_LABEL } } },
}

describe("dashboard actions", () => {
  it("links every action of the list, labelled by its message key, and nothing else", () => {
    renderWithRouter({
      queryClient: adminQueryClient(),
      ui: (
        <IntlProvider locale="en-US" messages={messages} timeZone="UTC">
          <DashboardActions />
        </IntlProvider>
      ),
    })

    expect(screen.getByRole("link", { name: TEST_ACTION_LABEL })).toHaveAttribute("href", TEST_ACTION.to)
    expect(screen.getAllByRole("link")).toHaveLength(ADMIN_DASHBOARD_ACTIONS.length)
    expect(screen.queryByRole("button")).toBeNull()
  })

  it("draws a button placeholder for every action and one for the period", () => {
    const { container } = renderWithRouter({ queryClient: adminQueryClient(), ui: <AdminDashboardPending /> })

    expect(container.querySelectorAll(".h-9.w-32.rounded-md")).toHaveLength(ADMIN_DASHBOARD_ACTIONS.length + 1)
  })
})
