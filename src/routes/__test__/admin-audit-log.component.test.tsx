import { screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import { getAuditLogPageQuery } from "~/src/modules/audit-log/use-cases/get-audit-log"

import { bodyRows, cellsOf, exportedLines, showColumn } from "~/src/routes/__test__/fixtures/admin-grid"

import { downloadFile } from "~/src/lib/files/download"
import { present } from "~/src/lib/testing/lib/present"
import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { renderPage } from "~/src/lib/testing/render/page"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { AdminUsersAuditLogPending } from "~/src/presentation/components/custom/admin/users/admin-users-audit-log-pending"
import { AdminUsersPending } from "~/src/presentation/components/custom/admin/users/admin-users-pending"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import countriesMessages from "~/messages/en-US/countries.json"
import navigationAuthMessages from "~/messages/en-US/navigation.auth.json"
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json"
import usersMessages from "~/messages/en-US/pages.admin.users.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("~/src/lib/files/download"), { spy: true })

const { actions, details, table } = auditLogMessages
const GRACE = { email: "grace@example.com", name: "Grace Hopper" }
const ADA = { email: "ada@example.com", name: "Ada Lovelace" }
const FIXTURE_MOMENT = fixtureDate.toISOString()

const entry = (overrides: Partial<AuditLog["listRow"]> = {}): AuditLog["listRow"] => ({
  action: AUDIT_LOG.ACTION.IMPERSONATE,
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
  entry({ action: AUDIT_LOG.ACTION.BAN, banExpiresAt: fixtureDate, banReason: "Card testing", country: "DE", id: "ban" }),
  entry({ action: AUDIT_LOG.ACTION.BAN, id: "permanent-ban" }),
  entry({ action: AUDIT_LOG.ACTION.SET_ROLE, id: "promotion", role: AUTH.ROLE.ADMIN }),
  entry({ action: AUDIT_LOG.ACTION.SET_ROLE, id: "external", role: "external-role" }),
  withoutAccounts(entry({ action: AUDIT_LOG.ACTION.DELETE, id: "deletion" })),
]

const renderAuditLog = (rows: AuditLog["listRow"][]) =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: ROUTES.ADMIN.USERS.AUDIT_LOG,

    seed: (queryClient) => {
      queryClient.setQueryData(getAuditLogPageQuery().queryKey, { readAt: fixtureDate, rows, total: rows.length })
      queryClient.setQueryData(getAuditLogPageQuery({ pageSize: PAGINATION.PAGE_SIZE.MAX }).queryKey, {
        readAt: fixtureDate,
        rows,
        total: rows.length,
      })
    },
  })

describe("audit log page", () => {
  it("selects the audit log tab", async () => {
    await renderAuditLog([])

    expect(screen.getByRole("tab", { name: navigationAuthMessages.userTabs.auditLog })).toHaveAttribute("aria-selected", "true")
  })

  it("lists who did what to which account, with the reason and end of a ban and the new role, and links the accounts that still exist", async () => {
    await renderAuditLog(ENTRIES)

    expect(screen.getByRole("heading", { level: 2, name: auditLogMessages.title })).toBeVisible()

    const [ban, permanentBan, promotion, external, deletion] = bodyRows()
    const when = "Jan 1, 2025, 1:00 PM GMT+1"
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
    expect(cellsOf(present(promotion)).at(-1)).toBe(`New role: ${usersMessages.filters.role.options.admin}`)
    expect(cellsOf(present(external)).at(-1)).toBe("New role: external-role")
    expect(cellsOf(present(deletion)).slice(2)).toStrictEqual([
      actions.delete,
      `${table.deletedAccount}gone`,
      `${table.deletedAccount}gone`,
      table.none,
    ])
    expect(within(present(ban)).getByRole("link", { name: ADA.name })).toHaveAttribute("href", `${ROUTES.ADMIN.USERS.INDEX}/ada`)
    expect(within(present(ban)).getByRole("link", { name: GRACE.name })).toHaveAttribute("href", `${ROUTES.ADMIN.USERS.INDEX}/grace`)
  })

  it("names the order a refund and the newsletter issue a send apply to by their IDs", async () => {
    await renderAuditLog([
      { ...entry({ action: AUDIT_LOG.ACTION.REFUND, id: "refund", targetId: "order-1" }), target: undefined },
      { ...entry({ action: AUDIT_LOG.ACTION.SEND_NEWSLETTER, id: "newsletter", targetId: "issue-1" }), target: undefined },
    ])

    const [refund, newsletter] = bodyRows()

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
    const { user } = await renderAuditLog(ENTRIES.slice(0, 2))

    await showColumn({ name: table.headers.country, user })

    const [ban, permanentBan] = bodyRows()

    expect(cellsOf(present(ban)).at(-1)).toBe(countriesMessages.DE)
    expect(cellsOf(present(permanentBan)).at(-1)).toBe(table.noCountry)
  })

  it("filters by time, action, actor and account, and offers every action", async () => {
    const { user } = await renderAuditLog([])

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

  it("says that nothing is recorded yet while no filter is set", async () => {
    await renderAuditLog([])

    expect(screen.getByRole("status")).toHaveTextContent(auditLogMessages.empty)
  })

  it("exports each entry with its accounts, action, details and country", async () => {
    vi.mocked(downloadFile).mockReturnValue()
    const { user } = await renderAuditLog([present(ENTRIES[0]), withoutAccounts(entry())])

    await showColumn({ name: table.headers.country, user })

    await expect(exportedLines(user)).resolves.toStrictEqual([
      "Time,Action,By,Target,Details,Country",
      `${FIXTURE_MOMENT},Banned,Grace Hopper <grace@example.com>,Ada Lovelace <ada@example.com>,"Card testing · Until Jan 1, 2025",DE`,
      `${FIXTURE_MOMENT},Impersonation started,gone,gone,,`,
    ])
  })
})

describe("audit log skeleton", () => {
  it.each([
    [ROUTES.ADMIN.USERS.AUDIT_LOG, AdminPending],
    [localizePathname({ locale: I18N.SUPPORTED_LOCALE.PL_PL, pathname: ROUTES.ADMIN.USERS.AUDIT_LOG }), AdminUsersPending],
  ])("renders the skeleton of the page at %s", (path, Layout) => {
    const page = markupOf(<AdminUsersAuditLogPending />)
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <Layout /> })

    expect(container.querySelectorAll('[aria-busy="true"]')).toHaveLength(1)
    expect(busyMarkup(container)).toBe(page)
  })
})
