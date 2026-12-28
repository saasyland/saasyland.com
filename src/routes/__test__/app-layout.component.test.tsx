import { act, screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { messagesQuery } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { signOutUserMutation } from "~/src/modules/account/use-cases/sign-out-user"
import { completedLessonsQuery } from "~/src/modules/lesson-progress/use-cases/get-completed-lessons"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { confirmAccountDeletionMutation } from "~/src/modules/user/use-cases/confirm-account-deletion"

import { seedApp } from "~/src/routes/__test__/data/app-pages"

import { renderPage } from "~/src/lib/testing/render/page"

import authLayoutMessages from "~/messages/en-US/auth.layout.json"
import authSecurityMessages from "~/messages/en-US/auth.security.json"
import authSessionMessages from "~/messages/en-US/auth.session.json"
import shortcutsMessages from "~/messages/en-US/components.custom.keyboard-shortcuts.json"
import newsletterCardMessages from "~/messages/en-US/components.custom.newsletter-card.json"
import settingsCardMessages from "~/messages/en-US/components.custom.settings.json"
import navigationAuthMessages from "~/messages/en-US/navigation.auth.json"
import navigationCoursesMessages from "~/messages/en-US/navigation.courses.json"
import navigationWorkspaceMessages from "~/messages/en-US/navigation.workspace.json"
import deleteAccountMessages from "~/messages/en-US/pages.app.delete-account.json"
import overviewMessages from "~/messages/en-US/pages.app.json"
import settingsMessages from "~/messages/en-US/pages.app.settings.json"
import sidebarMessages from "~/messages/en-US/pages.app.sidebar.json"
import plAuthSessionMessages from "~/messages/pl-PL/auth.session.json"
import plErrorsMessages from "~/messages/pl-PL/errors.json"
import { APP_NAME, CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: () => Promise.resolve([]) }))

const SIGNED_OUT = { redirect: undefined, success: true, url: undefined }
const { account, navigation } = sidebarMessages

const renderApp = ({
  locale = I18N.SUPPORTED_LOCALE.EN_US,
  path = ROUTES.APP.INDEX,
}: { readonly locale?: I18n["locale"]; readonly path?: string } = {}) => renderPage({ account: {}, locale, path, seed: seedApp })

const workspace = () => within(screen.getByRole("navigation", { name: navigation.label }))

beforeEach(() => {
  vi.spyOn(toast, "error").mockReturnValue(0)
  vi.spyOn(toast, "success").mockReturnValue(0)
})

describe("customer workspace pages", () => {
  it("opens the overview with its navigation, the progress in the courses and the way to the support", async () => {
    await renderPage({
      account: {},
      path: ROUTES.APP.INDEX,

      seed: (queryClient) => {
        seedApp(queryClient)
        queryClient.setQueryData(completedLessonsQuery.queryKey, { completed: 3, total: 24 })
      },
    })

    const progress = workspace().getByText("3/24")

    expect(screen.getByRole("heading", { level: 1, name: overviewMessages.metadata.title })).toBeVisible()
    expect(workspace().getByRole("link", { name: navigationAuthMessages.app.overview })).toHaveAttribute("aria-current", "page")
    expect(progress.closest("[data-sidebar=menu-badge]")).toBeInTheDocument()
    expect(progress.closest("[data-sidebar=menu-item]")).toContainElement(
      workspace().getByRole("link", { name: navigationCoursesMessages.app.courses }),
    )
    expect(
      within(screen.getByRole("navigation", { name: navigation.resources })).getByRole("link", { name: navigation.support }),
    ).toHaveAttribute("href", `mailto:${CONTACT_EMAIL}`)
    expect(screen.getByRole("link", { name: authLayoutMessages.website })).toHaveAttribute("href", ROUTES.HOME)
  })

  it("lists the keyboard shortcuts from the sidebar and keeps the phone navigation beside the page", async () => {
    const { user } = await renderApp()

    await user.click(
      within(screen.getByRole("navigation", { name: navigation.resources })).getByRole("button", { name: shortcutsMessages.title }),
    )

    expect(screen.getByRole("dialog", { name: shortcutsMessages.title })).toBeVisible()
    expect(screen.getByRole("navigation", { hidden: true, name: navigation.sections })).toHaveClass("md:hidden")
  })

  it("opens the settings at the tab of the address", async () => {
    await renderApp({ path: `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.PREFERENCES}` })

    expect(screen.getByRole("heading", { level: 1, name: settingsMessages.metadata.title })).toBeVisible()
    expect(workspace().getByRole("link", { name: navigationAuthMessages.app.settings })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("heading", { level: 2, name: settingsCardMessages.sections.preferences.title })).toBeVisible()
    expect(screen.getByRole("switch", { name: newsletterCardMessages.label })).toBeInTheDocument()
  })

  it("opens the settings at Profile, lists no Business section, and ends the Account section with the account's deletion", async () => {
    const { router, user } = await renderApp({ path: ROUTES.APP.SETTINGS.INDEX })

    expect(screen.getByRole("heading", { level: 2, name: settingsCardMessages.sections.profile.title })).toBeVisible()
    expect(screen.queryByRole("tab", { name: settingsCardMessages.sections.business.title })).toBeNull()

    await user.click(screen.getByRole("tab", { name: settingsCardMessages.sections.account.title }))

    await expect(screen.findByRole("heading", { level: 2, name: settingsCardMessages.sections.account.title })).resolves.toBeVisible()
    expect(router.state.location.href).toBe(`${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.ACCOUNT}`)
    expect(screen.getByRole("heading", { level: 3, name: settingsCardMessages.account.permissions.title })).toBeVisible()
    expect(screen.getByRole("button", { name: authSecurityMessages.delete.start })).toBeVisible()
  })
})

describe("customer workspace navigation", () => {
  it("shows an administrator the admin console in the sidebar", async () => {
    await renderPage({ account: { role: AUTH.ROLE.ADMIN }, path: ROUTES.APP.INDEX, seed: seedApp })

    expect(workspace().getByRole("link", { name: navigation.adminConsole })).toHaveAttribute("href", ROUTES.ADMIN.INDEX)
  })

  it("opens the settings from the sidebar and leads to the documentation", async () => {
    const { user } = await renderApp()

    expect(screen.getByRole("link", { name: navigationWorkspaceMessages.resources.docs })).toHaveAttribute("href", ROUTES.DOCS.INDEX)

    await user.click(workspace().getByRole("link", { name: navigationAuthMessages.app.settings }))

    await expect(screen.findByRole("heading", { level: 1, name: settingsMessages.metadata.title })).resolves.toBeVisible()
  })

  it("leads from the wordmark to the home page", async () => {
    const { router, user } = await renderApp({ path: ROUTES.APP.SETTINGS.INDEX })
    const wordmark = screen.getByRole("link", { name: APP_NAME })

    expect(wordmark).toHaveAttribute("href", ROUTES.HOME)

    await user.click(wordmark)
    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.HOME)
    })
  })
})

describe("account deletion page", () => {
  const { confirm, missing } = deleteAccountMessages
  const LINK = `${ROUTES.APP.SETTINGS.DELETE_ACCOUNT}?token=deletion-token`

  it("repeats what deletion does and deletes the account only when the button is pressed", async () => {
    vi.spyOn(confirmAccountDeletionMutation, "mutationFn").mockResolvedValue({ message: "User deleted", success: true })
    const { router, user } = await renderApp({ path: LINK })

    expect(screen.getByRole("heading", { level: 2, name: confirm.title })).toBeVisible()
    expect(screen.getByText(authSecurityMessages.delete.consequences)).toBeVisible()
    expect(workspace().getByRole("link", { name: navigationAuthMessages.app.settings })).toHaveAttribute("aria-current", "page")
    expect(screen.getByRole("link", { name: confirm.keep })).toHaveAttribute("href", ROUTES.APP.SETTINGS.INDEX)
    expect(confirmAccountDeletionMutation.mutationFn).not.toHaveBeenCalled()

    await user.click(screen.getByRole("button", { name: confirm.delete }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(deleteAccountMessages.deleted)
    })

    expect(router.state.location.pathname).toBe(ROUTES.HOME)
    expect(confirmAccountDeletionMutation.mutationFn).toHaveBeenCalledWith({ token: "deletion-token" }, expect.anything())
  })

  it("keeps the account and says why when the deletion fails", async () => {
    vi.spyOn(confirmAccountDeletionMutation, "mutationFn").mockRejectedValue(new Error("Connection failed"))
    const { router, user } = await renderApp({ path: LINK })

    await user.click(screen.getByRole("button", { name: confirm.delete }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledOnce()
    })

    expect(router.state.location.pathname).toBe(ROUTES.APP.SETTINGS.DELETE_ACCOUNT)
  })

  it("leads back to Settings from a link without its token", async () => {
    await renderApp({ path: ROUTES.APP.SETTINGS.DELETE_ACCOUNT })

    expect(screen.getByRole("heading", { level: 2, name: missing.title })).toBeVisible()
    expect(screen.getByRole("link", { name: missing.back })).toHaveAttribute("href", ROUTES.APP.SETTINGS.INDEX)
    expect(screen.queryByRole("button", { name: confirm.delete })).not.toBeInTheDocument()
  })
})

describe("customer workspace account", () => {
  it("shows the signed-in customer's name and email in the account region", async () => {
    await renderPage({ account: { email: "ada@example.test", name: "Ada Lovelace" }, path: ROUTES.APP.INDEX, seed: seedApp })
    const region = within(screen.getByRole("region", { name: account.label }))

    expect(region.getByText("Ada Lovelace")).toBeVisible()
    expect(region.getByText("ada@example.test")).toBeVisible()
    expect(region.getByRole("button", { name: authSessionMessages.signOut })).toBeEnabled()
  })

  it("uses the email as the account name when the profile has no name", async () => {
    await renderPage({ account: { email: "ada@example.test", name: "" }, path: ROUTES.APP.INDEX, seed: seedApp })

    expect(within(screen.getByRole("region", { name: account.label })).getAllByText("ada@example.test")).toHaveLength(2)
  })

  it("keeps the button off until the server has signed out, then removes the account's data, keeps the texts and opens sign in", async () => {
    const answer = Promise.withResolvers<typeof SIGNED_OUT>()
    vi.spyOn(signOutUserMutation, "mutationFn").mockReturnValue(answer.promise)
    const { queryClient, router, user } = await renderApp()

    await user.click(screen.getByRole("button", { name: authSessionMessages.signOut }))

    expect(screen.getByRole("button", { name: authSessionMessages.signingOut })).toBeDisabled()
    expect(queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toMatchObject({ user: { name: "Test User" } })
    expect(router.state.location.pathname).toBe(ROUTES.APP.INDEX)

    await act(async () => {
      answer.resolve(SIGNED_OUT)
      await answer.promise
    })
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(authSessionMessages.signedOut)
    })

    expect(router.state.location.pathname).toBe(ROUTES.AUTH.SIGN_IN)
    expect(signOutUserMutation.mutationFn).toHaveBeenCalledOnce()
    expect(queryClient.getQueryData(getCurrentSessionQuery.queryKey)?.user).toBeUndefined()
    expect(queryClient.getQueryData(currentLicenseQuery.queryKey)).toBeUndefined()
    expect(queryClient.getMutationCache().getAll()).toHaveLength(0)
    expect(
      queryClient.getQueryData(messagesQuery({ locale: I18N.SUPPORTED_LOCALE.EN_US, namespace: NAMESPACES.PAGES.APP.SIDEBAR }).queryKey),
    ).toBeDefined()
    expect(toast.error).not.toHaveBeenCalled()
  })

  it("keeps the session and the account's data when the sign-out fails, and says so in the reader's language", async () => {
    vi.spyOn(signOutUserMutation, "mutationFn").mockRejectedValue(new Error("Connection failed"))
    const { queryClient, router, user } = await renderApp({ locale: I18N.SUPPORTED_LOCALE.PL_PL })

    await user.click(screen.getByRole("button", { name: plAuthSessionMessages.signOut }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(plErrorsMessages.codes.INTERNAL_ERROR)
    })

    expect(queryClient.getQueryData(getCurrentSessionQuery.queryKey)).toMatchObject({ user: { name: "Test User" } })
    expect(queryClient.getQueryData(currentLicenseQuery.queryKey)).toStrictEqual({ license: undefined })
    expect(screen.getByRole("button", { name: plAuthSessionMessages.signOut })).toBeEnabled()
    expect(router.state.location.pathname).toBe(ROUTES.APP.INDEX)
    expect(toast.success).not.toHaveBeenCalled()
  })
})
