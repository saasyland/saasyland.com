import { act, fireEvent, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { formattedText, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import {
  NEWSLETTER_ISSUE_CONFLICT_TOAST_SECONDS,
  NEWSLETTER_ISSUE_MUTATION_KEYS,
  NEWSLETTER_ISSUE_QUERY_KEYS,
  NEWSLETTER_ISSUE_STATUS,
} from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"
import type { createNewsletterIssueMutation } from "~/src/modules/newsletter-issue/use-cases/create-newsletter-issue"
import { getNewsletterIssuesPageQuery } from "~/src/modules/newsletter-issue/use-cases/get-newsletter-issues"
import type { sendNewsletterIssueMutation } from "~/src/modules/newsletter-issue/use-cases/send-newsletter-issue"
import { NEWSLETTER_SOURCE, NEWSLETTER_STATUS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import type { NewsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.types"
import { newsletterSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscribers"
import { listNewsletterSubscribersPageQuery } from "~/src/modules/newsletter-subscriber/use-cases/list-newsletter-subscribers"

import { Route as NewsletterLayoutRoute } from "~/src/routes/admin.newsletter"
import { Route as SubscribersRoute } from "~/src/routes/admin.newsletter.index"
import { Route as IssuesRoute } from "~/src/routes/admin.newsletter.issues"
import { Route as ComposeRoute } from "~/src/routes/admin.newsletter_.compose"

import { downloadFile } from "~/src/lib/files/download"
import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/lib/render"
import { busyMarkup, markupOf } from "~/src/lib/testing/lib/skeleton"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixture-date"
import { adminQueryClient, renderAdminPage } from "~/src/presentation/components/custom/admin/__test__/fixtures"
import { AdminPending } from "~/src/presentation/components/custom/admin/admin-pending"
import {
  newsletterIssueRow,
  newsletterSubscriberRow,
} from "~/src/presentation/components/custom/admin/newsletter/__test__/newsletter.fixtures"
import { AdminNewsletterComposePending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-compose-pending"
import { AdminNewsletterIssuesPending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-issues-pending"
import { AdminNewsletterPending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-pending"
import { AdminNewsletterSubscribersPending } from "~/src/presentation/components/custom/admin/newsletter/admin-newsletter-subscribers-pending"
import { clearStoredLayouts } from "~/src/presentation/components/custom/data-grid/__test__/fixtures/data-grid"

import gridMessages from "~/messages/en-US/components.custom.data-grid.json"
import errors from "~/messages/en-US/errors.json"
import locales from "~/messages/en-US/locales.json"
import navigationMessages from "~/messages/en-US/navigation.newsletter.json"
import validations from "~/messages/en-US/newsletter-issue.validations.json"
import adminLabels from "~/messages/en-US/pages.admin.json"
import composeMessages from "~/messages/en-US/pages.admin.newsletter.compose.json"
import newsletterMessages from "~/messages/en-US/pages.admin.newsletter.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

vi.mock(import("@tanstack/react-router"), async (importOriginal) => {
  const { memo } = await import("react")

  return { ...(await importOriginal()), Outlet: memo(() => null) }
})

vi.mock(import("~/src/lib/files/download"), { spy: true })

const mutations = vi.hoisted(() => ({
  createNewsletterIssue: vi.fn<NonNullable<typeof createNewsletterIssueMutation.mutationFn>>(),
  sendNewsletterIssue: vi.fn<NonNullable<typeof sendNewsletterIssueMutation.mutationFn>>(),
}))

vi.mock(import("~/src/modules/newsletter-issue/use-cases/create-newsletter-issue"), () => ({
  createNewsletterIssueMutation: { mutationFn: mutations.createNewsletterIssue, mutationKey: NEWSLETTER_ISSUE_MUTATION_KEYS.CREATE },
}))
vi.mock(import("~/src/modules/newsletter-issue/use-cases/send-newsletter-issue"), () => ({
  sendNewsletterIssueMutation: { mutationFn: mutations.sendNewsletterIssue, mutationKey: NEWSLETTER_ISSUE_MUTATION_KEYS.SEND },
}))

const { subscribers, issues } = newsletterMessages
const { toolbar } = gridMessages
const POLISH = "pl-PL"
const fixtureMoment = fixtureDate.toISOString()

const progress = (overrides: Partial<NewsletterIssue["progress"]> = {}): NewsletterIssue["progress"] => ({
  isClaimed: true,
  issueId: "issue-two",
  recipientCount: 2,
  sentCount: 2,
  status: NEWSLETTER_ISSUE_STATUS.SENT,
  ...overrides,
})

const cellsOf = (row: HTMLElement): string[] =>
  within(row)
    .getAllByRole("cell", { hidden: true })
    .map((cell) => matchedText(cell.textContent))

const bodyRows = (): HTMLElement[] => screen.getAllByRole("row", { hidden: true }).slice(1)

const exportedLines = async (user: ReturnType<typeof userEvent.setup>): Promise<string[]> => {
  await user.click(screen.getByRole("button", { name: toolbar.export }))
  await waitFor(() => {
    expect(downloadFile).toHaveBeenCalledOnce()
  })

  return vi.mocked(downloadFile).mock.calls[0]?.[0].content.replace("﻿", "").trim().split("\r\n") ?? []
}

const showColumn = async ({ name, user }: { readonly name: string; readonly user: ReturnType<typeof userEvent.setup> }): Promise<void> => {
  await user.click(screen.getByRole("button", { name: toolbar.columns }))
  await user.click(screen.getByRole("menuitemcheckbox", { name }))
  await user.keyboard("{Escape}")
  await waitFor(() => {
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
  })
}

const renderSubscribers = (rows: readonly NewsletterSubscriber["listRow"][]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(listNewsletterSubscribersPageQuery().queryKey, { rows: [...rows], total: rows.length })
  queryClient.setQueryData(listNewsletterSubscribersPageQuery({ pageSize: MAX_PAGE_SIZE }).queryKey, {
    rows: [...rows],
    total: rows.length,
  })

  return renderAdminPage({ Page: SubscribersRoute.options.component, path: ROUTES.ADMIN.NEWSLETTER.INDEX, queryClient })
}

const renderIssues = (rows: readonly NewsletterIssue["listRow"][]) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(getNewsletterIssuesPageQuery().queryKey, { rows: [...rows], total: rows.length })
  queryClient.setQueryData(getNewsletterIssuesPageQuery({ pageSize: MAX_PAGE_SIZE }).queryKey, { rows: [...rows], total: rows.length })
  vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()

  return renderAdminPage({ Page: IssuesRoute.options.component, path: ROUTES.ADMIN.NEWSLETTER.ISSUES, queryClient })
}

const renderCompose = (recipients: number) => {
  const queryClient = adminQueryClient()
  queryClient.setQueryData(newsletterSubscribersQuery.queryKey, { total: recipients })
  const invalidate = vi.spyOn(queryClient, "invalidateQueries").mockResolvedValue()
  const rendered = renderAdminPage({ Page: ComposeRoute.options.component, path: ROUTES.ADMIN.NEWSLETTER.COMPOSE, queryClient })
  const navigate = vi.spyOn(rendered.router, "navigate").mockResolvedValue()

  return { ...rendered, invalidate, navigate, user: userEvent.setup({ delay: null }) }
}

const chooseLanguage = async ({
  locale,
  user,
}: {
  readonly locale: string
  readonly user: ReturnType<typeof userEvent.setup>
}): Promise<void> => {
  await user.click(screen.getByRole("button", { name: new RegExp(adminLabels.components.formLanguages.label, "u") }))
  await user.click(await screen.findByRole("option", { name: new RegExp(locale, "u") }))
}

const writeEnglishIssue = async (user: ReturnType<typeof userEvent.setup>): Promise<void> => {
  await fill({ field: screen.getByLabelText(composeMessages.form.subject), text: "Issue two", user })
  await fill({ field: screen.getByLabelText(composeMessages.form.body), text: "First paragraph.\n\nSecond paragraph.", user })
}

const openConfirmation = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: composeMessages.form.send }))

  return within(await screen.findByRole("alertdialog")).getByRole("button", { name: composeMessages.confirm.send })
}

const createdIds = (): string[] => mutations.createNewsletterIssue.mock.calls.map(([{ issueId }]) => issueId)

const preview = (): HTMLElement => screen.getByRole("region", { name: composeMessages.preview.title })

beforeEach(() => {
  vi.mocked(downloadFile).mockReset().mockReturnValue()
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "info").mockReturnValue(0)
  mutations.createNewsletterIssue.mockImplementation(({ issueId }) => Promise.resolve({ issueId }))
  mutations.sendNewsletterIssue.mockResolvedValue(progress())
})

afterEach(() => {
  clearStoredLayouts()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe("newsletter layout", () => {
  it.each([
    [ROUTES.ADMIN.NEWSLETTER.INDEX, navigationMessages.tabs.subscribers],
    [ROUTES.ADMIN.NEWSLETTER.ISSUES, navigationMessages.tabs.issues],
    ["/admin/newsletter/elsewhere", navigationMessages.tabs.subscribers],
  ])("names the page, links both tabs and New issue, and selects the tab of %s", (path, selected) => {
    renderAdminPage({ Page: NewsletterLayoutRoute.options.component, path })

    expect(screen.getByRole("heading", { level: 1, name: newsletterMessages.title })).toBeVisible()
    expect(screen.getByRole("tab", { name: navigationMessages.tabs.subscribers })).toHaveAttribute("href", ROUTES.ADMIN.NEWSLETTER.INDEX)
    expect(screen.getByRole("tab", { name: navigationMessages.tabs.issues })).toHaveAttribute("href", ROUTES.ADMIN.NEWSLETTER.ISSUES)
    expect(screen.getByRole("tab", { selected: true })).toHaveAccessibleName(selected)
    expect(screen.getByRole("link", { name: newsletterMessages.newIssue })).toHaveAttribute("href", ROUTES.ADMIN.NEWSLETTER.COMPOSE)
  })
})

describe("newsletter subscribers", () => {
  it("lists each address with its status, sign-up and confirmation days and language", () => {
    renderSubscribers([
      newsletterSubscriberRow(),
      newsletterSubscriberRow({
        email: "grace@example.test",
        id: "subscriber-grace",
        locale: POLISH,
        status: NEWSLETTER_STATUS.PENDING,
        subscribedAt: null,
      }),
    ])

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
      locales[POLISH],
    ])
  })

  it("exports the subscribers to a CSV that a spreadsheet shows as text, formulas included", async () => {
    const user = userEvent.setup()
    renderSubscribers([
      newsletterSubscriberRow({ email: "=cmd@example.test", source: NEWSLETTER_SOURCE.BLOG }),
      newsletterSubscriberRow({ email: "+1@example.test", id: "plus", status: NEWSLETTER_STATUS.UNSUBSCRIBED, subscribedAt: null }),
      newsletterSubscriberRow({ email: "@at@example.test", id: "at", source: NEWSLETTER_SOURCE.APP }),
    ])

    await showColumn({ name: subscribers.table.source, user })
    const newest = present(bodyRows()[0])

    expect(cellsOf(newest)).toContain(subscribers.source.blog)

    await expect(exportedLines(user)).resolves.toStrictEqual([
      [
        subscribers.table.email,
        subscribers.table.status,
        subscribers.table.createdAt,
        subscribers.table.subscribedAt,
        subscribers.table.locale,
        subscribers.table.source,
      ].join(","),
      `'=cmd@example.test,${subscribers.status.subscribed},${fixtureMoment},${fixtureMoment},${I18N.DEFAULT_LOCALE},${subscribers.source.blog}`,
      `'+1@example.test,${subscribers.status.unsubscribed},${fixtureMoment},,${I18N.DEFAULT_LOCALE},${subscribers.source.footer}`,
      `'@at@example.test,${subscribers.status.subscribed},${fixtureMoment},${fixtureMoment},${I18N.DEFAULT_LOCALE},${subscribers.source.app}`,
    ])
  })

  it("says that nobody signed up yet", () => {
    renderSubscribers([])

    expect(screen.getByRole("status")).toHaveTextContent(subscribers.empty)
  })
})

describe("newsletter issues", () => {
  it("lists each issue with its status, progress, languages and days, and exports them", async () => {
    const user = userEvent.setup()
    renderIssues([
      newsletterIssueRow({ locales: [I18N.DEFAULT_LOCALE, POLISH] }),
      newsletterIssueRow({ id: "issue-two", sentAt: null, sentCount: 1, status: NEWSLETTER_ISSUE_STATUS.SENDING, subject: "Issue two" }),
    ])

    const [sent, sending] = bodyRows()

    expect(cellsOf(present(sent))).toStrictEqual([
      "Issue one",
      issues.status.sent,
      "3 of 3",
      "2 languages",
      "Jan 1, 2025",
      "Jan 1, 2025",
      "",
    ])
    expect(cellsOf(present(sending)).slice(0, -1)).toStrictEqual([
      "Issue two",
      issues.status.sending,
      "1 of 3",
      "1 language",
      "Jan 1, 2025",
      issues.notSent,
    ])
    expect(within(present(sent)).queryByRole("button")).toBeNull()

    await expect(exportedLines(user)).resolves.toStrictEqual([
      [
        issues.table.subject,
        issues.table.status,
        issues.table.recipients,
        issues.table.locales,
        issues.table.createdAt,
        issues.table.sentAt,
      ].join(","),
      `Issue one,${issues.status.sent},3,${I18N.DEFAULT_LOCALE} ${POLISH},${fixtureMoment},${fixtureMoment}`,
      `Issue two,${issues.status.sending},1,${I18N.DEFAULT_LOCALE},${fixtureMoment},`,
    ])
  })

  it.each([
    {
      answer: progress(),
      message: formattedText({ message: issues.feedback.sent, values: { count: 2 } }),
      notice: () => toast.success,
      state: "sent",
    },
    {
      answer: progress({ isClaimed: false, status: NEWSLETTER_ISSUE_STATUS.SENDING }),
      message: issues.feedback.busy,
      notice: () => toast.info,
      state: "already being sent",
    },
  ])("resumes an interrupted issue from its row menu and says when it is $state", async ({ answer, message, notice }) => {
    const user = userEvent.setup()
    mutations.sendNewsletterIssue.mockResolvedValueOnce(answer)
    renderIssues([
      newsletterIssueRow({ id: "issue-two", sentAt: null, sentCount: 1, status: NEWSLETTER_ISSUE_STATUS.SENDING, subject: "Issue two" }),
    ])

    await user.click(screen.getByRole("button", { name: formattedText({ message: issues.menu, values: { subject: "Issue two" } }) }))
    await user.click(screen.getByRole("menuitem", { name: issues.resume }))

    await waitFor(() => {
      expect(notice()).toHaveBeenCalledWith(message)
    })

    expect(mutations.sendNewsletterIssue).toHaveBeenCalledWith({ issueId: "issue-two" }, expect.anything())
  })

  it("explains a failed resume", async () => {
    const user = userEvent.setup()
    mutations.sendNewsletterIssue.mockRejectedValueOnce(new Error(ERROR_CODES.INTERNAL_ERROR))
    renderIssues([newsletterIssueRow({ status: NEWSLETTER_ISSUE_STATUS.SENDING })])

    await user.click(screen.getByRole("button", { name: formattedText({ message: issues.menu, values: { subject: "Issue one" } }) }))
    await user.click(screen.getByRole("menuitem", { name: issues.resume }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.INTERNAL_ERROR)
    })
  })
})

describe("writing an issue", () => {
  it("cannot send while nobody has confirmed", () => {
    renderCompose(0)

    expect(screen.getByText(formattedText({ message: composeMessages.form.recipients, values: { count: 0 } }))).toBeVisible()
    expect(screen.getByRole("button", { name: composeMessages.form.send })).toBeDisabled()
  })

  it("asks for the English subject and body before it sends", async () => {
    const { user } = renderCompose(2)

    expect(within(preview()).getByText(composeMessages.preview.noSubject)).toBeVisible()

    await user.click(screen.getByRole("button", { name: composeMessages.form.send }))

    await expect(screen.findAllByText(validations.defaultLocaleRequired)).resolves.toHaveLength(2)
    expect(mutations.createNewsletterIssue).not.toHaveBeenCalled()
  })

  it("previews the issue and shows English to readers of an incomplete language", async () => {
    const { user } = renderCompose(2)

    await writeEnglishIssue(user)

    expect(within(preview()).getByText("Issue two")).toBeVisible()
    expect(within(preview()).getByText("Second paragraph.")).toBeVisible()

    await chooseLanguage({ locale: POLISH, user })

    expect(preview()).toHaveTextContent(formattedText({ message: composeMessages.preview.fallback, values: { language: locales[POLISH] } }))
    expect(within(preview()).getByText("Issue two").closest("[lang]")).toHaveAttribute("lang", I18N.DEFAULT_LOCALE)

    await fill({ field: screen.getByLabelText(composeMessages.form.subject), text: "Numer drugi", user })
    await user.click(screen.getByRole("button", { name: composeMessages.form.send }))

    await expect(screen.findByText(validations.translationIncomplete)).resolves.toBeVisible()
    expect(mutations.createNewsletterIssue).not.toHaveBeenCalled()
  })

  it("sends an issue in two languages after confirming and opens the issues", async () => {
    const { navigate, user } = renderCompose(2)

    await writeEnglishIssue(user)
    await chooseLanguage({ locale: POLISH, user })
    await fill({ field: screen.getByLabelText(composeMessages.form.subject), text: "Numer drugi", user })
    await fill({ field: screen.getByLabelText(composeMessages.form.body), text: "Treść.", user })

    expect(within(preview()).getByText("Numer drugi")).toBeVisible()

    await user.click(screen.getByRole("button", { name: composeMessages.form.send }))
    const dialog = await screen.findByRole("alertdialog", { name: composeMessages.confirm.title })

    expect(dialog).toHaveTextContent("2 confirmed subscribers get it")

    await user.click(within(dialog).getByRole("button", { name: composeMessages.confirm.send }))

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith({ ignoreBlocker: true, to: ROUTES.ADMIN.NEWSLETTER.ISSUES })
    })
    const created = mutations.createNewsletterIssue.mock.calls[0]?.[0]

    expect(created).toMatchObject({
      body: { [I18N.DEFAULT_LOCALE]: "First paragraph.\n\nSecond paragraph.", [POLISH]: "Treść." },
      subject: { [I18N.DEFAULT_LOCALE]: "Issue two", [POLISH]: "Numer drugi" },
    })
    expect(created?.issueId).toMatch(/^[\da-f]{8}-[\da-f]{4}-7/u)
    expect(mutations.sendNewsletterIssue).toHaveBeenCalledWith({ issueId: created?.issueId }, expect.anything())
  })

  it("sends an issue that is still saving when the page closes", async () => {
    const { unmount, user } = renderCompose(2)
    const saving = Promise.withResolvers<{ issueId: string }>()
    mutations.createNewsletterIssue.mockReturnValueOnce(saving.promise)

    await writeEnglishIssue(user)
    await user.click(await openConfirmation(user))
    await waitFor(() => {
      expect(mutations.createNewsletterIssue).toHaveBeenCalledOnce()
    })
    unmount()
    saving.resolve({ issueId: "issue-two" })

    await waitFor(() => {
      expect(mutations.sendNewsletterIssue).toHaveBeenCalledWith({ issueId: "issue-two" }, expect.anything())
    })
  })

  it("keeps the page when the issue is still being sent elsewhere, and explains a failed save", async () => {
    const { navigate, user } = renderCompose(1)
    mutations.sendNewsletterIssue.mockResolvedValueOnce(progress({ isClaimed: false, status: NEWSLETTER_ISSUE_STATUS.SENDING }))

    await fill({ field: screen.getByLabelText(composeMessages.form.subject), text: "Issue three", user })
    await fill({ field: screen.getByLabelText(composeMessages.form.body), text: "Body.", user })
    await user.click(screen.getByRole("button", { name: composeMessages.form.send }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: composeMessages.confirm.send }))
    await waitFor(() => {
      expect(toast.info).toHaveBeenCalledWith(issues.feedback.busy)
    })

    expect(navigate).not.toHaveBeenCalled()

    mutations.createNewsletterIssue.mockRejectedValueOnce(new Error(ERROR_CODES.TOO_MANY_REQUESTS))
    await user.click(screen.getByRole("button", { name: composeMessages.form.send }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: composeMessages.confirm.send }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.TOO_MANY_REQUESTS)
    })
    const ids = mutations.createNewsletterIssue.mock.calls.map(([texts]) => texts.issueId)

    expect(ids).toHaveLength(2)
    expect(new Set(ids).size).toBe(1)
  })

  it("saves a retried issue under the ID of the save that failed, then sends it", async () => {
    const { navigate, user } = renderCompose(1)
    mutations.createNewsletterIssue.mockRejectedValueOnce(new Error(ERROR_CODES.TOO_MANY_REQUESTS))

    await writeEnglishIssue(user)
    await user.click(screen.getByRole("button", { name: composeMessages.form.send }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: composeMessages.confirm.send }))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.TOO_MANY_REQUESTS)
    })

    expect(mutations.sendNewsletterIssue).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: composeMessages.form.send }))
    await user.click(within(await screen.findByRole("alertdialog")).getByRole("button", { name: composeMessages.confirm.send }))
    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith({ ignoreBlocker: true, to: ROUTES.ADMIN.NEWSLETTER.ISSUES })
    })
    const [first, retry] = mutations.createNewsletterIssue.mock.calls.map(([texts]) => texts.issueId)

    expect(retry).toBe(first)
    expect(mutations.sendNewsletterIssue).toHaveBeenCalledExactlyOnceWith({ issueId: first }, expect.anything())
  })
})

describe("the ID of a new issue", () => {
  it("stays the same when the admin confirms twice before the page updates", async () => {
    const { navigate, user } = renderCompose(1)
    await writeEnglishIssue(user)
    const confirm = await openConfirmation(user)

    act(() => {
      fireEvent.click(confirm)
      fireEvent.click(confirm)
    })

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith({ ignoreBlocker: true, to: ROUTES.ADMIN.NEWSLETTER.ISSUES })
    })
    const [first, second] = createdIds()

    expect(createdIds()).toHaveLength(2)
    expect(second).toBe(first)
    expect(mutations.sendNewsletterIssue).toHaveBeenCalledExactlyOnceWith({ issueId: first }, expect.anything())
  })

  it("stays the same when the admin closes the confirmation and opens it again after a failed sending", async () => {
    const { navigate, user } = renderCompose(1)
    mutations.sendNewsletterIssue.mockRejectedValueOnce(new Error(ERROR_CODES.TOO_MANY_REQUESTS))
    await writeEnglishIssue(user)
    await user.click(await openConfirmation(user))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.TOO_MANY_REQUESTS)
    })

    expect(navigate).not.toHaveBeenCalled()

    await openConfirmation(user)
    await user.click(screen.getByRole("button", { name: composeMessages.confirm.cancel }))
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    })
    await user.click(await openConfirmation(user))

    await waitFor(() => {
      expect(navigate).toHaveBeenCalledWith({ ignoreBlocker: true, to: ROUTES.ADMIN.NEWSLETTER.ISSUES })
    })
    const [first, retry] = createdIds()

    expect(createdIds()).toHaveLength(2)
    expect(retry).toBe(first)
    expect(mutations.sendNewsletterIssue).toHaveBeenLastCalledWith({ issueId: first }, expect.anything())
  })

  it("belongs to the text saved first: another text is refused, explained and not sent", async () => {
    const { invalidate, user } = renderCompose(1)
    mutations.createNewsletterIssue.mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
    await writeEnglishIssue(user)
    await user.click(await openConfirmation(user))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(composeMessages.feedback.conflict, {
        duration: NEWSLETTER_ISSUE_CONFLICT_TOAST_SECONDS * MILLISECONDS_PER_SECOND,
      })
    })

    expect(invalidate).toHaveBeenCalledWith({ queryKey: NEWSLETTER_ISSUE_QUERY_KEYS.ALL })
    expect(mutations.sendNewsletterIssue).not.toHaveBeenCalled()
  })
})

describe("newsletter skeletons", () => {
  it.each([
    [ROUTES.ADMIN.NEWSLETTER.INDEX, AdminNewsletterSubscribersPending],
    [`/${POLISH}${ROUTES.ADMIN.NEWSLETTER.ISSUES}`, AdminNewsletterIssuesPending],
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
