import { act, fireEvent, screen, waitFor, within } from "@testing-library/react"
import type userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TIME } from "~/src/modules/_core/constants/time"
import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { createNewsletterIssueMutation } from "~/src/modules/newsletter-issue/use-cases/create-newsletter-issue"
import { getNewsletterIssuesPageQuery } from "~/src/modules/newsletter-issue/use-cases/get-newsletter-issues"
import { sendNewsletterIssueMutation } from "~/src/modules/newsletter-issue/use-cases/send-newsletter-issue"
import { newsletterSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscribers"

import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"
import { renderPage } from "~/src/lib/testing/render/page"

import errors from "~/messages/en-US/errors.json"
import locales from "~/messages/en-US/locales.json"
import validations from "~/messages/en-US/newsletter-issue.validations.json"
import adminLabels from "~/messages/en-US/pages.admin.json"
import composeMessages from "~/messages/en-US/pages.admin.newsletter.compose.json"
import newsletterMessages from "~/messages/en-US/pages.admin.newsletter.json"
import { ROUTES } from "~/src/routes"

type User = ReturnType<typeof userEvent.setup>

const SENT = {
  isClaimed: true,
  issueId: "issue-two",
  recipientCount: 2,
  sentCount: 2,
  status: NEWSLETTER_ISSUE.STATUS.SENT,
}

const renderCompose = async (total: number) => {
  const page = await renderPage({
    account: { role: AUTH.ROLE.ADMIN },
    path: ROUTES.ADMIN.NEWSLETTER.COMPOSE,

    seed: (queryClient) => {
      queryClient.setQueryData(newsletterSubscribersQuery.queryKey, { total })
      queryClient.setQueryData(getNewsletterIssuesPageQuery().queryKey, { rows: [], total: 0 })
    },
  })
  const invalidateQueries = vi.spyOn(page.queryClient, "invalidateQueries").mockResolvedValue()

  return { ...page, invalidateQueries }
}

const chooseLanguage = async ({ locale, user }: { readonly locale: I18n["locale"]; readonly user: User }): Promise<void> => {
  await user.click(screen.getByRole("button", { name: new RegExp(adminLabels.components.formLanguages.label, "u") }))
  await user.click(await screen.findByRole("option", { name: new RegExp(locale, "u") }))
}

const writeEnglishIssue = async (user: User): Promise<void> => {
  await fill({ field: screen.getByLabelText(composeMessages.form.subject), text: "Issue two", user })
  await fill({ field: screen.getByLabelText(composeMessages.form.body), text: "First paragraph.\n\nSecond paragraph.", user })
}

const openConfirmation = async (user: User): Promise<HTMLElement> => {
  await user.click(screen.getByRole("button", { name: composeMessages.form.send }))

  return within(await screen.findByRole("alertdialog")).getByRole("button", { name: composeMessages.confirm.send })
}

const createdIssues = () => vi.mocked(present(createNewsletterIssueMutation.mutationFn)).mock.calls.map(([issue]) => issue)

const preview = (): HTMLElement => screen.getByRole("region", { name: composeMessages.preview.title })

beforeEach(() => {
  vi.spyOn(createNewsletterIssueMutation, "mutationFn").mockImplementation(({ issueId }) => Promise.resolve({ issueId }))
  vi.spyOn(sendNewsletterIssueMutation, "mutationFn").mockResolvedValue(SENT)
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "info").mockReturnValue(0)
})

describe("writing an issue", () => {
  it("cannot send while nobody has confirmed", async () => {
    await renderCompose(0)

    expect(screen.getByText(formattedText({ message: composeMessages.form.recipients, values: { count: 0 } }))).toBeVisible()
    expect(screen.getByRole("button", { name: composeMessages.form.send })).toBeDisabled()
  })

  it("asks for the English subject and body before it sends", async () => {
    const { user } = await renderCompose(2)

    expect(within(preview()).getByText(composeMessages.preview.noSubject)).toBeVisible()

    await user.click(screen.getByRole("button", { name: composeMessages.form.send }))

    await expect(screen.findAllByText(validations.defaultLocaleRequired)).resolves.toHaveLength(2)
    expect(createNewsletterIssueMutation.mutationFn).not.toHaveBeenCalled()
  })

  it("previews the issue and shows English to readers of an incomplete language", async () => {
    const { user } = await renderCompose(2)

    await writeEnglishIssue(user)

    expect(within(preview()).getByText("Issue two")).toBeVisible()
    expect(within(preview()).getByText("Second paragraph.")).toBeVisible()

    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, user })

    expect(preview()).toHaveTextContent(
      formattedText({ message: composeMessages.preview.fallback, values: { language: locales[I18N.SUPPORTED_LOCALE.PL_PL] } }),
    )
    expect(within(preview()).getByText("Issue two").closest("[lang]")).toHaveAttribute("lang", I18N.DEFAULT_LOCALE)

    await fill({ field: screen.getByLabelText(composeMessages.form.subject), text: "Numer drugi", user })
    await user.click(screen.getByRole("button", { name: composeMessages.form.send }))

    await expect(screen.findByText(validations.translationIncomplete)).resolves.toBeVisible()
    expect(createNewsletterIssueMutation.mutationFn).not.toHaveBeenCalled()
  })

  it("sends an issue in two languages after confirming and opens the issues", async () => {
    const { router, user } = await renderCompose(2)

    await writeEnglishIssue(user)
    await chooseLanguage({ locale: I18N.SUPPORTED_LOCALE.PL_PL, user })
    await fill({ field: screen.getByLabelText(composeMessages.form.subject), text: "Numer drugi", user })
    await fill({ field: screen.getByLabelText(composeMessages.form.body), text: "Treść.", user })

    expect(within(preview()).getByText("Numer drugi")).toBeVisible()

    await user.click(screen.getByRole("button", { name: composeMessages.form.send }))
    const dialog = await screen.findByRole("alertdialog", { name: composeMessages.confirm.title })

    expect(dialog).toHaveTextContent("2 confirmed subscribers get it")

    await user.click(within(dialog).getByRole("button", { name: composeMessages.confirm.send }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.ADMIN.NEWSLETTER.ISSUES)
    })
    const [created] = createdIssues()

    expect(created).toMatchObject({
      body: { [I18N.DEFAULT_LOCALE]: "First paragraph.\n\nSecond paragraph.", [I18N.SUPPORTED_LOCALE.PL_PL]: "Treść." },
      subject: { [I18N.DEFAULT_LOCALE]: "Issue two", [I18N.SUPPORTED_LOCALE.PL_PL]: "Numer drugi" },
    })
    expect(created?.issueId).toMatch(/^[\da-f]{8}-[\da-f]{4}-7/u)
    expect(sendNewsletterIssueMutation.mutationFn).toHaveBeenCalledWith({ issueId: created?.issueId }, expect.anything())
  })

  it("sends an issue that is still saving when the page closes", async () => {
    const { unmount, user } = await renderCompose(2)
    const saving = Promise.withResolvers<{ issueId: string }>()
    vi.spyOn(createNewsletterIssueMutation, "mutationFn").mockReturnValueOnce(saving.promise)

    await writeEnglishIssue(user)
    await user.click(await openConfirmation(user))
    await waitFor(() => {
      expect(createNewsletterIssueMutation.mutationFn).toHaveBeenCalledOnce()
    })
    unmount()
    saving.resolve({ issueId: "issue-two" })

    await waitFor(() => {
      expect(sendNewsletterIssueMutation.mutationFn).toHaveBeenCalledWith({ issueId: "issue-two" }, expect.anything())
    })
  })

  it("keeps the page when the issue is still being sent elsewhere, and explains a failed save", async () => {
    const { router, user } = await renderCompose(1)
    vi.spyOn(sendNewsletterIssueMutation, "mutationFn").mockResolvedValueOnce({
      ...SENT,
      isClaimed: false,
      status: NEWSLETTER_ISSUE.STATUS.SENDING,
    })

    await writeEnglishIssue(user)
    await user.click(await openConfirmation(user))
    await waitFor(() => {
      expect(toast.info).toHaveBeenCalledWith(newsletterMessages.issues.feedback.busy)
    })

    expect(router.state.location.pathname).toBe(ROUTES.ADMIN.NEWSLETTER.COMPOSE)

    vi.spyOn(createNewsletterIssueMutation, "mutationFn").mockRejectedValueOnce(new Error(ERROR_CODES.TOO_MANY_REQUESTS))
    await user.click(await openConfirmation(user))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.TOO_MANY_REQUESTS)
    })
    const [first, second] = createdIssues()

    expect(createdIssues()).toHaveLength(2)
    expect(second?.issueId).toBe(first?.issueId)
  })

  it("saves a retried issue under the ID of the save that failed, then sends it", async () => {
    const { router, user } = await renderCompose(1)
    vi.spyOn(createNewsletterIssueMutation, "mutationFn").mockRejectedValueOnce(new Error(ERROR_CODES.TOO_MANY_REQUESTS))

    await writeEnglishIssue(user)
    await user.click(await openConfirmation(user))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.TOO_MANY_REQUESTS)
    })

    expect(sendNewsletterIssueMutation.mutationFn).not.toHaveBeenCalled()

    await user.click(await openConfirmation(user))
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.ADMIN.NEWSLETTER.ISSUES)
    })
    const [first, retry] = createdIssues()

    expect(retry?.issueId).toBe(first?.issueId)
    expect(sendNewsletterIssueMutation.mutationFn).toHaveBeenCalledExactlyOnceWith({ issueId: first?.issueId }, expect.anything())
  })
})

describe("the ID of a new issue", () => {
  it("stays the same when the admin confirms twice before the page updates", async () => {
    const { router, user } = await renderCompose(1)
    await writeEnglishIssue(user)
    const confirm = await openConfirmation(user)

    act(() => {
      fireEvent.click(confirm)
      fireEvent.click(confirm)
    })

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.ADMIN.NEWSLETTER.ISSUES)
    })
    const [first, second] = createdIssues()

    expect(createdIssues()).toHaveLength(2)
    expect(second?.issueId).toBe(first?.issueId)
    expect(sendNewsletterIssueMutation.mutationFn).toHaveBeenCalledExactlyOnceWith({ issueId: first?.issueId }, expect.anything())
  })

  it("stays the same when the admin closes the confirmation and opens it again after a failed sending", async () => {
    const { router, user } = await renderCompose(1)
    vi.spyOn(sendNewsletterIssueMutation, "mutationFn").mockRejectedValueOnce(new Error(ERROR_CODES.TOO_MANY_REQUESTS))
    await writeEnglishIssue(user)
    await user.click(await openConfirmation(user))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errors.codes.TOO_MANY_REQUESTS)
    })

    expect(router.state.location.pathname).toBe(ROUTES.ADMIN.NEWSLETTER.COMPOSE)

    await openConfirmation(user)
    await user.click(screen.getByRole("button", { name: composeMessages.confirm.cancel }))
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument()
    })
    await user.click(await openConfirmation(user))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.ADMIN.NEWSLETTER.ISSUES)
    })
    const [first, retry] = createdIssues()

    expect(createdIssues()).toHaveLength(2)
    expect(retry?.issueId).toBe(first?.issueId)
    expect(sendNewsletterIssueMutation.mutationFn).toHaveBeenLastCalledWith({ issueId: first?.issueId }, expect.anything())
  })

  it("belongs to the text saved first: another text is refused, explained and not sent", async () => {
    const { invalidateQueries, user } = await renderCompose(1)
    vi.spyOn(createNewsletterIssueMutation, "mutationFn").mockRejectedValueOnce(new Error(ERROR_CODES.CONFLICT))
    await writeEnglishIssue(user)
    await user.click(await openConfirmation(user))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(composeMessages.feedback.conflict, {
        duration: NEWSLETTER_ISSUE.CONFLICT_TOAST_SECONDS * TIME.MILLISECONDS_PER_SECOND,
      })
    })

    expect(invalidateQueries).toHaveBeenCalledWith({ queryKey: NEWSLETTER_ISSUE.QUERY_KEYS.ALL })
    expect(sendNewsletterIssueMutation.mutationFn).not.toHaveBeenCalled()
  })
})
