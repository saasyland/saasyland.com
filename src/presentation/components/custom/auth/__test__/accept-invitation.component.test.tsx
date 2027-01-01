import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { RouterProvider, createMemoryHistory, createRootRouteWithContext, createRouter } from "@tanstack/react-router"
import { getRequest } from "@tanstack/react-start/server"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { createTranslator } from "use-intl"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AriaProvider } from "~/src/providers/aria-provider"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import type { authClient } from "~/src/integrations/better-auth/auth.browser"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Router } from "~/src/integrations/tanstack-router/router.types"
import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localeRewrite } from "~/src/integrations/use-intl/i18n.locale"
import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { signOutUserMutation } from "~/src/modules/account/use-cases/sign-out-user"
import { INVITATION } from "~/src/modules/invitation/invitation.constants"
import type { Invitation } from "~/src/modules/invitation/invitation.types"
import type { acceptInvitationMutation } from "~/src/modules/invitation/use-cases/accept-invitation"
import type { claimInvitationMutation } from "~/src/modules/invitation/use-cases/claim-invitation"
import { invitationQuery } from "~/src/modules/invitation/use-cases/get-invitation"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import type { User } from "~/src/modules/user/user.types"

import { Route as InviteRoute } from "~/src/routes/auth.invite"

import { present } from "~/src/lib/testing/lib/present"
import { sessionRequest } from "~/src/lib/testing/lib/session-request"

import authOauthMessages from "~/messages/en-US/auth.oauth.json"
import authValidationMessages from "~/messages/en-US/auth.validations.json"
import errorsMessages from "~/messages/en-US/errors.json"
import pagesAuthInviteMessages from "~/messages/en-US/pages.auth.invite.json"
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const invitationRequest = vi.hoisted(() => vi.fn<() => Promise<Invitation["link"]>>())
const accept = vi.hoisted(() => vi.fn<NonNullable<typeof acceptInvitationMutation.mutationFn>>())
const claim = vi.hoisted(() => vi.fn<NonNullable<typeof claimInvitationMutation.mutationFn>>())
const signOut = vi.hoisted(() => vi.fn<NonNullable<typeof signOutUserMutation.mutationFn>>())
const signInSocial = vi.hoisted(() => vi.fn<typeof authClient.signIn.social>())

vi.mock(import("~/src/modules/invitation/use-cases/get-invitation"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    invitationQuery: (data: Invitation["tokenInput"]) => ({ ...actual.invitationQuery(data), queryFn: invitationRequest }),
  }
})
vi.mock(import("~/src/modules/session/use-cases/get-current-session"), { spy: true })
vi.mock(import("~/src/modules/invitation/use-cases/accept-invitation"), () => ({
  acceptInvitationMutation: { mutationFn: accept, mutationKey: INVITATION.MUTATION_KEYS.ACCEPT },
}))
vi.mock(import("~/src/modules/invitation/use-cases/claim-invitation"), () => ({
  claimInvitationMutation: { mutationFn: claim, mutationKey: INVITATION.MUTATION_KEYS.CLAIM },
}))
vi.mock(import("~/src/modules/account/use-cases/sign-out-user"), () => ({
  signOutUserMutation: { mutationFn: signOut, mutationKey: ACCOUNT.MUTATION_KEYS.SIGN_OUT },
}))
vi.mock(import("~/src/integrations/better-auth/auth.browser"), async (importOriginal) => {
  const actual = await importOriginal()

  return {
    ...actual,
    authClient: {
      ...actual.authClient,
      getLastUsedLoginMethod: actual.authClient.getLastUsedLoginMethod,
      signIn: { ...actual.authClient.signIn, social: signInSocial },
    },
  }
})

const labels = pagesAuthInviteMessages
const t = createTranslator({ locale: I18N.SUPPORTED_LOCALE.EN_US, messages: pagesAuthInviteMessages })
const messages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)
const TOKEN = "a".repeat(INVITATION.TOKEN_LENGTH)
const INVITE_PAGE = `${ROUTES.AUTH.INVITE}?${new URLSearchParams({ token: TOKEN }).toString()}`
const WITH_INVITE_PAGE = new URLSearchParams({ redirect: INVITE_PAGE }).toString()
const NAME = "Grace Hopper"
const PASSWORD = "correct horse battery"
const signedIn = createAuthSessionFixture()
const INVITED = signedIn.user.email
const WELCOME = t("welcome", { appName: APP_NAME })
const HAS_ACCOUNT = formattedText({ message: labels.form.hasAccount, values: { link: (chunks) => `<link>${chunks}</link>` } })
const SIGN_IN_LINK = present(/<link>(?<text>[^<]+)<\/link>/u.exec(HAS_ACCOUNT)?.groups?.["text"])

const linkTo = ({
  email = INVITED,
  role = AUTH.ROLE.CUSTOMER,
  status,
}: {
  readonly email?: User["select"]["email"]
  readonly role?: Invitation["select"]["role"]
  readonly status: Invitation["status"]
}): Invitation["link"] => ({
  invitation: { email, role, status },
})

const PENDING = linkTo({ status: INVITATION.STATUS.PENDING })

const renderInvite = async ({
  link = PENDING,
  locale = I18N.SUPPORTED_LOCALE.EN_US,
  search = { token: TOKEN },
  session = null,
}: {
  readonly link?: Invitation["link"]
  readonly locale?: I18n["locale"]
  readonly search?: { readonly token?: string }
  readonly session?: ReturnType<typeof createAuthSessionFixture> | null
} = {}) => {
  const page = localizeHref({ href: ROUTES.AUTH.INVITE, locale })
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000${page}`))
  const root = createRootRouteWithContext<Router["context"]>()()
  Object.assign(InviteRoute.options, { getParentRoute: () => root, id: ROUTES.AUTH.INVITE, path: ROUTES.AUTH.INVITE })
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false, staleTime: Infinity } } })
  queryClient.setQueryData(invitationQuery({ token: TOKEN }).queryKey, link)
  queryClient.setQueryData(currentSessionQuery.queryKey, session)
  invitationRequest.mockResolvedValue(link)
  sessionRequest.mockResolvedValue(session)
  const router = createRouter({
    context: { queryClient },
    history: createMemoryHistory({ initialEntries: [`${page}?${new URLSearchParams({ ...search }).toString()}`] }),
    rewrite: localeRewrite,
    routeTree: root.addChildren([InviteRoute]),
  })
  render(
    <QueryClientProvider client={queryClient}>
      <AriaProvider>
        <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
          <RouterProvider router={router} />
        </IntlProvider>
      </AriaProvider>
    </QueryClientProvider>,
  )
  await act(() => router.load())
  const navigate = vi.spyOn(router, "navigate").mockResolvedValue()

  return { navigate, user: userEvent.setup({ delay: null }) }
}

const passwordInput = (): HTMLElement => {
  const input = present(document.querySelector<HTMLElement>("#invite-password"))

  return input
}

const fillForm = async (user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> => {
  await user.click(screen.getByLabelText(labels.form.name))
  await user.paste(NAME)
  await user.click(passwordInput())
  await user.paste(PASSWORD)

  return screen.getByRole("button", { name: labels.form.submit })
}

const expectUnavailable = ({ description, title }: { readonly description: string; readonly title: string }): void => {
  expect(screen.getByRole("heading", { level: 1, name: title })).toBeVisible()
  expect(screen.getByText(description)).toBeVisible()
  expect(screen.getByRole("link", { name: labels.signIn })).toHaveAttribute("href", ROUTES.AUTH.SIGN_IN)
}

beforeEach(() => {
  accept.mockResolvedValue({ role: AUTH.ROLE.CUSTOMER })
  claim.mockResolvedValue({ role: AUTH.ROLE.CUSTOMER })
  signOut.mockResolvedValue({ redirect: undefined, success: true, url: undefined })
  signInSocial.mockResolvedValue({ redirect: true, url: "https://github.com/login/oauth" })
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("invitation links that do not work", () => {
  it.each([
    ["no token", {}],
    ["a malformed token", { token: "not-a-token" }],
  ])("says a link with %s does not work, without looking it up", async (_kind, search) => {
    await renderInvite({ search })

    expectUnavailable({ description: labels.invalid.description, title: labels.invalid.title })

    expect(invitationRequest).not.toHaveBeenCalled()
  })

  it("says a link nobody issued does not work", async () => {
    await renderInvite({ link: { invitation: undefined } })

    expectUnavailable({ description: labels.invalid.description, title: labels.invalid.title })
  })

  it.each([INVITATION.STATUS.EXPIRED, INVITATION.STATUS.REVOKED, INVITATION.STATUS.ACCEPTED] as const)(
    "explains an invitation that is %s and offers to sign in",
    async (status) => {
      await renderInvite({ link: linkTo({ status }) })

      expectUnavailable({ description: labels[status].description, title: labels[status].title })
    },
  )
})

describe("a signed-out invitee", () => {
  it("names the invited address and role and keeps every way in on the invitation", async () => {
    await renderInvite()

    expect(screen.getByRole("heading", { level: 1, name: t("form.title", { appName: APP_NAME }) })).toBeVisible()
    expect(screen.getByText(t("form.description", { email: INVITED, role: labels.roles.customer }))).toBeVisible()
    expect(screen.getByLabelText(labels.form.email)).toHaveValue(INVITED)
    expect(screen.getByLabelText(labels.form.email)).toHaveAttribute("readonly")
    expect(screen.getByRole("link", { name: SIGN_IN_LINK })).toHaveAttribute("href", `${ROUTES.AUTH.SIGN_IN}?${WITH_INVITE_PAGE}`)
  })

  it("returns to the invitation after signing in with a provider", async () => {
    const { user } = await renderInvite()
    await user.click(
      screen.getByRole("button", { name: formattedText({ message: authOauthMessages.continueWith, values: { provider: "GitHub" } }) }),
    )

    await waitFor(() => {
      expect(signInSocial).toHaveBeenCalledWith(
        expect.objectContaining({
          callbackURL: `${ROUTES.AUTH.CALLBACK}?${WITH_INVITE_PAGE}`,
          errorCallbackURL: `${ROUTES.AUTH.SIGN_IN}?${WITH_INVITE_PAGE}`,
          provider: AUTH.PROVIDER.GITHUB,
        }),
      )
    })
  })

  it("returns to the invitation in the language of the page", async () => {
    const locale = I18N.SUPPORTED_LOCALE.DE_DE
    const { user } = await renderInvite({ locale })
    const withInvitePage = new URLSearchParams({ redirect: localizeHref({ href: INVITE_PAGE, locale }) }).toString()

    expect(screen.getByRole("link", { name: SIGN_IN_LINK })).toHaveAttribute(
      "href",
      `${localizeHref({ href: ROUTES.AUTH.SIGN_IN, locale })}?${withInvitePage}`,
    )

    await user.click(
      screen.getByRole("button", { name: formattedText({ message: authOauthMessages.continueWith, values: { provider: "GitHub" } }) }),
    )

    await waitFor(() => {
      expect(signInSocial).toHaveBeenCalledWith(
        expect.objectContaining({ callbackURL: `${localizeHref({ href: ROUTES.AUTH.CALLBACK, locale })}?${withInvitePage}` }),
      )
    })
  })

  it("explains a missing name and password and creates nothing", async () => {
    const { user } = await renderInvite()
    await user.click(screen.getByRole("button", { name: labels.form.submit }))

    expect(screen.getByLabelText(labels.form.name)).toHaveFocus()
    expect(screen.getByLabelText(labels.form.name)).toHaveAttribute("aria-invalid", "true")
    expect(screen.getByText(authValidationMessages.nameRequired)).toHaveAttribute("id", "invite-name-error")
    expect(screen.getByText(authValidationMessages.passwordRequired)).toHaveAttribute("id", "invite-password-error")
    expect(accept).not.toHaveBeenCalled()
  })

  it("creates the account with the invitation's token, then finishes signing in and welcomes the new user", async () => {
    const { navigate, user } = await renderInvite()
    await user.click(await fillForm(user))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(WELCOME)
    })

    expect(accept).toHaveBeenCalledWith({ name: NAME, password: PASSWORD, token: TOKEN }, expect.anything())
    expect(navigate).toHaveBeenCalledWith({ replace: true, to: ROUTES.AUTH.CALLBACK })
  })

  it("shows progress and ignores repeat submits until the account is created", async () => {
    const pending = Promise.withResolvers<Awaited<ReturnType<typeof accept>>>()
    accept.mockReturnValueOnce(pending.promise)
    const { user } = await renderInvite()
    const submit = await fillForm(user)
    await user.click(submit)

    expect(submit).toHaveTextContent(labels.form.submitting)
    expect(submit).toHaveAttribute("aria-disabled", "true")
    expect(submit.querySelector(".animate-spin")).toBeInTheDocument()

    await user.click(submit)

    expect(accept).toHaveBeenCalledOnce()

    await act(async () => {
      pending.resolve({ role: AUTH.ROLE.CUSTOMER })
      await pending.promise
    })
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(WELCOME)
    })
  })

  it("shows a password found in a known data breach on the password field", async () => {
    accept.mockRejectedValueOnce(new Error(ERROR_CODES.PASSWORD_COMPROMISED.code))
    const { navigate, user } = await renderInvite()
    await user.click(await fillForm(user))

    await waitFor(() => {
      expect(screen.getByText(authValidationMessages.passwordCompromised)).toHaveAttribute("id", "invite-password-error")
    })

    expect(passwordInput()).toHaveAttribute("aria-invalid", "true")
    expect(passwordInput()).toHaveFocus()
    expect(toast.error).not.toHaveBeenCalled()
    expect(navigate).not.toHaveBeenCalled()
  })

  it.each([
    ["a failure", new Error("Denied"), errorsMessages.codes.INTERNAL_ERROR],
    ["too many attempts", new AppError(ERROR_CODES.TOO_MANY_REQUESTS), errorsMessages.codes.TOO_MANY_REQUESTS],
  ])("reports %s and looks the invitation up again", async (_kind, error, message) => {
    accept.mockRejectedValueOnce(error)
    const { navigate, user } = await renderInvite()
    await user.click(await fillForm(user))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(message)
    })

    expect(invitationRequest).toHaveBeenCalledOnce()
    expect(navigate).not.toHaveBeenCalled()
  })

  it("tells the invitee when the invitation closed while they filled in the form", async () => {
    accept.mockRejectedValueOnce(new AppError(ERROR_CODES.NOT_FOUND))
    const { user } = await renderInvite()
    invitationRequest.mockResolvedValue(linkTo({ status: INVITATION.STATUS.REVOKED }))
    await user.click(await fillForm(user))

    await expect(screen.findByRole("heading", { level: 1, name: labels.revoked.title })).resolves.toBeVisible()
    expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.NOT_FOUND)
  })
})

describe("a signed-in invitee", () => {
  it("accepts the invitation for the invited address in any letter case, then finishes signing in", async () => {
    const { navigate, user } = await renderInvite({ session: createAuthSessionFixture({ email: INVITED.toUpperCase() }) })

    expect(screen.getByRole("heading", { level: 1, name: labels.claim.title })).toBeVisible()
    expect(screen.getByText(t("claim.description", { email: INVITED, role: labels.roles.customer }))).toBeVisible()

    await user.click(screen.getByRole("button", { name: labels.claim.submit }))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(WELCOME)
    })

    expect(claim).toHaveBeenCalledWith({ token: TOKEN }, expect.anything())
    expect(navigate).toHaveBeenCalledWith({ replace: true, to: ROUTES.AUTH.CALLBACK })
  })

  it("names the invited role to a customer, who gets it by accepting", async () => {
    await renderInvite({ link: linkTo({ role: AUTH.ROLE.EDITOR, status: INVITATION.STATUS.PENDING }), session: signedIn })

    expect(screen.getByText(t("claim.description", { email: INVITED, role: labels.roles.editor }))).toBeVisible()
  })

  it("names the role that an admin gave the account, which accepting the invitation keeps", async () => {
    await renderInvite({ session: createAuthSessionFixture({ role: AUTH.ROLE.ADMIN }) })

    expect(screen.getByText(t("claim.description", { email: INVITED, role: labels.roles.admin }))).toBeVisible()
  })

  it("reports a failed acceptance and shows what became of the invitation", async () => {
    claim.mockRejectedValueOnce(new AppError(ERROR_CODES.NOT_FOUND))
    const { navigate, user } = await renderInvite({ session: signedIn })
    invitationRequest.mockResolvedValue(linkTo({ status: INVITATION.STATUS.EXPIRED }))
    await user.click(screen.getByRole("button", { name: labels.claim.submit }))

    await expect(screen.findByRole("heading", { level: 1, name: labels.expired.title })).resolves.toBeVisible()
    expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.NOT_FOUND)
    expect(navigate).not.toHaveBeenCalled()
  })
})

describe("an invitee signed in with another address", () => {
  const OTHER = "someone-else@example.com"

  it("names both addresses and signs out so the invitation can be accepted with the invited one", async () => {
    const { user } = await renderInvite({ link: linkTo({ email: OTHER, status: INVITATION.STATUS.PENDING }), session: signedIn })

    expect(screen.getByRole("heading", { level: 1, name: labels.mismatch.title })).toBeVisible()
    expect(screen.getByText(t("mismatch.description", { current: INVITED, invited: OTHER }))).toBeVisible()

    sessionRequest.mockResolvedValue(null)
    await user.click(screen.getByRole("button", { name: labels.mismatch.signOut }))

    await expect(screen.findByRole("heading", { level: 1, name: t("form.title", { appName: APP_NAME }) })).resolves.toBeVisible()
    expect(signOut).toHaveBeenCalledOnce()
    expect(screen.getByLabelText(labels.form.email)).toHaveValue(OTHER)
  })

  it("reports a failed sign-out and stays signed in", async () => {
    signOut.mockRejectedValueOnce(new Error("Unavailable"))
    const { user } = await renderInvite({ link: linkTo({ email: OTHER, status: INVITATION.STATUS.PENDING }), session: signedIn })
    await user.click(screen.getByRole("button", { name: labels.mismatch.signOut }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.INTERNAL_ERROR)
    })

    expect(screen.getByRole("heading", { level: 1, name: labels.mismatch.title })).toBeVisible()
    expect(sessionRequest).not.toHaveBeenCalled()
  })
})
