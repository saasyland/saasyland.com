import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { busyMarkup, markupOf } from "~/src/platform/testing/lib/skeleton"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { AUDIT_LOG_ACTION } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"

import { Route as UsersLayoutRoute } from "~/src/routes/admin.users"
import { Route as AuditLogRoute } from "~/src/routes/admin.users.audit-log"

import { downloadFile } from "~/src/lib/download"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixture-date"
import { adminQueryClient, renderAdminPage } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminUsersAuditLogPending } from "~/src/presentation/components/custom/admin/users/admin-users-audit-log-pending"
import { AdminUsersPending } from "~/src/presentation/components/custom/admin/users/admin-users-pending"
import { clearStoredLayouts } from "~/src/presentation/components/custom/data-grid/__test__/fixtures/data-grid"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import countriesMessages from "~/messages/en-US/countries.json"
import navigationAuthMessages from "~/messages/en-US/navigation.auth.json"
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json"
import usersMessages from "~/messages/en-US/pages.admin.users.json"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("@tanstack/react-router"), async (importOriginal) => {
  const { memo } = await import("react")

  return { ...(await importOriginal()), Outlet: memo(() => null) }
})

vi.mock(import("~/src/lib/download"), { spy: true })

vi.mock(import("~/src/hooks/use-mobile"), () => ({ useIsMobile: () => false }))

const { actions, details, table } = auditLogMessages
const GRACE = { email: "grace@example.com", name: "Grace Hopper" }
const ADA = { email: "ada@example.com", name: "Ada Lovelace" }
const FIXTURE_MOMENT = fixtureDate.toISOString()

const entry = (overrides: Partial<AuditLog["listRow"]> = {}): AuditLog["listRow"] => ({
  action: AUDIT_LOG_ACTION.IMPERSONATE,
  actor: GRACE,
  actorId: "grace",
  banExpiresAt: null,
  banReason: null,
  country: null,
  createdAt: fixtureDate,
  id: "entry",
  role: null,
  target: ADA,
  targetId: "ada",
  ...overrides,
})

const withoutAccounts = (row: AuditLog["listRow"]): AuditLog["listRow"] => ({
  ...row,
  actor: undefined,
  actorId: "gone",
  target: undefined,
  targetId: "gone",
})

const ENTRIES = [
  entry({ action: AUDIT_LOG_ACTION.BAN, banExpiresAt: fixtureDate, banReason: "Card testing", country: "DE", id: "ban" }),
  entry({ action: AUDIT_LOG_ACTION.BAN, id: "permanent-ban" }),
  entry({ action: AUDIT_LOG_ACTION.SET_ROLE, id: "promotion", role: ROLE_CODES.ADMIN }),
  entry({ action: AUDIT_LOG_ACTION.SET_ROLE, id: "external", role: "external-role" }),
  withoutAccounts(entry({ action: AUDIT_LOG_ACTION.DELETE, id: "deletion" })),
]

const cellsOf = (row: HTMLElement): string[] =>
  within(row)
    .getAllByRole("cell")
    .map((cell) => matchedText(cell.textContent))

const renderAuditLog = (rows: readonly AuditLog["listRow"][]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getAuditLogPageQuery().queryKey, { rows: [...rows], total: rows.length })
  queryClient.setQueryData(getAuditLogPageQuery({ pageSize: MAX_PAGE_SIZE }).queryKey, { rows: [...rows], total: rows.length })

  return renderAdminPage({ Page: AuditLogRoute.options.component, path: "/admin/users/audit-log", queryClient })
}

afterEach(() => {
  vi.restoreAllMocks()
  clearStoredLayouts()
})

describe("audit log page", () => {
  it("selects the audit log tab", () => {
    renderAdminPage({ Page: UsersLayoutRoute.options.component, path: "/admin/users/audit-log" })

    expect(screen.getByRole("tab", { name: navigationAuthMessages.userTabs.auditLog })).toHaveAttribute("aria-selected", "true")
  })

  it("lists who did what to which account, with the reason and end of a ban and the new role, and links the accounts that still exist", () => {
    renderAuditLog(ENTRIES)

    expect(screen.getByRole("heading", { level: 2, name: auditLogMessages.title })).toBeVisible()

    const [, ban, permanentBan, promotion, external, deletion] = screen.getAllByRole("row")
    const [promotionDetails] = cellsOf(present(promotion)).toReversed()
    const [externalDetails] = cellsOf(present(external)).toReversed()
    const when = "Jan 1, 2025, 12:00 PM UTC"
    const people = `${GRACE.name}${GRACE.email}${ADA.name}${ADA.email}`

    expect(cellsOf(present(ban))).toStrictEqual([
      "",
      when,
      actions.ban,
      `${GRACE.name}${GRACE.email}`,
      `${ADA.name}${ADA.email}`,
      `Card testingUntil Jan 1, 2025`,
    ])
    expect(cellsOf(present(permanentBan)).slice(3).join("")).toBe(`${people}${details.noReason}${details.permanent}`)
    expect(promotionDetails).toBe(`New role: ${usersMessages.filters.role.options.admin}`)
    expect(externalDetails).toBe("New role: external-role")
    expect(cellsOf(present(deletion)).slice(2)).toStrictEqual([
      actions.delete,
      `${table.deletedAccount}gone`,
      `${table.deletedAccount}gone`,
      table.none,
    ])
    expect(within(present(ban)).getByRole("link", { name: ADA.name })).toHaveAttribute("href", "/admin/users/ada")
    expect(within(present(ban)).getByRole("link", { name: GRACE.name })).toHaveAttribute("href", "/admin/users/grace")
  })

  it("names the order a refund and the newsletter issue a send apply to by their IDs", () => {
    renderAuditLog([
      { ...entry({ action: AUDIT_LOG_ACTION.REFUND, id: "refund", targetId: "order-1" }), target: undefined },
      { ...entry({ action: AUDIT_LOG_ACTION.SEND_NEWSLETTER, id: "newsletter", targetId: "issue-1" }), target: undefined },
    ])

    const [, refund, newsletter] = screen.getAllByRole("row")

    expect(cellsOf(present(refund)).slice(2, 5)).toStrictEqual([
      actions.refund,
      `${GRACE.name}${GRACE.email}`,
      `${table.targets.order}order-1`,
    ])
    expect(cellsOf(present(newsletter)).slice(2, 5)).toStrictEqual([
      actions["send-newsletter"],
      `${GRACE.name}${GRACE.email}`,
      `${table.targets["newsletter-issue"]}issue-1`,
    ])
  })

  it("shows the request's country when the admin turns the column on", async () => {
    const user = userEvent.setup()
    renderAuditLog(ENTRIES.slice(0, 2))

    await user.click(screen.getByRole("button", { name: gridMessages.toolbar.columns }))
    await user.click(screen.getByRole("menuitemcheckbox", { name: table.headers.country }))
    await user.keyboard("{Escape}")

    const [, ban, permanentBan] = screen.getAllByRole("row", { hidden: true })
    const [banCountry] = cellsOf(present(ban)).toReversed()
    const [permanentBanCountry] = cellsOf(present(permanentBan)).toReversed()

    expect(banCountry).toBe(countriesMessages.DE)
    expect(permanentBanCountry).toBe(table.noCountry)
  })

  it("filters by time, action, actor and account, and offers every action", async () => {
    const user = userEvent.setup()
    renderAuditLog([])

    expect(screen.getByRole("searchbox", { name: auditLogMessages.search })).toBeVisible()

    await user.click(screen.getByRole("button", { name: gridMessages.filters.filter }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual([
      table.headers.createdAt,
      table.headers.action,
      table.headers.actor,
      table.headers.target,
    ])

    await user.click(screen.getByRole("option", { name: table.headers.action }))

    expect(screen.getAllByRole("option").map((option) => option.textContent)).toStrictEqual([
      actions.create,
      actions.update,
      actions["set-password"],
      actions.ban,
      actions.unban,
      actions["set-role"],
      actions["revoke-session"],
      actions["revoke-sessions"],
      actions.impersonate,
      actions["stop-impersonating"],
      actions.delete,
      actions.invite,
      actions["revoke-invitation"],
      actions["update-business-profile"],
      actions.refund,
      actions["send-newsletter"],
      actions["replace-licence-key"],
      actions["assign-licence"],
      actions["resend-purchase-confirmation"],
      actions["revoke-licence"],
    ])
  })

  it("says that nothing is recorded yet while no filter is set", () => {
    renderAuditLog([])

    expect(screen.getByRole("status")).toHaveTextContent(auditLogMessages.empty)
  })

  it("exports each entry with its accounts, action, details and country", async () => {
    vi.mocked(downloadFile).mockReset().mockReturnValue()
    const user = userEvent.setup()
    renderAuditLog([present(ENTRIES.find(({ id }) => id === "ban")), withoutAccounts(entry())])

    await user.click(screen.getByRole("button", { name: gridMessages.toolbar.columns }))
    await user.click(screen.getByRole("menuitemcheckbox", { name: table.headers.country }))
    await user.keyboard("{Escape}")
    await waitFor(() => {
      expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    })
    await user.click(screen.getByRole("button", { name: gridMessages.toolbar.export }))

    await waitFor(() => {
      expect(downloadFile).toHaveBeenCalledOnce()
    })

    const [exported] = present(vi.mocked(downloadFile).mock.lastCall)

    expect(exported.content.split("\r\n")).toStrictEqual([
      "﻿Time,Action,By,Target,Details,Country",
      `${FIXTURE_MOMENT},Banned,Grace Hopper <grace@example.com>,Ada Lovelace <ada@example.com>,"Card testing · Until Jan 1, 2025",DE`,
      `${FIXTURE_MOMENT},Impersonation started,gone,gone,,`,
      "",
    ])
  })
})

describe("audit log skeleton", () => {
  it.each([
    ["/admin/users/audit-log", AdminPending],
    ["/pl-PL/admin/users/audit-log", AdminUsersPending],
  ])("renders the skeleton of the page at %s", (path, Layout) => {
    const page = markupOf(<AdminUsersAuditLogPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <Layout /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })
})
