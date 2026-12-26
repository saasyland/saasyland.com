import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createMemoryHistory, createRootRouteWithContext, createRoute, createRouter } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { formattedText, getTestMessages, matchableText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { deLocalizeUrl, localizeUrl } from "~/src/integrations/use-intl/i18n.utils"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { ACCOUNT_MUTATION_KEYS } from "~/src/modules/account/account.constants"
import type { changeEmailMutation } from "~/src/modules/account/use-cases/change-email"
import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { type getCurrentSession, getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import type { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"
import {
  RESEND_COOLDOWN_SECONDS,
  VERIFICATION_MUTATION_KEYS,
  VERIFICATION_POLL_MS,
} from "~/src/modules/verification/verification.constants"

import { Route as VerifyEmailRoute } from "~/src/routes/auth.verify-email"

import { reportBrowserTimezone } from "~/src/lib/testing/lib/browser-timezone"
import { fill } from "~/src/lib/testing/lib/fill"

import authValidationsMessages from "~/messages/en-US/auth.validations.json"
import changeEmailMessages from "~/messages/en-US/components.custom.change-email-form.json"
import resendMessages from "~/messages/en-US/components.custom.email-link-resend.json"
import errorsMessages from "~/messages/en-US/errors.json"
import pagesAuthVerifyEmailMessages from "~/messages/en-US/pages.auth.verify-email.json"
import plPagesAuthVerifyEmailMessages from "~/messages/pl-PL/pages.auth.verify-email.json"
import type { RouterContext } from "~/src/router"
import { ROUTES } from "~/src/routes"

const TEST_EMAIL = "user@example.com"
const NEW_EMAIL = "new@example.com"
const RETURN_TO = "/courses/the-walkthrough/billing"
const messages = pagesAuthVerifyEmailMessages
const FIRST_REQUEST = new Date("2026-12-19T10:00:00.000Z")
const VISITOR_TIMEZONE = "Asia/Tokyo"
const RETRY_TIME = "8:00 PM"

const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())
const resendMock = vi.hoisted(() => vi.fn<NonNullable<typeof sendVerificationEmailMutation.mutationFn>>())
const changeEmailMock = vi.hoisted(() => vi.fn<NonNullable<typeof changeEmailMutation.mutationFn>>())

vi.mock(import("~/src/modules/verification/use-cases/send-verification-email"), () => ({
  sendVerificationEmailMutation: { mutationFn: resendMock, mutationKey: VERIFICATION_MUTATION_KEYS.SEND_EMAIL },
}))

vi.mock(import("~/src/modules/account/use-cases/change-email"), () => ({
  changeEmailMutation: { mutationFn: changeEmailMock, mutationKey: ACCOUNT_MUTATION_KEYS.CHANGE_EMAIL },
}))

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getCurrentSessionQuery: { ...actual.getCurrentSessionQuery, queryFn: sessionRequest } }
})

const unverifiedSession = (email = TEST_EMAIL) => {
  const session = createAuthSessionFixture()

  return { ...session, user: { ...session.user, email, emailVerified: false } }
}

const renderVerifyEmail = async ({ locale = "en-US", search = "" }: Readonly<{ locale?: SupportedLocale; search?: string }> = {}) => {
  vi.mocked(getRequest).mockReturnValue(
    new Request(`http://127.0.0.1:3000${localizePathname({ locale, pathname: ROUTES.AUTH.VERIFY_EMAIL })}`),
  )
  const root = createRootRouteWithContext<RouterContext>()()
  Object.assign(VerifyEmailRoute.options, { getParentRoute: () => root, id: ROUTES.AUTH.VERIFY_EMAIL, path: ROUTES.AUTH.VERIFY_EMAIL })
  const callback = createRoute({ component: () => <h1>Callback</h1>, getParentRoute: () => root, path: ROUTES.AUTH.CALLBACK })
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
  const router = createRouter({
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [`${ROUTES.AUTH.VERIFY_EMAIL}${search}`] }),
    rewrite: { input: ({ url }) => deLocalizeUrl(url), output: ({ url }) => localizeUrl(url) },
    routeTree: root.addChildren([VerifyEmailRoute, callback]),
  })
  render(
    <QueryClientProvider client={queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())

  return { queryClient, router, user: userEvent.setup({ delay: null }) }
}

const resendButton = (name: string) => screen.findByRole("button", { name: new RegExp(`^${name}`, "u") })

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(globalThis, "scrollTo").mockReturnValue()
  sessionRequest.mockReset().mockResolvedValue(null)
  resendMock.mockReset().mockResolvedValue({ sent: true })
  changeEmailMock.mockReset().mockResolvedValue({ status: true })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe("verify email page, after a sign-up", () => {
  it("continues to the return path by itself once the link, opened in another tab, signs this browser in", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const { router } = await renderVerifyEmail({
      search: `?email=${encodeURIComponent(TEST_EMAIL)}&redirect=${encodeURIComponent(RETURN_TO)}`,
    })

    await expect(screen.findByRole("heading", { level: 1, name: messages.pending.title })).resolves.toBeVisible()

    const checks = sessionRequest.mock.calls.length
    sessionRequest.mockResolvedValue(createAuthSessionFixture())

    await act(() => vi.advanceTimersByTimeAsync(VERIFICATION_POLL_MS))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.AUTH.CALLBACK)
    })

    expect(sessionRequest.mock.calls.length).toBeGreaterThan(checks)
    expect(router.state.location.searchStr).toBe(`?${new URLSearchParams({ redirect: RETURN_TO }).toString()}`)
  })
})

describe("verify email page, signed out", () => {
  it("names the address the link went to, leads with resend and keeps the return path on the way back to sign in", async () => {
    await renderVerifyEmail({ search: `?email=${encodeURIComponent(TEST_EMAIL)}&redirect=${encodeURIComponent(RETURN_TO)}` })

    await expect(screen.findByRole("heading", { level: 1, name: messages.pending.title })).resolves.toBeVisible()
    expect(screen.getByText(TEST_EMAIL, { selector: "strong" })).toBeVisible()
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
    await expect(resendButton(messages.pending.send)).resolves.toHaveAttribute("data-variant", "default")
    expect(screen.getByRole("button", { name: messages.form.useDifferentEmail })).toBeVisible()
    expect(screen.getByRole("link", { name: messages.form.backToSignIn })).toHaveAttribute(
      "href",
      `${ROUTES.AUTH.SIGN_IN}?email=${encodeURIComponent(TEST_EMAIL)}&redirect=${encodeURIComponent(RETURN_TO)}`,
    )
    expect(resendMock).not.toHaveBeenCalled()
  })

  it("sends one new link with the return path, then counts down before it lets the visitor send another", async () => {
    const pending = Promise.withResolvers<{ sent: true }>()
    resendMock.mockReturnValue(pending.promise)
    const paddedEmail = ` ${TEST_EMAIL} `
    const { user } = await renderVerifyEmail({
      search: `?email=${encodeURIComponent(paddedEmail)}&redirect=${encodeURIComponent(RETURN_TO)}`,
    })

    await user.click(await resendButton(messages.pending.send))
    await user.click(await resendButton(messages.pending.send))
    await act(async () => {
      pending.resolve({ sent: true })
      await pending.promise
    })

    expect(resendMock).toHaveBeenCalledExactlyOnceWith(
      { callbackURL: `${ROUTES.AUTH.CALLBACK}?redirect=${encodeURIComponent(RETURN_TO)}`, email: TEST_EMAIL },
      expect.anything(),
    )
    await expect(screen.findByRole("status")).resolves.toHaveTextContent(
      formattedText({ message: resendMessages.sentIfAccount, values: { email: TEST_EMAIL } }),
    )

    const waiting = await resendButton(messages.pending.send)

    expect(waiting).toBeDisabled()
    expect(waiting).toHaveTextContent(`${RESEND_COOLDOWN_SECONDS / 60}:00`)
  })

  it("says plainly, once the page has asked for the hourly number of links, that it sends no more and when to try again", async () => {
    vi.useFakeTimers({ now: FIRST_REQUEST, shouldAdvanceTime: true })
    reportBrowserTimezone(VISITOR_TIMEZONE)
    const { user } = await renderVerifyEmail({ search: `?email=${encodeURIComponent(TEST_EMAIL)}` })

    for (let request = 0; request < RATE_LIMITS.RECIPIENT_EMAILS.max; request++) {
      await user.click(await resendButton(messages.pending.send))
      await waitFor(async () => {
        await expect(resendButton(messages.pending.send)).resolves.toBeDisabled()
      })
      act(() => {
        vi.advanceTimersByTime(RESEND_COOLDOWN_SECONDS * MILLISECONDS_PER_SECOND)
      })
    }

    await user.click(await resendButton(messages.pending.send))

    const status = await screen.findByRole("status")
    await waitFor(() => {
      expect(status).toHaveTextContent(`You've asked for ${RATE_LIMITS.RECIPIENT_EMAILS.max} links to this address in the last hour`)
    })

    expect(status).toHaveTextContent(RETRY_TIME)
    expect(resendMock).toHaveBeenCalledTimes(RATE_LIMITS.RECIPIENT_EMAILS.max)
    await expect(resendButton(messages.pending.send)).resolves.toBeDisabled()
  })

  it("lets the visitor retry a failed send instead of starting a countdown", async () => {
    resendMock.mockRejectedValueOnce(new Error("Email delivery failed"))
    const { user } = await renderVerifyEmail({ search: `?email=${encodeURIComponent(TEST_EMAIL)}` })

    await user.click(await resendButton(messages.pending.send))
    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.INTERNAL_ERROR)
    })
    await user.click(await resendButton(messages.pending.send))

    await waitFor(() => {
      expect(resendMock).toHaveBeenCalledTimes(2)
    })
  })

  it("swaps the address for a typed one when the visitor uses a different email", async () => {
    const { user } = await renderVerifyEmail({ search: `?email=${encodeURIComponent(TEST_EMAIL)}` })

    await user.click(await screen.findByRole("button", { name: messages.form.useDifferentEmail }))
    const field = screen.getByRole("textbox", { name: messages.form.email })

    expect(field).toHaveValue("")
    expect(screen.queryByRole("button", { name: messages.form.useDifferentEmail })).not.toBeInTheDocument()

    await fill({ field, text: NEW_EMAIL, user })
    await user.click(await resendButton(messages.pending.send))

    await waitFor(() => {
      expect(resendMock).toHaveBeenCalledExactlyOnceWith({ callbackURL: ROUTES.AUTH.CALLBACK, email: NEW_EMAIL }, expect.anything())
    })
  })

  it("asks a visitor without an address for one and refuses an invalid one", async () => {
    const { user } = await renderVerifyEmail()

    await expect(screen.findByText(matchableText({ message: messages.pending.askEmail, values: { hours: 1 } }))).resolves.toBeVisible()

    await user.click(await resendButton(messages.pending.send))

    await expect(screen.findByRole("alert")).resolves.toHaveTextContent(authValidationsMessages.emailInvalid)

    await fill({ field: screen.getByRole("textbox", { name: messages.form.email }), text: "not-an-address", user })
    await user.click(await resendButton(messages.pending.send))

    expect(resendMock).not.toHaveBeenCalled()
  })
})

describe("verify email page after a link that no longer works", () => {
  it("offers a new link for an expired or used one, to the address it was sent to", async () => {
    const { user } = await renderVerifyEmail({ search: `?error=TOKEN_EXPIRED&email=${encodeURIComponent(TEST_EMAIL)}` })

    await expect(screen.findByRole("heading", { level: 1, name: messages.invalid.title })).resolves.toBeVisible()
    expect(screen.getByText(TEST_EMAIL, { selector: "strong" })).toBeVisible()

    await user.click(await resendButton(messages.invalid.send))

    await waitFor(() => {
      expect(resendMock).toHaveBeenCalledExactlyOnceWith({ callbackURL: ROUTES.AUTH.CALLBACK, email: TEST_EMAIL }, expect.anything())
    })
  })

  it("asks for the address when an expired link carried none", async () => {
    await renderVerifyEmail({ search: "?error=INVALID_TOKEN" })

    await expect(screen.findByText(messages.invalid.askEmail)).resolves.toBeVisible()
    expect(screen.getByRole("textbox", { name: messages.form.email })).toBeVisible()
  })

  it("tells a visitor whose address is already confirmed to sign in, with the address and the return path", async () => {
    await renderVerifyEmail({ search: `?verified=true&email=${encodeURIComponent(TEST_EMAIL)}&redirect=${encodeURIComponent(RETURN_TO)}` })

    await expect(screen.findByRole("heading", { level: 1, name: messages.confirmed.title })).resolves.toBeVisible()
    expect(screen.getByText(messages.confirmed.description)).toBeVisible()
    expect(screen.getByRole("link", { name: messages.confirmed.signIn })).toHaveAttribute(
      "href",
      `${ROUTES.AUTH.SIGN_IN}?email=${encodeURIComponent(TEST_EMAIL)}&redirect=${encodeURIComponent(RETURN_TO)}`,
    )
    expect(screen.queryByRole("button", { name: /resend/iu })).not.toBeInTheDocument()
  })

  it("keeps the selected locale on the way back to sign in", async () => {
    await renderVerifyEmail({ locale: "pl-PL", search: `?email=${encodeURIComponent(TEST_EMAIL)}` })

    await expect(screen.findByRole("link", { name: plPagesAuthVerifyEmailMessages.form.backToSignIn })).resolves.toHaveAttribute(
      "href",
      `/pl-PL${ROUTES.AUTH.SIGN_IN}?email=${encodeURIComponent(TEST_EMAIL)}`,
    )
  })
})

describe("verify email page, signed in", () => {
  it("names the account's address, sends to it and offers no way back to sign in", async () => {
    sessionRequest.mockResolvedValue(unverifiedSession())
    const { user } = await renderVerifyEmail({ search: "?email=someone-else%40example.com" })

    await expect(screen.findByText(TEST_EMAIL, { selector: "strong" })).resolves.toBeVisible()
    expect(screen.queryByRole("link", { name: messages.form.backToSignIn })).not.toBeInTheDocument()

    await user.click(await resendButton(messages.pending.send))

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(formattedText({ message: resendMessages.sent, values: { email: TEST_EMAIL } }))
    })

    expect(resendMock).toHaveBeenCalledExactlyOnceWith({ callbackURL: ROUTES.AUTH.CALLBACK, email: TEST_EMAIL }, expect.anything())
  })

  it("moves the account to a different address and shows it", async () => {
    sessionRequest.mockResolvedValue(unverifiedSession())
    const { user } = await renderVerifyEmail()

    await user.click(await screen.findByRole("button", { name: messages.form.useDifferentEmail }))
    sessionRequest.mockResolvedValue(unverifiedSession(NEW_EMAIL))
    await fill({ field: screen.getByRole("textbox", { name: changeEmailMessages.label }), text: NEW_EMAIL, user })
    await user.click(screen.getByRole("button", { name: changeEmailMessages.submit }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(formattedText({ message: changeEmailMessages.changed, values: { email: NEW_EMAIL } }))
    })

    expect(changeEmailMock).toHaveBeenCalledExactlyOnceWith({ callbackURL: ROUTES.AUTH.CALLBACK, newEmail: NEW_EMAIL }, expect.anything())
    await expect(screen.findByText(NEW_EMAIL, { selector: "strong" })).resolves.toBeVisible()
  })

  it("continues to the return path by itself once the link is opened elsewhere", async () => {
    sessionRequest.mockResolvedValue(unverifiedSession())
    const { queryClient, router } = await renderVerifyEmail({ search: `?redirect=${encodeURIComponent(RETURN_TO)}` })

    await expect(screen.findByText(TEST_EMAIL, { selector: "strong" })).resolves.toBeVisible()

    sessionRequest.mockResolvedValue(createAuthSessionFixture())
    await act(() => queryClient.invalidateQueries({ queryKey: getCurrentSessionQuery.queryKey }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.AUTH.CALLBACK)
    })

    expect(router.state.location.searchStr).toBe(`?${new URLSearchParams({ redirect: RETURN_TO }).toString()}`)
  })
})
