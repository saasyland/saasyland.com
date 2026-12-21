import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { MILLISECONDS_PER_DAY } from "~/src/modules/_core/constants/time"
import { getUsersPageQuery } from "~/src/modules/user/use-cases/get-users"
import type { User } from "~/src/modules/user/user.types"

import { adminUser } from "~/src/presentation/components/custom/admin/__test__/auth.fixtures"
import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixture-date"
import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { NewestUsers } from "~/src/presentation/components/custom/admin/dashboard/newest-users"

import statusLabels from "~/messages/en-US/components.custom.user-status-badge.json"
import dashboardMessages from "~/messages/en-US/pages.admin.dashboard.json"

const labels = dashboardMessages.users

const renderPanel = (rows: readonly User["select"][]) => {
  const queryClient = adminQueryClient()
  const { queryKey } = getUsersPageQuery({ pageSize: PREVIEW_PAGE_SIZE })
  queryClient.setQueryData(queryKey, { pendingVerification: 0, rows: [...rows], total: rows.length })
  queryClient
    .getQueryCache()
    .find({ queryKey })
    ?.setState({ dataUpdatedAt: fixtureDate.getTime() + MILLISECONDS_PER_DAY })

  return renderAdmin({ queryClient, ui: <NewestUsers /> })
}

describe("newest users", () => {
  it("lists the newest accounts with their avatar, profile link, address, status and when they joined", () => {
    renderPanel([
      adminUser(),
      adminUser({ emailVerified: false, id: "grace", image: "https://example.com/grace.png", name: "Grace Hopper" }),
      adminUser({ banned: true, id: "mallory", name: "Mallory" }),
    ])

    const [ada, grace, mallory] = within(screen.getByRole("list")).getAllByRole("listitem")

    expect(within(present(ada)).getByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/admin/users/ada")
    expect(ada).toHaveTextContent("ALAda Lovelaceada@example.com1 day ago")
    expect(grace).toHaveTextContent(statusLabels.pending)
    expect(mallory).toHaveTextContent(statusLabels.banned)
    expect(screen.getByRole("link", { name: `View all: ${labels.title}` })).toHaveAttribute("href", "/admin/users/all")
  })

  it("says so before anyone has an account", () => {
    renderPanel([])

    expect(screen.getByText(labels.empty.title)).toBeVisible()
    expect(screen.queryByRole("listitem")).toBeNull()
  })
})
