import { screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"
import { getNewsletterIssuesPageQuery } from "~/src/modules/newsletter-issue/use-cases/get-newsletter-issues"
import { sendNewsletterIssueMutation } from "~/src/modules/newsletter-issue/use-cases/send-newsletter-issue"

import { bodyRows, cellsOf, exportedLines } from "~/src/routes/__test__/fixtures/admin-grid"

import { downloadFile } from "~/src/lib/files/download"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import { fixtureDate } from "~/src/presentation/components/custom/admin/__test__/fixtures/date"
import { newsletterIssueRow } from "~/src/presentation/components/custom/admin/newsletter/__test__/fixtures/newsletter"

import errors from "~/messages/en-US/errors.json"
import newsletterMessages from "~/messages/en-US/pages.admin.newsletter.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/lib/files/download"), { spy: true })

const { issues } = newsletterMessages
const FIXTURE_MOMENT = fixtureDate.toISOString()

const INTERRUPTED = newsletterIssueRow({
  id: "issue-two",
  sentAt: null,
  sentCount: 1,
  status: NEWSLETTER_ISSUE.STATUS.SENDING,
  subject: "Issue two",
})

const SENT = {
  isClaimed: true,
  issueId: "issue-two",
  recipientCount: 2,
  sentCount: 2,
  status: NEWSLETTER_ISSUE.STATUS.SENT,
}

const renderIssues = async (rows: NewsletterIssue["listRow"][]) => {
  const page = await renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: ROUTES.ADMIN.NEWSLETTER.ISSUES,

    seed: (queryClient) => {
      queryClient.setQueryData(getNewsletterIssuesPageQuery().queryKey, { rows, total: rows.length })
      queryClient.setQueryData(getNewsletterIssuesPageQuery({ pageSize: PAGINATION.PAGE_SIZE.MAX }).queryKey, { rows, total: rows.length })
    },
  })
  vi.spyOn(page.queryClient, "invalidateQueries").mockResolvedValue()

  return page
}

beforeEach(() => {
  vi.mocked(downloadFile).mockReturnValue()
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "info").mockReturnValue(0)
})

describe("newsletter issues", () => {
  it("lists each issue with its status, progress, languages and days, and exports them", async () => {
    const { user } = await renderIssues([newsletterIssueRow({ locales: [I18N.DEFAULT_LOCALE, I18N.SUPPORTED_LOCALE.PL_PL] }), INTERRUPTED])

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
      `Issue one,${issues.status.sent},3,${I18N.DEFAULT_LOCALE} ${I18N.SUPPORTED_LOCALE.PL_PL},${FIXTURE_MOMENT},${FIXTURE_MOMENT}`,
      `Issue two,${issues.status.sending},1,${I18N.DEFAULT_LOCALE},${FIXTURE_MOMENT},`,
    ])
  })

  it.each([
    {
      answer: SENT,
      message: formattedText({ message: issues.feedback.sent, values: { count: 2 } }),
      notice: () => toast.success,
      state: "sent",
    },
    {
      answer: { ...SENT, isClaimed: false, status: NEWSLETTER_ISSUE.STATUS.SENDING },
      message: issues.feedback.busy,
      notice: () => toast.info,
      state: "already being sent",
    },
  ])("resumes an interrupted issue from its row menu and says when it is $state", async ({ answer, message, notice }) => {
    vi.spyOn(sendNewsletterIssueMutation, "mutationFn").mockResolvedValue(answer)
    const { user } = await renderIssues([INTERRUPTED])

    await user.click(screen.getByRole("button", { name: formattedText({ message: issues.menu, values: { subject: "Issue two" } }) }))
    await user.click(screen.getByRole("menuitem", { name: issues.resume }))

    await waitFor(() => {
      expect(notice()).toHaveBeenCalledWith(message)
    })

    expect(sendNewsletterIssueMutation.mutationFn).toHaveBeenCalledWith({ issueId: "issue-two" }, expect.anything())
  })

  it("explains a failed resume", async () => {
    vi.spyOn(sendNewsletterIssueMutation, "mutationFn").mockRejectedValue(new Error(ERROR_CODES.INTERNAL_ERROR.code))
    const { user } = await renderIssues([newsletterIssueRow({ status: NEWSLETTER_ISSUE.STATUS.SENDING })])

    await user.click(screen.getByRole("button", { name: formattedText({ message: issues.menu, values: { subject: "Issue one" } }) }))
    await user.click(screen.getByRole("menuitem", { name: issues.resume }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.INTERNAL_ERROR)
    })
  })
})
