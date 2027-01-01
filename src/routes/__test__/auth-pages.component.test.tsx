import { act, screen, waitFor } from "@testing-library/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { expireSession } from "~/src/integrations/better-auth/auth.session"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { SEO } from "~/src/modules/_core/constants/seo"
import { accountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { seedApp } from "~/src/routes/__test__/data/app-pages"

import { writeCookie } from "~/src/lib/browser/write-cookie"
import { buildTitle } from "~/src/lib/seo/seo"
import { renderPage } from "~/src/lib/testing/render/page"

import { seedAdminQueries } from "~/src/presentation/components/custom/admin/__test__/fixtures"

import gateMessages from "~/messages/en-US/auth.gate.json"
import gateFactsMessages from "~/messages/en-US/auth.gate.repository-facts.json"
import layoutMessages from "~/messages/en-US/auth.layout.json"
import forgotPasswordMessages from "~/messages/en-US/pages.auth.forgot-password.json"
import resetPasswordMessages from "~/messages/en-US/pages.auth.reset-password.json"
import signInMessages from "~/messages/en-US/pages.auth.sign-in.json"
import signUpMessages from "~/messages/en-US/pages.auth.sign-up.json"
import twoFactorSetupMessages from "~/messages/en-US/pages.auth.two-factor-setup.json"
import twoFactorMessages from "~/messages/en-US/pages.auth.two-factor.json"
import verifyEmailMessages from "~/messages/en-US/pages.auth.verify-email.json"
import { APP_NAME, APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

describe("authentication pages", () => {
  it.each([
    { heading: signInMessages.form.title, metadata: signInMessages.metadata, path: ROUTES.AUTH.SIGN_IN },
    { heading: signUpMessages.form.title, metadata: signUpMessages.metadata, path: ROUTES.AUTH.SIGN_UP },
    { heading: forgotPasswordMessages.form.title, metadata: forgotPasswordMessages.metadata, path: ROUTES.AUTH.FORGOT_PASSWORD },
    { heading: resetPasswordMessages.form.title, metadata: resetPasswordMessages.metadata, path: ROUTES.AUTH.RESET_PASSWORD },
    { heading: twoFactorMessages.form.title, metadata: twoFactorMessages.metadata, path: ROUTES.AUTH.TWO_FACTOR },
    { heading: verifyEmailMessages.pending.title, metadata: verifyEmailMessages.metadata, path: ROUTES.AUTH.VERIFY_EMAIL },
  ])("shows $path under its heading, titled, out of search results and with the way back to the website", async (page) => {
    await renderPage({ path: page.path })

    expect(screen.getByRole("heading", { level: 1, name: page.heading })).toBeVisible()
    expect(screen.getByRole("link", { name: layoutMessages.website })).toHaveAttribute("href", ROUTES.HOME)
    expect(document.title).toBe(buildTitle({ locale: I18N.SUPPORTED_LOCALE.EN_US, title: page.metadata.title }))
    expect(document.querySelector("meta[name=description]")).toHaveAttribute(
      "content",
      formattedText({ message: page.metadata.description, values: { appName: APP_NAME } }),
    )
    expect(document.querySelector("meta[name=robots]")).toHaveAttribute("content", SEO.ROBOTS.NOINDEX_NOFOLLOW)
  })

  it("says beside the form how much of the code the tests cover, what an account costs and who owns the code", async () => {
    await renderPage({ path: ROUTES.AUTH.SIGN_IN })

    const { coverageThreshold } = REPOSITORY_FACTS

    expect(screen.getByText(formattedText({ message: gateFactsMessages.coverage, values: { coverageThreshold } }))).toBeInTheDocument()
    expect(screen.getByText("$0 per MAU, forever")).toBeInTheDocument()
    expect(screen.getByText(gateMessages.assurances.ownership)).toBeInTheDocument()
  })

  it.each([
    { headline: gateMessages.headline, path: ROUTES.AUTH.SIGN_IN },
    { headline: gateMessages.signUpHeadline, path: ROUTES.AUTH.SIGN_UP },
  ])("greets the reader of $path in their own words and offers the same providers", async ({ headline, path }) => {
    await renderPage({ path })

    expect(screen.getByText(headline)).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeVisible()
    expect(screen.getByRole("button", { name: "Continue with GitHub" })).toBeVisible()
  })

  it.each([
    { from: ROUTES.AUTH.SIGN_IN, link: "Sign up", to: ROUTES.AUTH.SIGN_UP },
    { from: ROUTES.AUTH.SIGN_UP, link: "Sign in", to: ROUTES.AUTH.SIGN_IN },
  ])("leads from $from to $to, with the page to return to", async ({ from, link, to }) => {
    const search = `?redirect=${encodeURIComponent(ROUTES.APP.SETTINGS.INDEX)}`
    await renderPage({ path: `${from}${search}` })

    expect(screen.getByRole("link", { name: link })).toHaveAttribute("href", `${to}${search}`)
  })

  it.each([
    { address: "person@example.com", filled: "person@example.com", page: ROUTES.AUTH.SIGN_IN },
    { address: "person@example.com", filled: "person@example.com", page: ROUTES.AUTH.FORGOT_PASSWORD },
    { address: "person@", filled: "", page: ROUTES.AUTH.SIGN_IN },
    { address: "person@", filled: "", page: ROUTES.AUTH.FORGOT_PASSWORD },
  ])('opens $page from a link that carries $address with "$filled" in the email field', async ({ address, filled, page }) => {
    await renderPage({ path: `${page}?${new URLSearchParams({ email: address })}` })

    expect(screen.getByRole("textbox", { name: "Email" })).toHaveValue(filled)
  })

  it.each([ROUTES.AUTH.SIGN_IN, ROUTES.AUTH.CALLBACK, ROUTES.AUTH.TWO_FACTOR_SETUP])(
    "sends a signed-in customer from %s to their workspace",
    async (path) => {
      vi.spyOn(currentSessionQuery, "queryFn").mockResolvedValue(createAuthSessionFixture())
      const { router } = await renderPage({ account: {}, path, seed: seedApp })

      expect(router.state.location.pathname).toBe(ROUTES.APP.INDEX)
    },
  )

  it.each([ROUTES.AUTH.SIGN_UP, ROUTES.AUTH.CALLBACK])("sends a signed-in administrator from %s to the admin console", async (path) => {
    vi.spyOn(currentSessionQuery, "queryFn").mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.ADMIN }))
    const { router } = await renderPage({ account: { role: AUTH.ROLE.ADMIN }, path, seed: seedAdminQueries })

    expect(router.state.location.pathname).toBe(ROUTES.ADMIN.INDEX)
  })

  it("sends a visitor without a session from the callback to sign in without saying a session ended", async () => {
    vi.spyOn(currentSessionQuery, "queryFn").mockResolvedValue(null)
    const { router } = await renderPage({ path: ROUTES.AUTH.CALLBACK })

    expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_IN)
    expect(router.state.location.searchStr).toBe("")
    expect(screen.queryByText(signInMessages.sessionEnded)).not.toBeInTheDocument()
  })

  it.each([ROUTES.AUTH.SIGN_IN, ROUTES.AUTH.CALLBACK, ROUTES.AUTH.TWO_FACTOR_SETUP])(
    "sends a signed-in customer from %s to the page they asked for",
    async (path) => {
      vi.spyOn(currentSessionQuery, "queryFn").mockResolvedValue(createAuthSessionFixture())
      const { router } = await renderPage({ account: {}, path: `${path}?redirect=${ROUTES.APP.SETTINGS.INDEX}`, seed: seedApp })

      expect(router.state.location.pathname).toBe(ROUTES.APP.SETTINGS.INDEX)
    },
  )
})

describe("the staff two-factor step", () => {
  it("explains to staff without two-factor authentication why the console needs it", async () => {
    await renderPage({
      account: { role: AUTH.ROLE.EDITOR, twoFactorEnabled: false },
      path: `${ROUTES.AUTH.TWO_FACTOR_SETUP}?redirect=${ROUTES.ADMIN.INDEX}`,

      seed: (queryClient) => {
        queryClient.setQueryData(accountsQuery.queryKey, [])
      },
    })

    expect(screen.getByRole("heading", { level: 1, name: twoFactorSetupMessages.title })).toBeVisible()
    expect(screen.getByText(twoFactorSetupMessages.description)).toBeVisible()
    expect(document.title).toBe(buildTitle({ locale: I18N.SUPPORTED_LOCALE.EN_US, title: twoFactorSetupMessages.metadata.title }))
  })

  it("sends staff with two-factor authentication on to the console", async () => {
    const { router } = await renderPage({
      account: { role: AUTH.ROLE.EDITOR },
      path: ROUTES.AUTH.TWO_FACTOR_SETUP,
      seed: seedAdminQueries,
    })

    expect(router.state.location.pathname).toBe(ROUTES.ADMIN.INDEX)
  })

  it.each([ROUTES.AUTH.TWO_FACTOR_SETUP, ROUTES.ADMIN.USERS.ALL])(
    "sends a signed-out visitor from %s to sign in and back",
    async (path) => {
      const { router } = await renderPage({ path })

      expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_IN)
      expect(router.state.location.searchStr).toBe(`?redirect=${encodeURIComponent(path)}`)
    },
  )
})

describe("sessions that ended", () => {
  it("says the session ended, and names the page it returns to, when a signed-in visitor's session expires", async () => {
    const { queryClient, router } = await renderPage({ account: {}, path: ROUTES.PRIVACY })
    vi.spyOn(currentSessionQuery, "queryFn").mockResolvedValue(null)
    await expireSession(queryClient)

    await act(() => router.navigate({ search: { redirect: ROUTES.APP.SETTINGS.INDEX }, to: ROUTES.AUTH.CALLBACK }))

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent(
        formattedText({ message: signInMessages.sessionEndedTo, values: { page: "Settings" } }),
      )
    })

    expect(router.state.location.searchStr).toBe(
      `?redirect=${encodeURIComponent(ROUTES.APP.SETTINGS.INDEX)}&error=${ERROR_CODES.SESSION_EXPIRED.code}`,
    )
  })

  it("says the session ended without naming a page when the link carries no return path", async () => {
    await renderPage({ path: `${ROUTES.AUTH.SIGN_IN}?error=${ERROR_CODES.SESSION_EXPIRED.code}` })

    expect(screen.getByRole("status")).toHaveTextContent(signInMessages.sessionEnded)
  })
})

describe("the reset password page", () => {
  it.each(["", "?token=", "?error=INVALID_TOKEN", "?error=Call%20%2B1%20555%200100&token=otherwise-valid"])(
    "offers a fresh reset link without echoing the address: %j",
    async (search) => {
      await renderPage({ path: `${ROUTES.AUTH.RESET_PASSWORD}${search}` })

      expect(screen.getByText(resetPasswordMessages.form.invalidToken)).toBeVisible()
      expect(screen.queryByText(/INVALID_TOKEN|555 0100/u)).not.toBeInTheDocument()
      expect(screen.getByRole("link", { name: resetPasswordMessages.form.requestNewLink })).toHaveAttribute(
        "href",
        ROUTES.AUTH.FORGOT_PASSWORD,
      )
      expect(screen.queryByTestId("reset-password-form-submit-button")).not.toBeInTheDocument()
    },
  )

  it("shows the password form for a reset token, whatever a malformed error says", async () => {
    await renderPage({ path: `${ROUTES.AUTH.RESET_PASSWORD}?token=valid-reset-token&error=false` })

    expect(screen.getByTestId("reset-password-form-submit-button")).toBeEnabled()
    expect(screen.queryByText(resetPasswordMessages.form.invalidToken)).not.toBeInTheDocument()
  })
})

describe("the return path of a sign-up", () => {
  it.each([
    { redirect: "/pl-PL/app/settings", search: "?redirect=%2Fpl-PL%2Fapp%2Fsettings" },
    { redirect: undefined, search: "?redirect=%2F%2Fevil.example" },
    { redirect: undefined, search: "?redirect=https%3A%2F%2Fevil.example%2Fapp" },
  ])("keeps a path of this site and drops any other address: $search", async ({ redirect, search }) => {
    const { router } = await renderPage({ path: `${ROUTES.AUTH.SIGN_UP}${search}` })

    expect(router.state.matches.map((match) => match.search)).toContainEqual({ redirect })
  })
})

describe("a session cookie the server no longer knows", () => {
  it("says the session ended, without naming a page it cannot name", async () => {
    vi.spyOn(currentSessionQuery, "queryFn").mockResolvedValue(null)
    const { queryClient, router } = await renderPage({ path: ROUTES.PRIVACY })
    writeCookie({ name: `${APP_SLUG}.session_token`, value: "expired" })
    queryClient.setQueryData(currentSessionQuery.queryKey, createAuthSessionFixture())
    await expireSession(queryClient)

    await act(() => router.navigate({ search: { redirect: ROUTES.BLOG.INDEX }, to: ROUTES.AUTH.CALLBACK }))

    await expect(screen.findByRole("status")).resolves.toHaveTextContent(signInMessages.sessionEnded)
  })
})
