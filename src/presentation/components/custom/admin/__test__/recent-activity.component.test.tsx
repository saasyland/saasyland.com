import { screen, within } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"

import { PREVIEW_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { MILLISECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixture-date"
import { adminQueryClient, renderAdmin } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { RecentActivity } from "~/src/presentation/components/custom/admin/dashboard/recent-activity"

import dashboardMessages from "~/messages/en-US/pages.admin.dashboard.json"
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json"

const labels = dashboardMessages.activity

const ENTRY = {
  action: AUDIT_LOG_ACTION.BAN,
  actorId: "ada",
  banExpiresAt: null,
  banReason: null,
  country: null,
  createdAt: new Date(fixtureDate.getTime() - 5 * MILLISECONDS_PER_MINUTE),
  id: "entry-ban",
  role: null,
  targetId: "grace",
} satisfies Omit<AuditLog["listRow"], "actor" | "target">

const ADA = { email: "ada@example.com", name: "Ada Lovelace" }

const GRACE = { email: "grace@example.com", name: "Grace Hopper" }

const renderPanel = (rows: readonly AuditLog["listRow"][]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getAuditLogPageQuery({ pageSize: PREVIEW_PAGE_SIZE }).queryKey, { rows: [...rows], total: rows.length })
  queryClient
    .getQueryCache()
    .find({ queryKey: getAuditLogPageQuery({ pageSize: PREVIEW_PAGE_SIZE }).queryKey })
    ?.setState({ dataUpdatedAt: fixtureDate.getTime() })

  return renderAdmin({ queryClient, ui: <RecentActivity /> })
}

describe("recent activity", () => {
  it("lists the latest entries with their action, target, actor and time, and leads to the audit log", () => {
    renderPanel([
      { ...ENTRY, actor: ADA, target: GRACE },
      { ...ENTRY, action: AUDIT_LOG_ACTION.REFUND, actor: ADA, id: "entry-refund", target: undefined, targetId: "ord_refunded" },
      {
        ...ENTRY,
        action: AUDIT_LOG_ACTION.SET_ROLE,
        actor: undefined,
        actorId: "gone",
        id: "entry-role",
        role: ROLE_CODES.ADMIN,
        target: undefined,
        targetId: "removed",
      },
    ])

    const [ban, refund, role] = within(screen.getByRole("list")).getAllByRole("listitem")

    expect(ban).toHaveTextContent(`${auditLogMessages.actions.ban}Grace Hopperby Ada Lovelace5 minutes ago`)
    expect(within(present(ban)).getByRole("link", { name: "Grace Hopper" })).toHaveAttribute("href", "/admin/users/grace")
    expect(refund).toHaveTextContent(`${auditLogMessages.actions.refund}${auditLogMessages.table.targets.order}ord_refunded`)
    expect(role).toHaveTextContent(
      `${auditLogMessages.actions["set-role"]}${auditLogMessages.table.deletedAccount}by ${auditLogMessages.table.deletedAccount}`,
    )
    expect(screen.getByRole("link", { name: `View all: ${labels.title}` })).toHaveAttribute("href", "/admin/users/audit-log")
  })

  it("says nothing was recorded yet before the first staff action", () => {
    renderPanel([])

    expect(screen.getByRole("heading", { level: 2, name: labels.title })).toBeVisible()
    expect(screen.getByText(auditLogMessages.empty)).toBeVisible()
    expect(screen.queryByRole("listitem")).toBeNull()
  })
})
