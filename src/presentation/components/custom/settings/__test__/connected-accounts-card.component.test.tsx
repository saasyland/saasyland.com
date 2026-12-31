import { BetterFetchError, type ErrorContext } from "@better-fetch/fetch"
import { act, screen, waitFor, within } from "@testing-library/react"
import { toast } from "sonner"
import { createTranslator } from "use-intl"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import type { authClient } from "~/src/integrations/better-auth/auth.client"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { CREDENTIAL_ACCOUNT, GITHUB_ACCOUNT, GOOGLE_ACCOUNT, SETTINGS_DATE } from "~/src/modules/account/__test__/fixtures/linked-accounts"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import type { unlinkAccountMutation } from "~/src/modules/account/use-cases/unlink-account"

import { present } from "~/src/lib/testing/lib/present"
import { createTestRequestUrl } from "~/src/lib/testing/lib/test-request"

import { renderSettings } from "~/src/presentation/components/custom/settings/__test__/fixtures"
import { ConnectedAccountsCard } from "~/src/presentation/components/custom/settings/connected-accounts-card"

import authErrorsMessages from "~/messages/en-US/auth.errors.json"
import authSecurityMessages from "~/messages/en-US/auth.security.json"
import errorsMessages from "~/messages/en-US/errors.json"
import { ROUTES } from "~/src/routes"

type Linked = Awaited<ReturnType<typeof authClient.linkSocial>>
type Unlinked = Awaited<ReturnType<NonNullable<typeof unlinkAccountMutation.mutationFn>>>

const linkSocialMock = vi.hoisted(() => vi.fn<typeof authClient.linkSocial>())
const unlinkMock = vi.hoisted(() => vi.fn<NonNullable<typeof unlinkAccountMutation.mutationFn>>())

vi.mock(import("~/src/integrations/better-auth/auth.client"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, authClient: { ...actual.authClient, linkSocial: linkSocialMock } }
})
vi.mock(import("~/src/modules/account/use-cases/unlink-account"), () => ({
  unlinkAccountMutation: { mutationFn: unlinkMock, mutationKey: ACCOUNT.MUTATION_KEYS.UNLINK },
}))

const labels = authSecurityMessages.accounts
const [GITHUB, GOOGLE] = AUTH.OAUTH.PROVIDERS
const LINKED: Linked = { data: { redirect: true, status: true, url: "https://github.com/login/oauth/authorize" }, error: null }
const UNLINKED: Unlinked = { status: true }

const rowOf = (provider: string): HTMLElement => {
  const rows = screen.getAllByRole("listitem").filter((row) => within(row).queryByText(provider))

  expect(rows).toHaveLength(1)

  const [row] = rows

  return present(row)
}

const disconnectLabel = (provider: string): string => formattedText({ message: labels.disconnectLabel, values: { provider } })

const dialogButton = (name: string): HTMLElement => within(screen.getByRole("alertdialog")).getByRole("button", { name })
const connectLabel = (provider: string): string => formattedText({ message: labels.connectLabel, values: { provider } })

const linkErrorContext = (): ErrorContext => {
  const body = { code: TESTING.OAUTH_REDIRECT_ERROR.UNABLE_TO_LINK_ACCOUNT, message: TESTING.OAUTH_REDIRECT_ERROR.UNABLE_TO_LINK_ACCOUNT }
  const error = Object.assign(new BetterFetchError(HTTP.STATUS.BAD_REQUEST, "Bad Request", body), body)

  return {
    error,
    request: {
      body: undefined,
      headers: new Headers(),
      method: "POST",
      signal: new AbortController().signal,
      url: createTestRequestUrl(ROUTES.API.AUTH.BASE),
    },
    response: new Response(null, { status: error.status }),
  }
}

beforeEach(() => {
  linkSocialMock.mockReset().mockResolvedValue(LINKED)
  unlinkMock.mockReset().mockResolvedValue(UNLINKED)
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("connected accounts", () => {
  it("shows each provider as connected since its date or not connected", () => {
    renderSettings({ accounts: [CREDENTIAL_ACCOUNT, GITHUB_ACCOUNT], ui: <ConnectedAccountsCard /> })
    const t = createTranslator({
      formats: I18N.FORMATS,
      locale: I18N.SUPPORTED_LOCALE.EN_US,
      messages: { auth: { security: authSecurityMessages } },
      namespace: "auth.security.accounts",
      timeZone: I18N.DEFAULT_TIMEZONE,
    })

    expect(rowOf(GITHUB.name).querySelector("[data-slot=field]")).toHaveAttribute("data-orientation", "responsive")
    expect(within(rowOf(GITHUB.name)).getByText(t("connected", { date: SETTINGS_DATE }))).toBeVisible()
    expect(within(rowOf(GITHUB.name)).getByRole("button", { name: disconnectLabel(GITHUB.name) })).toBeEnabled()
    expect(within(rowOf(GOOGLE.name)).getByText(labels.notConnected)).toBeVisible()
    expect(within(rowOf(GOOGLE.name)).getByRole("button", { name: connectLabel(GOOGLE.name) })).toBeEnabled()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.queryByText(labels.lastMethod)).not.toBeInTheDocument()
  })

  it("keeps the only way to sign in connected and says why", () => {
    renderSettings({ accounts: [GITHUB_ACCOUNT], ui: <ConnectedAccountsCard /> })

    expect(screen.queryByRole("button", { name: disconnectLabel(GITHUB.name) })).not.toBeInTheDocument()
    expect(screen.getByText(labels.lastMethod)).toBeVisible()
  })

  it("offers every provider to an account that signs in only with a password, without the last-method note", () => {
    renderSettings({ ui: <ConnectedAccountsCard /> })

    expect(AUTH.OAUTH.PROVIDERS.map(({ name }) => screen.getByRole("button", { name: connectLabel(name) }))).toHaveLength(
      AUTH.OAUTH.PROVIDERS.length,
    )
    expect(screen.queryByText(labels.lastMethod)).not.toBeInTheDocument()
  })

  it.each([
    { code: TESTING.OAUTH_REDIRECT_ERROR.UNABLE_TO_LINK_ACCOUNT, message: authErrorsMessages[AUTH.ERROR_MESSAGES.UNABLE_TO_LINK_ACCOUNT] },
    { code: "not_a_better_auth_code", message: authErrorsMessages[AUTH.ERROR_MESSAGES.INTERNAL_ERROR] },
  ])("explains a failed connection that returned with ?error=$code", ({ code, message }) => {
    renderSettings({
      path: `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.CONNECTED_ACCOUNTS}&error=${code}`,
      ui: <ConnectedAccountsCard />,
    })

    expect(screen.getByRole("alert")).toHaveTextContent(message)
  })
})

describe("connecting a provider", () => {
  it.each([ROUTES.APP.SETTINGS.INDEX, ROUTES.ADMIN.SETTINGS])(
    "returns to the connected accounts section of %s, after success or failure",
    async (page) => {
      const { user } = renderSettings({
        path: `${page}?tab=${SETTINGS.TAB.PROFILE}&error=${TESTING.OAUTH_REDIRECT_ERROR.UNABLE_TO_LINK_ACCOUNT}`,
        ui: <ConnectedAccountsCard />,
      })
      await user.click(within(rowOf(GOOGLE.name)).getByRole("button", { name: connectLabel(GOOGLE.name) }))

      const callbackURL = `${page}?tab=${SETTINGS.TAB.CONNECTED_ACCOUNTS}`
      await waitFor(() => {
        expect(linkSocialMock).toHaveBeenCalledExactlyOnceWith(
          expect.objectContaining({ callbackURL, errorCallbackURL: callbackURL, provider: AUTH.PROVIDER.GOOGLE }),
        )
      })
    },
  )

  it("marks only the provider being connected as pending", async () => {
    const pending = Promise.withResolvers<Linked>()
    linkSocialMock.mockReturnValueOnce(pending.promise)
    const { user } = renderSettings({ ui: <ConnectedAccountsCard /> })
    const github = within(rowOf(GITHUB.name)).getByRole("button", { name: connectLabel(GITHUB.name) })
    await user.click(github)

    await waitFor(() => {
      expect(github).toHaveAttribute("aria-disabled", "true")
    })

    expect(within(rowOf(GOOGLE.name)).getByRole("button", { name: connectLabel(GOOGLE.name) })).not.toHaveAttribute("aria-disabled")

    await act(async () => {
      pending.resolve(LINKED)
      await pending.promise
    })
    await waitFor(() => {
      expect(github).not.toHaveAttribute("aria-disabled")
    })
  })

  it("reports a connection the server refuses", async () => {
    linkSocialMock.mockImplementationOnce(async ({ fetchOptions }) => {
      await fetchOptions?.onError?.(linkErrorContext())

      return {
        data: null,
        error: {
          code: TESTING.OAUTH_REDIRECT_ERROR.UNABLE_TO_LINK_ACCOUNT,
          message: TESTING.OAUTH_REDIRECT_ERROR.UNABLE_TO_LINK_ACCOUNT,
          status: HTTP.STATUS.BAD_REQUEST,
          statusText: "Bad Request",
        },
      }
    })
    const { user } = renderSettings({ ui: <ConnectedAccountsCard /> })
    await user.click(within(rowOf(GITHUB.name)).getByRole("button", { name: connectLabel(GITHUB.name) }))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(authErrorsMessages[AUTH.ERROR_MESSAGES.UNABLE_TO_LINK_ACCOUNT])
    })
  })
})

describe("disconnecting a provider", () => {
  it("asks before disconnecting and keeps the provider when the question is cancelled", async () => {
    const { user } = renderSettings({ accounts: [CREDENTIAL_ACCOUNT, GITHUB_ACCOUNT], ui: <ConnectedAccountsCard /> })
    await user.click(screen.getByRole("button", { name: disconnectLabel(GITHUB.name) }))
    await user.click(dialogButton(labels.disconnectDialog.cancel))

    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull()
    })

    expect(unlinkMock).not.toHaveBeenCalled()
  })

  it("disconnects the provider, says so and refreshes the accounts", async () => {
    const { invalidate, user } = renderSettings({ accounts: [CREDENTIAL_ACCOUNT, GITHUB_ACCOUNT], ui: <ConnectedAccountsCard /> })
    await user.click(screen.getByRole("button", { name: disconnectLabel(GITHUB.name) }))

    expect(screen.getByRole("alertdialog")).toHaveTextContent(
      formattedText({ message: labels.disconnectDialog.description, values: { provider: GITHUB.name } }),
    )

    await user.click(dialogButton(labels.disconnectDialog.confirm))

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledExactlyOnceWith(
        formattedText({ message: labels.disconnected, values: { provider: GITHUB.name } }),
      )
    })

    expect(unlinkMock).toHaveBeenCalledExactlyOnceWith({ accountId: GITHUB_ACCOUNT.id }, expect.anything())
    expect(invalidate).toHaveBeenCalledExactlyOnceWith({ queryKey: ACCOUNT.QUERY_KEYS.ALL })
  })

  it("marks only the provider being disconnected as pending", async () => {
    const pending = Promise.withResolvers<Unlinked>()
    unlinkMock.mockReturnValueOnce(pending.promise)
    const { user } = renderSettings({ accounts: [GITHUB_ACCOUNT, GOOGLE_ACCOUNT], ui: <ConnectedAccountsCard /> })
    const github = screen.getByRole("button", { name: disconnectLabel(GITHUB.name) })
    await user.click(github)
    await user.click(dialogButton(labels.disconnectDialog.confirm))

    await waitFor(() => {
      expect(github).toHaveAttribute("aria-disabled", "true")
    })

    expect(screen.getByRole("button", { name: disconnectLabel(GOOGLE.name) })).not.toHaveAttribute("aria-disabled")

    await act(async () => {
      pending.resolve(UNLINKED)
      await pending.promise
    })
  })

  it("reports a failed disconnection without refreshing the accounts", async () => {
    unlinkMock.mockRejectedValueOnce(new Error("Network unavailable"))
    const { invalidate, user } = renderSettings({ accounts: [GITHUB_ACCOUNT, GOOGLE_ACCOUNT], ui: <ConnectedAccountsCard /> })
    await user.click(screen.getByRole("button", { name: disconnectLabel(GOOGLE.name) }))
    await user.click(dialogButton(labels.disconnectDialog.confirm))

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledExactlyOnceWith(errorsMessages.codes.INTERNAL_ERROR)
    })

    expect(toast.success).not.toHaveBeenCalled()
    expect(invalidate).not.toHaveBeenCalled()
  })
})
