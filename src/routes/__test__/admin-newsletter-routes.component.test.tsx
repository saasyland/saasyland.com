import { screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { getNewsletterIssuesPageQuery } from "~/src/modules/newsletter-issue/use-cases/get-newsletter-issues"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { listNewsletterSubscribersPageQuery } from "~/src/modules/newsletter-subscriber/use-cases/list-newsletter-subscribers"

import { bodyRows, cellsOf, exportedLines, showColumn } from "~/src/routes/__test__/fixtures/admin-grid"

import { downloadFile } from "~/src/lib/files/download"
import { present } from "~/src/lib/testing/lib/present"
import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"
import { renderPage } from "~/src/lib/testing/render/page"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import { newsletterSubscriberRow } from "~/src/presentation/components/custom/admin/newsletter/__test__/fixtures/newsletter"
import { AdminNewsletterComposePending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-compose-pending"
import { AdminNewsletterIssuesPending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-issues-pending"
import { AdminNewsletterPending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-pending"
import { AdminNewsletterSubscribersPending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-subscribers-pending"

import locales from "~/messages/en-US/locales.json"
import navigationMessages from "~/messages/en-US/navigation.newsletter.json"
import newsletterMessages from "~/messages/en-US/pages.admin.newsletter.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("~/src/lib/files/download"), { spy: true })

const { subscribers } = newsletterMessages
const FIXTURE_MOMENT = fixtureDate.toISOString()

const renderNewsletter = ({
  path = ROUTES.ADMIN.NEWSLETTER.INDEX,
  rows = [],
}: {
  readonly path?: string
  readonly rows?: NewsletterSubscriber["listRow"][]
} = {}) =>
  renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path,

    seed: (queryClient) => {
      const page = { rows, total: rows.length }
      queryClient.setQueryData(listNewsletterSubscribersPageQuery().queryKey, page)
      queryClient.setQueryData(listNewsletterSubscribersPageQuery({ pageSize: PAGINATION.PAGE_SIZE.MAX }).queryKey, page)
      queryClient.setQueryData(getNewsletterIssuesPageQuery().queryKey, { rows: [], total: 0 })
    },
  })

beforeEach(() => {
  vi.mocked(downloadFile).mockReturnValue()
})

describe("newsletter layout", () => {
  it.each([
    [ROUTES.ADMIN.NEWSLETTER.INDEX, navigationMessages.tabs.subscribers],
    [ROUTES.ADMIN.NEWSLETTER.ISSUES, navigationMessages.tabs.issues],
    [`${ROUTES.ADMIN.NEWSLETTER.INDEX}/`, navigationMessages.tabs.subscribers],
  ])("names the page, links both tabs and New issue, and selects the tab of %s", async (path, selected) => {
    await renderNewsletter({ path })

    expect(screen.getByRole("heading", { level: 1, name: newsletterMessages.title })).toBeVisible()
    expect(screen.getByRole("tab", { name: navigationMessages.tabs.subscribers })).toHaveAttribute("href", ROUTES.ADMIN.NEWSLETTER.INDEX)
    expect(screen.getByRole("tab", { name: navigationMessages.tabs.issues })).toHaveAttribute("href", ROUTES.ADMIN.NEWSLETTER.ISSUES)
    expect(screen.getByRole("tab", { selected: true })).toHaveAccessibleName(selected)
    expect(screen.getByRole("link", { name: newsletterMessages.newIssue })).toHaveAttribute("href", ROUTES.ADMIN.NEWSLETTER.COMPOSE)
  })
})

describe("newsletter subscribers", () => {
  it("lists each address with its status, sign-up and confirmation days and language", async () => {
    await renderNewsletter({
      rows: [
        newsletterSubscriberRow(),
        newsletterSubscriberRow({
          email: "grace@example.test",
          id: "subscriber-grace",
          locale: I18N.SUPPORTED_LOCALE.PL_PL,
          status: NEWSLETTER_SUBSCRIBER.STATUS.PENDING,
          subscribedAt: null,
        }),
      ],
    })

    expect(screen.getByRole("table", { name: subscribers.title })).toBeVisible()
    expect(screen.getAllByRole("columnheader").map((cell) => cell.textContent)).toStrictEqual([
      "",
      subscribers.table.email,
      subscribers.table.status,
      subscribers.table.createdAt,
      subscribers.table.subscribedAt,
      subscribers.table.locale,
    ])

    const [ada, grace] = bodyRows()

    expect(cellsOf(present(ada))).toStrictEqual([
      "",
      "ada@example.test",
      subscribers.status.subscribed,
      "Jan 1, 2025",
      "Jan 1, 2025",
      locales[I18N.DEFAULT_LOCALE],
    ])
    expect(cellsOf(present(grace))).toStrictEqual([
      "",
      "grace@example.test",
      subscribers.status.pending,
      "Jan 1, 2025",
      subscribers.notConfirmed,
      locales[I18N.SUPPORTED_LOCALE.PL_PL],
    ])
  })

  it("exports the subscribers to a CSV that a spreadsheet shows as text, formulas included", async () => {
    const { user } = await renderNewsletter({
      rows: [
        newsletterSubscriberRow({ email: "=cmd@example.test", source: NEWSLETTER_SUBSCRIBER.SOURCE.BLOG }),
        newsletterSubscriberRow({
          email: "+1@example.test",
          id: "plus",
          status: NEWSLETTER_SUBSCRIBER.STATUS.UNSUBSCRIBED,
          subscribedAt: null,
        }),
        newsletterSubscriberRow({ email: "@at@example.test", id: "at", source: NEWSLETTER_SUBSCRIBER.SOURCE.APP }),
      ],
    })

    await showColumn({ name: subscribers.table.source, user })
    const [newest] = bodyRows()

    expect(cellsOf(present(newest))).toContain(subscribers.source.blog)

    await expect(exportedLines(user)).resolves.toStrictEqual([
      [
        subscribers.table.email,
        subscribers.table.status,
        subscribers.table.createdAt,
        subscribers.table.subscribedAt,
        subscribers.table.locale,
        subscribers.table.source,
      ].join(","),
      `'=cmd@example.test,${subscribers.status.subscribed},${FIXTURE_MOMENT},${FIXTURE_MOMENT},${I18N.DEFAULT_LOCALE},${subscribers.source.blog}`,
      `'+1@example.test,${subscribers.status.unsubscribed},${FIXTURE_MOMENT},,${I18N.DEFAULT_LOCALE},${subscribers.source.footer}`,
      `'@at@example.test,${subscribers.status.subscribed},${FIXTURE_MOMENT},${FIXTURE_MOMENT},${I18N.DEFAULT_LOCALE},${subscribers.source.app}`,
    ])
  })

  it("says that nobody signed up yet", async () => {
    await renderNewsletter()

    expect(screen.getByRole("status")).toHaveTextContent(subscribers.empty)
  })
})

describe("newsletter skeletons", () => {
  it.each([
    [ROUTES.ADMIN.NEWSLETTER.INDEX, AdminNewsletterSubscribersPending],
    [localizePathname({ locale: I18N.SUPPORTED_LOCALE.PL_PL, pathname: ROUTES.ADMIN.NEWSLETTER.ISSUES }), AdminNewsletterIssuesPending],
  ])("mirrors the tab at %s inside the layout skeleton", (path, Page) => {
    const page = markupOf(<Page />)
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <AdminNewsletterPending /> })

    expect(busyMarkup(container)).toBe(page)
  })

  it.each([
    [ROUTES.ADMIN.NEWSLETTER.INDEX, AdminNewsletterSubscribersPending],
    [ROUTES.ADMIN.NEWSLETTER.COMPOSE, AdminNewsletterComposePending],
  ])("shows the skeleton of %s when it is entered from outside the admin", (path, Page) => {
    const page = markupOf(<Page />)
    const { container } = renderWithRouter({ router: createTestRouter({ path, routeTree }), ui: <AdminPending /> })

    expect(container.innerHTML).toContain(page)
  })

  it("draws the header and the tabs of Newsletter when the console opens at one of its pages", () => {
    const router = createTestRouter({ path: ROUTES.ADMIN.NEWSLETTER.INDEX, routeTree })
    const newsletter = renderWithRouter({ router, ui: <AdminNewsletterPending /> })
    const section = newsletter.container.innerHTML
    newsletter.unmount()
    const { container } = renderWithRouter({ router, ui: <AdminPending /> })

    expect(container.innerHTML).toContain(section)
  })
})
