import { renderToString } from "react-dom/server"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRouteWithContext, createRoute, createRouter } from "@tanstack/react-router"
import { act, render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AriaProvider } from "~/src/providers/aria-provider"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { getTestMessages, getTestNamespace } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { messagesQueryOptions } from "~/src/integrations/use-intl/i18n.messages"

import { ACCOUNT_MUTATION_KEYS } from "~/src/modules/account/account.constants"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import type { signOutUserMutation } from "~/src/modules/account/use-cases/sign-out-user"
import { getNewsletterSubscriptionQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscription"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"
import { type getCurrentSession, getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import type { confirmAccountDeletionMutation } from "~/src/modules/user/use-cases/confirm-account-deletion"
import { USER_MUTATION_KEYS } from "~/src/modules/user/user.constants"

import { Route as AppRoute } from "~/src/routes/app"
import { Route as OverviewRoute } from "~/src/routes/app.index"
import { Route as SettingsRoute } from "~/src/routes/app.settings"
import { Route as DeleteAccountRoute } from "~/src/routes/app.settings_.delete-account"

import { SETTINGS_TAB } from "~/src/data/auth"

import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"

import { ACCOUNT_DELETION_NOTICES } from "~/src/presentation/components/custom/settings/account-deletion-consequences"

import authLayoutMessages from "~/messages/en-US/auth.layout.json"
import authSecurityMessages from "~/messages/en-US/auth.security.json"
import authSessionMessages from "~/messages/en-US/auth.session.json"
import keyboardShortcutsMessages from "~/messages/en-US/components.custom.keyboard-shortcuts.json"
import newsletterCardMessages from "~/messages/en-US/components.custom.newsletter-card.json"
import preferencesCardMessages from "~/messages/en-US/components.custom.preferences-card.json"
import settingsMessages from "~/messages/en-US/components.custom.settings.json"
import navigationAuthMessages from "~/messages/en-US/navigation.auth.json"
import navigationContentMessages from "~/messages/en-US/navigation.content.json"
import navigationCoursesMessages from "~/messages/en-US/navigation.courses.json"
import pagesAppDeleteAccountMessages from "~/messages/en-US/pages.app.delete-account.json"
import pagesAppMessages from "~/messages/en-US/pages.app.json"
import pagesAppSettingsMessages from "~/messages/en-US/pages.app.settings.json"
import pagesAppSidebarMessages from "~/messages/en-US/pages.app.sidebar.json"
import timezonesMessages from "~/messages/en-US/timezones.json"
import plAuthSessionMessages from "~/messages/pl-PL/auth.session.json"
import plErrorMessages from "~/messages/pl-PL/errors.json"
import { APP_NAME, CONTACT_EMAIL } from "~/src/presentation/branding"
import type { RouterContext } from "~/src/router"
import { ROUTES } from "~/src/routes"

type SignOutResult = Awaited<ReturnType<NonNullable<typeof signOutUserMutation.mutationFn>>>

const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())
const summaryRequest = vi.hoisted(() => vi.fn<() => Promise<{ readonly orders: number }>>())
const SUMMARY_QUERY_KEY = vi.hoisted(() => ["summary"] as const)
const LICENSE_KEY = vi.hoisted(() => "SAASYLAND-TEST")
const SUMMARY_SECTION = vi.hoisted(() => "Account summary")
const COURSES_BADGE = vi.hoisted(() => "3/24")
const LICENSE_SECTION = vi.hoisted(() => "Licence summary")
const QUICK_START_SECTION = vi.hoisted(() => "Quick start")
const SUPPORT_SECTION = vi.hoisted(() => "Support")
const COURSES_SECTION = vi.hoisted(() => "Continue learning")
const ORDERS_SECTION = vi.hoisted(() => "Recent orders")
const loadSectionMock = vi.hoisted(() => vi.fn<() => void>())
const confirmDeletionMock = vi.hoisted(() => vi.fn<NonNullable<typeof confirmAccountDeletionMutation.mutationFn>>())
const signOutMock = vi.hoisted(() => vi.fn<NonNullable<typeof signOutUserMutation.mutationFn>>())
const SIGN_OUT_SUCCESS = { redirect: undefined, success: true, url: undefined } satisfies SignOutResult
const SUMMARY = { orders: 2 }
const noticeText = (key: string): string => `Sample ${key} deletion notice`
const { account, navigation } = pagesAppSidebarMessages

vi.mock(import("~/src/modules/session/use-cases/get-current-session"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getCurrentSessionQuery: { ...actual.getCurrentSessionQuery, queryFn: sessionRequest } }
})
vi.mock(import("~/src/presentation/components/custom/courses/course-progress-badge"), () => ({
  CourseProgressBadge: () => <span>{COURSES_BADGE}</span>,
}))
vi.mock(import("~/src/presentation/components/custom/app/license/license-overview"), () => ({
  LicenseOverview: () => <section aria-label={SUMMARY_SECTION} />,
}))
vi.mock(import("~/src/modules/license/use-cases/load-license-summary"), () => ({
  loadLicenseSummary: async ({ queryClient }) => {
    await queryClient.query({ queryFn: summaryRequest, queryKey: SUMMARY_QUERY_KEY, staleTime: "static" })
  },
}))
vi.mock(import("~/src/modules/license/use-cases/get-current-license-key"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    currentLicenseKeyQuery: { ...actual.currentLicenseKeyQuery, queryFn: () => Promise.resolve({ isPending: false, key: LICENSE_KEY }) },
  }
})
vi.mock(import("~/src/presentation/components/custom/app/overview/license-summary"), () => ({
  LicenseSummary: () => <section aria-label={LICENSE_SECTION} />,
}))
vi.mock(import("~/src/presentation/components/custom/app/overview/quick-start"), () => ({
  QuickStart: () => <section aria-label={QUICK_START_SECTION} />,
}))
vi.mock(import("~/src/presentation/components/custom/app/overview/support-perks"), () => ({
  SupportPerks: () => <section aria-label={SUPPORT_SECTION} />,
}))
vi.mock(import("~/src/presentation/components/custom/courses/continue-learning"), () => ({
  ContinueLearning: () => <section aria-label={COURSES_SECTION} />,
}))
vi.mock(import("~/src/modules/course/course.continue-learning"), () => ({ loadContinueLearning: loadSectionMock }))
vi.mock(import("~/src/presentation/components/custom/billing/recent-orders"), () => ({
  RecentOrders: () => <section aria-label={ORDERS_SECTION} />,
}))
vi.mock(import("~/src/modules/order/order.recent"), () => ({ loadRecentOrders: loadSectionMock }))
vi.mock(import("~/src/modules/user/use-cases/confirm-account-deletion"), () => ({
  confirmAccountDeletionMutation: { mutationFn: confirmDeletionMock, mutationKey: USER_MUTATION_KEYS.CONFIRM_ACCOUNT_DELETION },
}))
vi.mock(import("~/src/modules/account/use-cases/sign-out-user"), () => ({
  signOutUserMutation: { mutationFn: signOutMock, mutationKey: ACCOUNT_MUTATION_KEYS.SIGN_OUT },
}))

interface AppOptions {
  readonly locale?: SupportedLocale
  readonly path: string
}

const createApp = ({ locale = "en-US", path }: AppOptions) => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: Infinity } } })
  const root = createRootRouteWithContext<RouterContext>()({
    component: () => (
      <AriaProvider>
        <Outlet />
      </AriaProvider>
    ),
  })
  Object.assign(AppRoute.options, { getParentRoute: () => root, id: "/app", path: "/app" })
  Object.assign(OverviewRoute.options, { getParentRoute: () => AppRoute, id: "/", path: "/" })
  Object.assign(SettingsRoute.options, { getParentRoute: () => AppRoute, id: "/settings", path: "/settings" })
  Object.assign(DeleteAccountRoute.options, {
    getParentRoute: () => AppRoute,
    id: "/settings_/delete-account",
    path: "/settings/delete-account",
  })
  const nested = createRoute({ component: () => <p>Session details</p>, getParentRoute: () => AppRoute, path: "/settings/details" })
  const signIn = createRoute({ component: () => <h1>Sign in required</h1>, getParentRoute: () => root, path: ROUTES.AUTH.SIGN_IN })
  const home = createRoute({ component: () => <h1>Home page</h1>, getParentRoute: () => root, path: ROUTES.HOME })
  const router = createRouter({
    context: { queryClient },
    defaultPendingMinMs: 0,
    history: createMemoryHistory({ initialEntries: [path] }),
    routeTree: root.addChildren([
      home,
      signIn,
      createRoute({ component: () => <h1>Documentation</h1>, getParentRoute: () => root, path: ROUTES.DOCS.INDEX }),
      AppRoute.addChildren([OverviewRoute, SettingsRoute, DeleteAccountRoute, nested]),
    ]),
  })
  const ui = (
    <QueryClientProvider client={queryClient}>
      <IntlProvider formats={I18N.FORMATS} locale={locale} messages={getTestMessages(locale)} timeZone="UTC">
        <RouterProvider router={router} />
      </IntlProvider>
    </QueryClientProvider>
  )

  return { queryClient, router, ui }
}

const renderApp = async (options: AppOptions) => {
  const { queryClient, router, ui } = createApp(options)
  render(ui)
  await act(() => router.load())

  return { queryClient, router, user: userEvent.setup({ delay: null }) }
}

beforeEach(() => {
  sessionRequest.mockReset().mockResolvedValue(createAuthSessionFixture())
  summaryRequest.mockReset().mockResolvedValue(SUMMARY)
  loadSectionMock.mockReset()
  vi.spyOn(getActiveSessionsQuery, "queryFn").mockResolvedValue([])
  vi.spyOn(listAccountsQuery, "queryFn").mockResolvedValue([])
  vi.spyOn(getNewsletterSubscriptionQuery, "queryFn").mockResolvedValue({ isSubscribed: false })
  signOutMock.mockReset().mockResolvedValue(SIGN_OUT_SUCCESS)
  for (const notice of ACCOUNT_DELETION_NOTICES) {
    vi.spyOn(notice, "load").mockResolvedValue(undefined)
    vi.spyOn(notice, "Notice").mockImplementation(() => <li>{noticeText(notice.key)}</li>)
  }

  confirmDeletionMock.mockReset().mockResolvedValue({ message: "User deleted", success: true })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(globalThis, "scrollTo").mockReturnValue()
  stubMatchMedia(() => false)
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe("customer workspace on the server", () => {
  it.each([
    { links: 1, role: ROLE_CODES.ADMIN },
    { links: 1, role: ROLE_CODES.EDITOR },
    { links: 0, role: ROLE_CODES.CUSTOMER },
  ])("puts $links links to the admin console into the server's HTML for a $role", async ({ links, role }) => {
    sessionRequest.mockResolvedValue(createAuthSessionFixture({ role }))
    const { router, ui } = createApp({ path: ROUTES.APP.INDEX })
    await router.load()
    const page = document.createElement("div")
    page.innerHTML = renderToString(ui)

    const nav = within(page).getByRole("navigation", { name: navigation.label })

    expect(within(nav).queryAllByRole("link", { name: pagesAppSidebarMessages.navigation.adminConsole })).toHaveLength(links)
  })
})

describe("customer workspace routes", () => {
  it("redirects guests before loading account or overview data", async () => {
    sessionRequest.mockResolvedValue(null)
    const { router } = await renderApp({ path: ROUTES.APP.INDEX })

    await expect(screen.findByRole("heading", { name: "Sign in required" })).resolves.toBeVisible()
    expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_IN)
    expect(summaryRequest).not.toHaveBeenCalled()
  })

  it("loads the overview with active navigation, metadata, and each overview section loaded once", async () => {
    const { queryClient, router } = await renderApp({ path: ROUTES.APP.INDEX })

    await expect(screen.findByRole("heading", { level: 1, name: pagesAppMessages.metadata.title })).resolves.toBeVisible()

    const nav = screen.getByRole("navigation", { name: navigation.label })

    expect(within(nav).getByRole("link", { name: navigationAuthMessages.app.overview })).toHaveAttribute("aria-current", "page")
    expect(within(nav).getByText(COURSES_BADGE).closest("[data-sidebar=menu-item]")).toContainElement(
      within(nav).getByRole("link", { name: navigationCoursesMessages.app.courses }),
    )
    expect(within(nav).getByText(COURSES_BADGE).closest("[data-sidebar=menu-badge]")).not.toBeNull()
    expect(within(nav).getAllByText(COURSES_BADGE)).toHaveLength(1)
    expect(
      within(screen.getByRole("navigation", { name: navigation.resources })).getByRole("link", { name: navigation.support }),
    ).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
    expect(screen.getByRole("link", { name: authLayoutMessages.website })).toHaveAttribute("href", ROUTES.HOME)
    expect(screen.getByRole("region", { name: SUMMARY_SECTION })).toBeVisible()

    for (const section of [LICENSE_SECTION, COURSES_SECTION, QUICK_START_SECTION, ORDERS_SECTION, SUPPORT_SECTION]) {
      expect(screen.getByRole("region", { name: section })).toBeInTheDocument()
    }

    expect(loadSectionMock).toHaveBeenCalledTimes(2)
    expect(queryClient.getQueryData(messagesQueryOptions({ locale: "en-US", namespace: "pages.app.sidebar" }).queryKey)).toStrictEqual(
      getTestNamespace({ locale: "en-US", namespace: "pages.app.sidebar" }),
    )
    expect(summaryRequest).toHaveBeenCalledOnce()
    expect(router.state.matches.at(-1)?.meta).toStrictEqual(expect.arrayContaining([expect.objectContaining({ name: "description" })]))
  })

  it("lists the keyboard shortcuts from the sidebar and keeps the phone navigation beside the page", async () => {
    await renderApp({ path: ROUTES.APP.INDEX })

    await userEvent.click(
      within(await screen.findByRole("navigation", { name: navigation.resources })).getByRole("button", {
        name: keyboardShortcutsMessages.title,
      }),
    )

    await expect(screen.findByRole("dialog", { name: keyboardShortcutsMessages.title })).resolves.toBeVisible()
    expect(screen.getByRole("navigation", { hidden: true, name: navigation.sections })).toHaveClass("md:hidden")
  })

  it("loads the settings page with its navigation, metadata and the saved time zone, without the overview's data", async () => {
    const { queryClient, router } = await renderApp({ path: `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS_TAB.PREFERENCES}` })

    await expect(screen.findByRole("heading", { level: 1, name: pagesAppSettingsMessages.metadata.title })).resolves.toBeVisible()

    const nav = screen.getByRole("navigation", { name: navigation.label })

    expect(within(nav).getByRole("link", { name: navigationAuthMessages.app.settings })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("heading", { level: 2, name: settingsMessages.sections.preferences.title })).toBeVisible()
    expect(screen.getByRole("combobox", { name: preferencesCardMessages.timezone.label })).toHaveValue(timezonesMessages["Europe/Warsaw"])
    expect(screen.getByRole("switch", { name: newsletterCardMessages.label })).toBeInTheDocument()
    expect(queryClient.getQueryData(messagesQueryOptions({ locale: "en-US", namespace: "timezones" }).queryKey)).toStrictEqual(
      getTestNamespace({ locale: "en-US", namespace: "timezones" }),
    )

    for (const { load } of ACCOUNT_DELETION_NOTICES) {
      expect(load).toHaveBeenCalledOnce()
    }

    expect(summaryRequest).not.toHaveBeenCalled()
    expect(router.state.matches.at(-1)?.meta).toStrictEqual(
      expect.arrayContaining([expect.objectContaining({ content: pagesAppSettingsMessages.metadata.description, name: "description" })]),
    )
  })

  it("opens Profile at /app/settings, lists no Business section, and ends the Account section with the account's deletion", async () => {
    const { router, user } = await renderApp({ path: ROUTES.APP.SETTINGS.INDEX })

    await expect(screen.findByRole("heading", { level: 2, name: settingsMessages.sections.profile.title })).resolves.toBeVisible()
    expect(screen.queryByRole("tab", { name: settingsMessages.sections.business.title })).toBeNull()

    await user.click(screen.getByRole("tab", { name: settingsMessages.sections.account.title }))

    await expect(screen.findByRole("heading", { level: 2, name: settingsMessages.sections.account.title })).resolves.toBeVisible()
    expect(router.state.location.href).toBe(`${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS_TAB.ACCOUNT}`)
    expect(screen.getByRole("heading", { level: 3, name: settingsMessages.account.permissions.title })).toBeVisible()
    expect(screen.getByRole("button", { name: authSecurityMessages.delete.start })).toBeVisible()
  })

  it("keeps the settings navigation active for nested pages and falls back to the overview header", async () => {
    await renderApp({ path: `${ROUTES.APP.SETTINGS.INDEX}/details` })

    await expect(screen.findByText("Session details")).resolves.toBeVisible()

    const nav = screen.getByRole("navigation", { name: navigation.label })

    expect(within(nav).getByRole("link", { name: navigationAuthMessages.app.settings })).toHaveAttribute("aria-current", "page")
    expect(within(nav).getByRole("link", { name: navigationAuthMessages.app.overview })).not.toHaveAttribute("aria-current")
    expect(within(screen.getByRole("banner")).getByText(navigationAuthMessages.app.overview)).toBeVisible()
  })
})

describe("customer workspace navigation", () => {
  it.each([ROLE_CODES.ADMIN, ROLE_CODES.EDITOR])("shows a %s the admin console in the sidebar", async (role) => {
    sessionRequest.mockResolvedValue(createAuthSessionFixture({ role }))
    await renderApp({ path: ROUTES.APP.INDEX })

    const nav = await screen.findByRole("navigation", { name: navigation.label })

    expect(within(nav).getByRole("link", { name: pagesAppSidebarMessages.navigation.adminConsole })).toHaveAttribute(
      "href",
      ROUTES.ADMIN.INDEX,
    )
  })

  it("leaves the admin console out of a customer's sidebar", async () => {
    await renderApp({ path: ROUTES.APP.INDEX })

    const nav = await screen.findByRole("navigation", { name: navigation.label })

    expect(within(nav).queryByRole("link", { name: pagesAppSidebarMessages.navigation.adminConsole })).not.toBeInTheDocument()
  })

  it("uses the email as the account name when the profile has no name", async () => {
    const session = createAuthSessionFixture()
    sessionRequest.mockResolvedValue({ ...session, user: { ...session.user, name: "" } })
    await renderApp({ path: ROUTES.APP.INDEX })
    const region = await screen.findByRole("region", { name: account.label })

    expect(within(region).getAllByText(session.user.email)).toHaveLength(2)
  })

  it("allows sidebar navigation and documentation links", async () => {
    const { router, user } = await renderApp({ path: ROUTES.APP.INDEX })
    await screen.findByRole("heading", { name: pagesAppMessages.metadata.title })
    const nav = screen.getByRole("navigation", { name: navigation.label })
    await user.click(within(nav).getByRole("link", { name: navigationAuthMessages.app.settings }))

    await expect(screen.findByRole("heading", { level: 1, name: pagesAppSettingsMessages.metadata.title })).resolves.toBeVisible()

    await user.click(screen.getByRole("link", { name: navigationContentMessages.appResources.docs }))

    await expect(screen.findByRole("heading", { name: "Documentation" })).resolves.toBeVisible()
    expect(router.state.location.pathname).toBe(ROUTES.DOCS.INDEX)
  })

  it("takes the wordmark to the home page", async () => {
    const { router, user } = await renderApp({ path: ROUTES.APP.SETTINGS.INDEX })
    await screen.findByRole("heading", { level: 1, name: pagesAppSettingsMessages.metadata.title })
    const brand = screen.getByRole("link", { name: APP_NAME })

    expect(brand).toHaveAttribute("href", ROUTES.HOME)

    await user.click(brand)

    await expect(screen.findByRole("heading", { name: "Home page" })).resolves.toBeVisible()
    expect(router.state.location.pathname).toBe(ROUTES.HOME)
  })
})

describe("account deletion page", () => {
  const { confirm, missing } = pagesAppDeleteAccountMessages

  it("repeats what deletion does and deletes the account only when the button is pressed", async () => {
    const { router, user } = await renderApp({ path: `${ROUTES.APP.SETTINGS.DELETE_ACCOUNT}?token=deletion-token` })

    await expect(screen.findByRole("heading", { level: 2, name: confirm.title })).resolves.toBeVisible()

    for (const { key, load } of ACCOUNT_DELETION_NOTICES) {
      expect(screen.getByText(noticeText(key))).toBeVisible()
      expect(load).toHaveBeenCalledOnce()
    }

    expect(screen.getByRole("link", { name: confirm.keep })).toHaveAttribute("href", ROUTES.APP.SETTINGS.INDEX)
    expect(confirmDeletionMock).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: confirm.delete }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.HOME)
    })

    expect(confirmDeletionMock).toHaveBeenCalledWith({ token: "deletion-token" }, expect.anything())
    expect(toast.success).toHaveBeenCalledWith(pagesAppDeleteAccountMessages.deleted)
  })

  it("keeps the account and says why when the deletion fails", async () => {
    confirmDeletionMock.mockRejectedValue(new Error("Connection failed"))
    const { router, user } = await renderApp({ path: `${ROUTES.APP.SETTINGS.DELETE_ACCOUNT}?token=deletion-token` })

    await user.click(await screen.findByRole("button", { name: confirm.delete }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledOnce()
    })

    expect(router.state.location.pathname).toBe(ROUTES.APP.SETTINGS.DELETE_ACCOUNT)
  })

  it("leads back to Settings from a link without its token", async () => {
    await renderApp({ path: ROUTES.APP.SETTINGS.DELETE_ACCOUNT })

    await expect(screen.findByRole("heading", { level: 2, name: missing.title })).resolves.toBeVisible()
    expect(screen.getByRole("link", { name: missing.back })).toHaveAttribute("href", ROUTES.APP.SETTINGS.INDEX)
    expect(screen.queryByRole("button", { name: confirm.delete })).not.toBeInTheDocument()
  })
})

describe("customer workspace account", () => {
  it("shows the signed-in customer's name and email in the account region", async () => {
    const session = createAuthSessionFixture()
    await renderApp({ path: ROUTES.APP.INDEX })
    const region = await screen.findByRole("region", { name: account.label })

    expect(within(region).getByText(session.user.name)).toBeVisible()
    expect(within(region).getByText(session.user.email)).toBeVisible()
    expect(within(region).getByRole("button", { name: authSessionMessages.signOut })).toBeEnabled()
    expect(signOutMock).not.toHaveBeenCalled()
  })

  it("removes the cached session and account data, keeps the translations, and opens sign in after successful sign-out", async () => {
    const { queryClient, router, user } = await renderApp({ path: ROUTES.APP.INDEX })
    await user.click(await screen.findByRole("button", { name: authSessionMessages.signOut }))

    await expect(screen.findByRole("heading", { name: "Sign in required" })).resolves.toBeVisible()
    expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_IN)
    expect(signOutMock).toHaveBeenCalledOnce()
    expect(queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toBeUndefined()
    expect(queryClient.getQueryData(SUMMARY_QUERY_KEY)).toBeUndefined()
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
    expect(queryClient.getQueryData(messagesQueryOptions({ locale: "en-US", namespace: "pages.app.sidebar" }).queryKey)).toStrictEqual(
      getTestNamespace({ locale: "en-US", namespace: "pages.app.sidebar" }),
    )
    expect(toast.success).toHaveBeenCalledWith(authSessionMessages.signedOut)
    expect(toast.error).not.toHaveBeenCalled()
  })

  it("keeps the cached session and account data when sign-out fails and shows the localized error", async () => {
    signOutMock.mockRejectedValue(new Error("Connection failed"))
    const session = createAuthSessionFixture()
    const { queryClient, router, user } = await renderApp({ locale: "pl-PL", path: ROUTES.APP.INDEX })
    await user.click(await screen.findByRole("button", { name: plAuthSessionMessages.signOut }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(plErrorMessages.codes.INTERNAL_ERROR)
    })

    expect(queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toStrictEqual(session)
    expect(queryClient.getQueryData(SUMMARY_QUERY_KEY)).toStrictEqual(SUMMARY)
    expect(screen.getByRole("button", { name: plAuthSessionMessages.signOut })).toBeEnabled()
    expect(router.state.location.pathname).toBe(ROUTES.APP.INDEX)
    expect(toast.success).not.toHaveBeenCalled()
  })

  it("disables sign-out while pending and preserves the cache until the server confirms", async () => {
    const pending = Promise.withResolvers<SignOutResult>()
    signOutMock.mockReturnValue(pending.promise)
    const session = createAuthSessionFixture()
    const { queryClient, router, user } = await renderApp({ path: ROUTES.APP.INDEX })

    await user.click(await screen.findByRole("button", { name: authSessionMessages.signOut }))
    const pendingButton = await screen.findByRole("button", { name: authSessionMessages.signingOut })

    expect(pendingButton).toBeDisabled()

    await user.click(pendingButton)

    expect(signOutMock).toHaveBeenCalledOnce()
    expect(queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toStrictEqual(session)
    expect(router.state.location.pathname).toBe(ROUTES.APP.INDEX)

    await act(async () => {
      pending.resolve(SIGN_OUT_SUCCESS)
      await pending.promise
    })

    await expect(screen.findByRole("heading", { name: "Sign in required" })).resolves.toBeVisible()
    expect(queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toBeUndefined()
    expect(queryClient.getQueryData(SUMMARY_QUERY_KEY)).toBeUndefined()
  })
})
