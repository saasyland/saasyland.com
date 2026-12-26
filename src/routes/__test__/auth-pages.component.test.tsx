import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createMemoryHistory, createRoute, createRouter } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createTranslator } from "use-intl"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { TranslationsProvider } from "~/src/providers/translations-provider"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { AUTH_PROVIDER, EMAIL_LINK_LIFETIME_HOURS } from "~/src/integrations/better-auth/auth.constants"
import { SESSION_EXPIRED_CODE } from "~/src/integrations/better-auth/auth.errors"
import { formattedText, getTestNamespace } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { messagesQueryOptions } from "~/src/integrations/use-intl/i18n.messages"

import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { ROBOTS } from "~/src/modules/_core/constants/seo"
import type { listAccounts } from "~/src/modules/account/use-cases/list-accounts"
import { type getCurrentSession, getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import type { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"
import { VERIFICATION_MUTATION_KEYS } from "~/src/modules/verification/verification.constants"

import { Route as RootRoute } from "~/src/routes/__root"
import { Route as AuthRoute } from "~/src/routes/auth"
import { Route as CallbackRoute } from "~/src/routes/auth.callback"
import { Route as ForgotPasswordRoute } from "~/src/routes/auth.forgot-password"
import { Route as ResetPasswordRoute } from "~/src/routes/auth.reset-password"
import { Route as SignInRoute } from "~/src/routes/auth.sign-in"
import { Route as SignUpRoute } from "~/src/routes/auth.sign-up"
import { Route as TwoFactorRoute } from "~/src/routes/auth.two-factor"
import { Route as TwoFactorSetupRoute } from "~/src/routes/auth.two-factor-setup"
import { Route as VerifyEmailRoute } from "~/src/routes/auth.verify-email"

import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { present } from "~/src/lib/testing/lib/present"

import authGateMessages from "~/messages/en-US/auth.gate.json"
import authGateRepositoryFactsMessages from "~/messages/en-US/auth.gate.repository-facts.json"
import authLayoutMessages from "~/messages/en-US/auth.layout.json"
import pagesAuthForgotPasswordMessages from "~/messages/en-US/pages.auth.forgot-password.json"
import pagesAuthResetPasswordMessages from "~/messages/en-US/pages.auth.reset-password.json"
import pagesAuthSignInMessages from "~/messages/en-US/pages.auth.sign-in.json"
import pagesAuthSignUpMessages from "~/messages/en-US/pages.auth.sign-up.json"
import pagesAuthTwoFactorSetupMessages from "~/messages/en-US/pages.auth.two-factor-setup.json"
import pagesAuthTwoFactorMessages from "~/messages/en-US/pages.auth.two-factor.json"
import pagesAuthVerifyEmailMessages from "~/messages/en-US/pages.auth.verify-email.json"
import { APP_NAME, APP_SLUG } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())
const accountsRequest = vi.hoisted(() => vi.fn<typeof listAccounts>())
const sendVerificationEmail = vi.hoisted(() => vi.fn<NonNullable<typeof sendVerificationEmailMutation.mutationFn>>())

vi.mock(import("~/src/modules/verification/use-cases/send-verification-email"), () => ({
  sendVerificationEmailMutation: { mutationFn: sendVerificationEmail, mutationKey: VERIFICATION_MUTATION_KEYS.SEND_EMAIL },
}))

vi.mock(import("~/src/modules/account/use-cases/list-accounts"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, listAccountsQuery: { ...actual.listAccountsQuery, queryFn: accountsRequest } }
})

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getCurrentSessionQuery: { ...actual.getCurrentSessionQuery, queryFn: sessionRequest } }
})

const createAuthRouter = (path: string) => {
  const root = RootRoute
  Reflect.deleteProperty(root.options, "shellComponent")
  Object.assign(AuthRoute.options, { getParentRoute: () => root, id: "/auth", path: "/auth" })
  const children = [
    ["callback", CallbackRoute],
    ["forgot-password", ForgotPasswordRoute],
    ["reset-password", ResetPasswordRoute],
    ["sign-in", SignInRoute],
    ["sign-up", SignUpRoute],
    ["two-factor", TwoFactorRoute],
    ["two-factor-setup", TwoFactorSetupRoute],
    ["verify-email", VerifyEmailRoute],
  ] as const
  for (const [routePath, route] of children) {
    Object.assign(route.options, { getParentRoute: () => AuthRoute, id: `/${routePath}`, path: `/${routePath}` })
  }

  const home = createRoute({ component: () => <h1>Website home</h1>, getParentRoute: () => root, path: "/" })
  const app = createRoute({ component: () => <h1>Customer workspace</h1>, getParentRoute: () => root, path: "/app" })
  const admin = createRoute({ component: () => <h1>Admin workspace</h1>, getParentRoute: () => root, path: "/admin" })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const authChildren = children.map(([, route]) => route)
  const routeTree = root.addChildren([home, app, admin, AuthRoute.addChildren(authChildren)])
  const router = createRouter({
    InnerWrap: TranslationsProvider,
    context: { queryClient },
    defaultPendingMinMs: 0,
    history: createMemoryHistory({ initialEntries: [path] }),
    routeTree,
  })

  return { queryClient, router }
}

const renderAuth = async (path: string) => {
  const { queryClient, router } = createAuthRouter(path)
  const view = render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  )
  await act(() => router.load())

  return { ...view, queryClient, router }
}

beforeEach(() => {
  sessionRequest.mockReset().mockResolvedValue(null)
  accountsRequest.mockReset().mockResolvedValue([{ createdAt: new Date(), id: "credential-account", providerId: AUTH_PROVIDER.CREDENTIAL }])
  sendVerificationEmail.mockReset().mockResolvedValue({ sent: true })
  vi.spyOn(globalThis, "scrollTo").mockReturnValue()
  stubMatchMedia(() => false)
})

describe("authentication routes", () => {
  it.each([
    [ROUTES.AUTH.SIGN_IN, "sign-in", pagesAuthSignInMessages.form.title],
    [ROUTES.AUTH.SIGN_UP, "sign-up", pagesAuthSignUpMessages.form.title],
    [ROUTES.AUTH.FORGOT_PASSWORD, "forgot-password", pagesAuthForgotPasswordMessages.form.title],
    [ROUTES.AUTH.RESET_PASSWORD, "reset-password", pagesAuthResetPasswordMessages.form.title],
    [ROUTES.AUTH.TWO_FACTOR, "two-factor", pagesAuthTwoFactorMessages.form.title],
    [ROUTES.AUTH.VERIFY_EMAIL, "verify-email", pagesAuthVerifyEmailMessages.pending.title],
  ] as const)("renders %s with its translated heading, navigation, and route metadata", async (path, namespace, title) => {
    const { queryClient, router } = await renderAuth(path)

    await expect(screen.findByRole("heading", { level: 1, name: title })).resolves.toBeVisible()
    expect(screen.getByRole("link", { name: authLayoutMessages.website })).toHaveAttribute("href", ROUTES.HOME)
    expect(
      queryClient.getQueryData(messagesQueryOptions({ locale: "en-US", namespace: `pages.auth.${namespace}` }).queryKey),
    ).toStrictEqual(getTestNamespace({ locale: "en-US", namespace: `pages.auth.${namespace}` }))
    expect(router.state.matches.at(-1)?.meta).toStrictEqual(expect.arrayContaining([expect.objectContaining({ name: "description" })]))
    expect(router.state.matches[0]?.meta).toContainEqual({ content: ROBOTS.NOINDEX_NOFOLLOW, name: "robots" })
  })

  it("says beside the form how much of the code the tests cover", async () => {
    await renderAuth(ROUTES.AUTH.SIGN_IN)

    const gateFacts = createTranslator({ locale: "en-US", messages: authGateRepositoryFactsMessages })
    const coverage = gateFacts("coverage", { coverageThreshold: REPOSITORY_FACTS.coverageThreshold })

    await expect(screen.findByText(coverage)).resolves.toBeInTheDocument()
  })

  it("says beside the form what an account costs and who owns the code", async () => {
    await renderAuth(ROUTES.AUTH.SIGN_IN)

    await expect(screen.findByText("$0 per MAU, forever")).resolves.toBeInTheDocument()
    expect(screen.getByText(authGateMessages.assurances.ownership)).toBeInTheDocument()
  })

  it("uses new-account copy on signup, returning-account copy on sign in, and the same provider buttons on both", async () => {
    const { router } = await renderAuth(ROUTES.AUTH.SIGN_UP)

    await expect(screen.findByText(authGateMessages.signUpHeadline)).resolves.toBeInTheDocument()
    expect(screen.queryByText(authGateMessages.headline)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeVisible()
    expect(screen.getByRole("button", { name: "Continue with GitHub" })).toBeVisible()

    await act(() => router.navigate({ to: ROUTES.AUTH.SIGN_IN }))

    await expect(screen.findByText(authGateMessages.headline)).resolves.toBeInTheDocument()
    expect(screen.queryByText(authGateMessages.signUpHeadline)).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Continue with Google" })).toBeVisible()
    expect(screen.getByRole("button", { name: "Continue with GitHub" })).toBeVisible()
    expect(screen.getByRole("link", { name: "Sign up" })).toHaveAttribute("href", ROUTES.AUTH.SIGN_UP)
  })

  it.each([
    [ROUTES.AUTH.SIGN_IN, ROLE_CODES.CUSTOMER, "Customer workspace"],
    [ROUTES.AUTH.SIGN_UP, ROLE_CODES.ADMIN, "Admin workspace"],
    [ROUTES.AUTH.CALLBACK, ROLE_CODES.CUSTOMER, "Customer workspace"],
    [ROUTES.AUTH.CALLBACK, ROLE_CODES.ADMIN, "Admin workspace"],
  ])("redirects a signed-in %s visitor with role %s to their workspace", async (path, role, heading) => {
    sessionRequest.mockResolvedValue(createAuthSessionFixture({ role }))
    await renderAuth(path)

    await expect(screen.findByRole("heading", { name: heading })).resolves.toBeVisible()
    expect(sessionRequest).toHaveBeenCalledOnce()
  })

  it("sends a visitor without a session from the callback to sign in without saying a session ended", async () => {
    const { router } = await renderAuth(ROUTES.AUTH.CALLBACK)

    await expect(screen.findByRole("heading", { name: pagesAuthSignInMessages.form.title })).resolves.toBeVisible()
    expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_IN)
    expect(router.options.context.queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toBeNull()
    expect(screen.queryByText(pagesAuthSignInMessages.sessionEnded)).not.toBeInTheDocument()
  })
})

describe("the staff two-factor step", () => {
  it("explains to staff without two-factor authentication why the console needs it and loads its page data", async () => {
    sessionRequest.mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.EDITOR, twoFactorEnabled: false }))
    const { queryClient, router } = await renderAuth(`${ROUTES.AUTH.TWO_FACTOR_SETUP}?redirect=${encodeURIComponent(ROUTES.ADMIN.INDEX)}`)

    await expect(screen.findByRole("heading", { level: 1, name: pagesAuthTwoFactorSetupMessages.title })).resolves.toBeVisible()
    expect(screen.getByText(pagesAuthTwoFactorSetupMessages.description)).toBeVisible()
    expect(screen.getByRole("button", { name: pagesAuthTwoFactorSetupMessages.start })).toBeVisible()
    expect(accountsRequest).toHaveBeenCalledOnce()
    expect(
      queryClient.getQueryData(messagesQueryOptions({ locale: "en-US", namespace: "pages.auth.two-factor-setup" }).queryKey),
    ).toStrictEqual(getTestNamespace({ locale: "en-US", namespace: "pages.auth.two-factor-setup" }))
    expect(router.state.matches.at(-1)?.meta).toStrictEqual(expect.arrayContaining([expect.objectContaining({ name: "description" })]))
  })

  it("sends a customer from the step to their workspace", async () => {
    sessionRequest.mockResolvedValue(createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER }))
    await renderAuth(ROUTES.AUTH.TWO_FACTOR_SETUP)

    await expect(screen.findByRole("heading", { name: "Customer workspace" })).resolves.toBeVisible()
  })
})

describe("sessions that ended", () => {
  it("says the session ended, and names the page it returns to, when a signed-in visitor's session expires", async () => {
    sessionRequest.mockResolvedValueOnce(createAuthSessionFixture())
    const { router } = await renderAuth(ROUTES.HOME)
    await act(() => router.options.context.queryClient.query(getCurrentSessionQuery))

    await act(() => router.navigate({ search: { redirect: ROUTES.APP.SETTINGS.INDEX }, to: ROUTES.AUTH.CALLBACK }))

    await expect(screen.findByRole("status")).resolves.toHaveTextContent(
      formattedText({ message: pagesAuthSignInMessages.sessionEndedTo, values: { page: "Settings" } }),
    )
    expect(router.state.location.searchStr).toBe(`?redirect=${encodeURIComponent(ROUTES.APP.SETTINGS.INDEX)}&error=${SESSION_EXPIRED_CODE}`)
  })

  it("says the session ended without naming a page it cannot name, when the browser still holds the session cookie", async () => {
    vi.mocked(getRequest).mockReturnValue(
      new Request("http://127.0.0.1:3000/", { headers: { cookie: `${APP_SLUG}.session_token=expired` } }),
    )
    await renderAuth(`${ROUTES.AUTH.CALLBACK}?redirect=${encodeURIComponent(ROUTES.BLOG.INDEX)}`)

    await expect(screen.findByRole("status")).resolves.toHaveTextContent(pagesAuthSignInMessages.sessionEnded)
  })

  it("says the session ended without naming a page when the link carries no return path", async () => {
    await renderAuth(`${ROUTES.AUTH.SIGN_IN}?error=${SESSION_EXPIRED_CODE}`)

    await expect(screen.findByRole("status")).resolves.toHaveTextContent(pagesAuthSignInMessages.sessionEnded)
  })
})

describe("verification routes", () => {
  it("uses the new-account headline beside the verify page", async () => {
    await renderAuth(ROUTES.AUTH.VERIFY_EMAIL)

    await expect(screen.findByText(authGateMessages.signUpHeadline)).resolves.toBeInTheDocument()
  })

  it.each(["", "?error=INVALID_TOKEN", "?error=Call%20%2B1%20555%200100&token=otherwise-valid"])(
    "offers a fresh reset link without echoing the URL error: %s",
    async (search) => {
      await renderAuth(`${ROUTES.AUTH.RESET_PASSWORD}${search}`)

      await expect(screen.findByText(pagesAuthResetPasswordMessages.form.invalidToken)).resolves.toBeVisible()
      expect(screen.queryByText(/INVALID_TOKEN|555 0100/u)).not.toBeInTheDocument()
      expect(screen.getByRole("link", { name: pagesAuthResetPasswordMessages.form.requestNewLink })).toHaveAttribute(
        "href",
        ROUTES.AUTH.FORGOT_PASSWORD,
      )
      expect(screen.queryByTestId("reset-password-form-submit-button")).not.toBeInTheDocument()
    },
  )

  it("accepts a valid reset token and exposes the password form", async () => {
    await renderAuth(`${ROUTES.AUTH.RESET_PASSWORD}?token=valid-reset-token`)

    await expect(screen.findByTestId("reset-password-form-submit-button")).resolves.toBeEnabled()
    expect(screen.queryByText(pagesAuthResetPasswordMessages.form.invalidToken)).not.toBeInTheDocument()
  })

  it.each([
    { expected: { redirect: "/pl-PL/app/settings" }, path: `${ROUTES.AUTH.SIGN_UP}?redirect=%2Fpl-PL%2Fapp%2Fsettings` },
    { expected: { redirect: undefined }, path: `${ROUTES.AUTH.SIGN_UP}?redirect=%2F%2Fevil.example` },
    { expected: { redirect: undefined }, path: `${ROUTES.AUTH.SIGN_UP}?redirect=https%3A%2F%2Fevil.example%2Fapp` },
    { expected: { error: undefined, token: "valid" }, path: `${ROUTES.AUTH.RESET_PASSWORD}?token=valid&error=false` },
    { expected: { token: undefined }, path: `${ROUTES.AUTH.RESET_PASSWORD}?token=` },
    { expected: { error: undefined }, path: `${ROUTES.AUTH.SIGN_IN}?error=%5B%5D` },
  ])("replaces a missing or malformed search value with its fallback: $path", async ({ expected, path }) => {
    const { router } = createAuthRouter(path)
    await router.load()

    expect(router.state.matches.at(-1)?.search).toStrictEqual(expected)
  })

  it("validates untrusted search values before rendering the verification page", async () => {
    const untrusted = createAuthRouter(`${ROUTES.AUTH.VERIFY_EMAIL}?email=4&error=false&token=%7B%7D&verified=false`).router
    await untrusted.load()

    expect(untrusted.state.matches.at(-1)?.search).toStrictEqual({ email: undefined, error: undefined, token: undefined, verified: false })

    const trusted = createAuthRouter(`${ROUTES.AUTH.VERIFY_EMAIL}?email=person%40example.com&error=expired&verified=true`).router
    await trusted.load()

    expect(trusted.state.matches.at(-1)?.search).toStrictEqual({ email: "person@example.com", error: "expired", verified: true })
  })

  it("does not consume a verification token when the link is prefetched", async () => {
    const { router } = await renderAuth(ROUTES.HOME)
    const matches = await act(() =>
      router.preloadRoute({
        search: () => ({ email: "", error: "", token: "verification-token", verified: false }),
        to: ROUTES.AUTH.VERIFY_EMAIL,
      }),
    )

    expect(matches?.at(-1)).toMatchObject({
      loaderData: {
        locale: "en-US",
        metadata: {
          description: formattedText({ message: pagesAuthVerifyEmailMessages.metadata.description, values: { appName: APP_NAME } }),
          title: pagesAuthVerifyEmailMessages.metadata.title,
        },
      },
      routeId: "/auth/verify-email",
      status: "success",
    })
    expect(router.state.location.pathname).toBe(ROUTES.HOME)
    expect(screen.getByRole("heading", { name: "Website home" })).toBeVisible()
  })

  it("hands the verification token to Better Auth with the application callback URL", async () => {
    const { router } = createAuthRouter(`${ROUTES.AUTH.VERIFY_EMAIL}?token=token%2Bwith%26symbols`)
    const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
    await router.load()

    expect(navigate).toHaveBeenCalledWith(expect.objectContaining({ reloadDocument: true, replace: true }))

    const destination = navigate.mock.calls.at(0)?.[0]?.href
    const redirect = new URL(present(destination), "https://example.com")

    expect(redirect.pathname).toBe(ROUTES.API.AUTH.VERIFY_EMAIL)
    expect(redirect.searchParams.get("token")).toBe("token+with&symbols")
    expect(redirect.searchParams.get("callbackURL")).toBe(`${ROUTES.AUTH.VERIFY_EMAIL}?verified=true`)
  })

  it("carries the address a verification token names into the callback, so an expired link can offer a new one", async () => {
    const payload = btoa(JSON.stringify({ email: "person@example.com" })).replaceAll("=", "")
    const { router } = createAuthRouter(`${ROUTES.AUTH.VERIFY_EMAIL}?token=header.${payload}.signature&redirect=%2Fapp`)
    const navigate = vi.spyOn(router, "navigate").mockResolvedValue()
    await router.load()
    const redirect = new URL(present(navigate.mock.calls.at(0)?.[0]?.href), "https://example.com")

    expect(redirect.searchParams.get("callbackURL")).toBe(
      `${ROUTES.AUTH.VERIFY_EMAIL}?email=person%40example.com&redirect=%2Fapp&verified=true`,
    )
  })

  it("tells a signed-out visitor whose link was already used that the address is confirmed", async () => {
    const { router } = await renderAuth(`${ROUTES.AUTH.VERIFY_EMAIL}?verified=true&email=person%40example.com`)

    await expect(screen.findByRole("heading", { name: pagesAuthVerifyEmailMessages.confirmed.title })).resolves.toBeVisible()
    expect(router.state.location.pathname).toBe(ROUTES.AUTH.VERIFY_EMAIL)
  })

  it("redirects verified accounts through the guarded callback", async () => {
    sessionRequest.mockResolvedValue(createAuthSessionFixture())
    const { router } = await renderAuth(`${ROUTES.AUTH.VERIFY_EMAIL}?verified=true`)

    await expect(screen.findByRole("heading", { name: "Customer workspace" })).resolves.toBeVisible()
    expect(router.state.location.pathname).toBe(ROUTES.APP.INDEX)
  })

  it("keeps a rejected verification link on the recovery panel", async () => {
    const { router } = await renderAuth(`${ROUTES.AUTH.VERIFY_EMAIL}?verified=true&error=expired&email=person%40example.com`)

    await expect(screen.findByRole("heading", { name: pagesAuthVerifyEmailMessages.invalid.title })).resolves.toBeVisible()
    expect(router.state.location.pathname).toBe(ROUTES.AUTH.VERIFY_EMAIL)
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()

    await userEvent.setup({ delay: null }).click(screen.getByRole("button", { name: pagesAuthVerifyEmailMessages.invalid.send }))
    await waitFor(() => {
      expect(sendVerificationEmail).toHaveBeenCalledExactlyOnceWith(
        { callbackURL: ROUTES.AUTH.CALLBACK, email: "person@example.com" },
        expect.anything(),
      )
    })
  })
})

describe("verification page guidance", () => {
  const verifyEmailText = createTranslator({ locale: "en-US", messages: pagesAuthVerifyEmailMessages })
  const linkFacts = { address: (chunks: string) => chunks, email: "person@example.com", hours: EMAIL_LINK_LIFETIME_HOURS }

  it.each([
    { message: verifyEmailText.markup("pending.description", linkFacts), search: "?email=person%40example.com" },
    { message: verifyEmailText.markup("pending.unverified", linkFacts), search: "?email=person%40example.com&unverified=true" },
    {
      message: verifyEmailText.markup("invalid.description", linkFacts),
      search: "?email=person%40example.com&error=INVALID_TOKEN&unverified=true",
    },
    { message: verifyEmailText("pending.askEmail", { hours: EMAIL_LINK_LIFETIME_HOURS }), search: "?unverified=yes" },
  ])("tells a visitor arriving with $search what to do next", async ({ message, search }) => {
    await renderAuth(`${ROUTES.AUTH.VERIFY_EMAIL}${search}`)

    await expect(screen.findByText((_, element) => element?.textContent === message, { selector: "p" })).resolves.toBeVisible()
  })
})
