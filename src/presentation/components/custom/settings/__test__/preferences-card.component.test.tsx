import { QueryClient } from "@tanstack/react-query"
import { act, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { AppError } from "~/src/modules/_core/utils/errors"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"
import { getNewsletterSubscriptionQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscription"
import { SESSION } from "~/src/modules/session/session.constants"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"
import { type getCurrentSession, getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import type { updatePreferencesMutation } from "~/src/modules/user/use-cases/update-preferences"
import { USER } from "~/src/modules/user/user.constants"

import { reportBrowserTimezone } from "~/src/lib/testing/lib/browser-timezone"
import { renderPage } from "~/src/lib/testing/render/page"
import { renderWithRouter } from "~/src/lib/testing/render/render"

import { PreferencesCard } from "~/src/presentation/components/custom/settings/preferences-card"

import preferencesCardMessages from "~/messages/en-US/components.custom.preferences-card.json"
import settingsMessages from "~/messages/en-US/components.custom.settings.json"
import errorsMessages from "~/messages/en-US/errors.json"
import timezonesMessages from "~/messages/en-US/timezones.json"
import { ROUTES } from "~/src/routes"

const SAVED_TIMEZONE = "Europe/Warsaw"
const BROWSER_TIMEZONE = "Asia/Tokyo"
const UNLISTED_BROWSER_TIMEZONE = "Etc/GMT+5"

const save = vi.hoisted(() => vi.fn<NonNullable<typeof updatePreferencesMutation.mutationFn>>())
const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())

vi.mock(import("~/src/modules/user/use-cases/update-preferences"), () => ({
  updatePreferencesMutation: { mutationFn: save, mutationKey: USER.MUTATION_KEYS.UPDATE_PREFERENCES },
}))
vi.mock(import("~/src/modules/session/use-cases/get-current-session"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getCurrentSessionQuery: { ...actual.getCurrentSessionQuery, queryFn: sessionRequest } }
})

const labels = preferencesCardMessages
const messages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)

const renderCard = () => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture())
  const result = renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <PreferencesCard />
      </IntlProvider>
    ),
  })

  return { ...result, user: userEvent.setup({ delay: null }) }
}

const timezoneField = () => screen.getByRole("combobox", { name: labels.timezone.label })

const search = async ({ text, user }: { readonly text: string; readonly user: ReturnType<typeof userEvent.setup> }): Promise<void> => {
  await user.clear(timezoneField())
  await user.paste(text)
}

const saveButton = () => screen.getByRole("button", { name: labels.save })

beforeEach(() => {
  save.mockReset().mockResolvedValue({ status: true })
  sessionRequest.mockReset().mockResolvedValue(createAuthSessionFixture())
  vi.spyOn(toast, "success").mockReturnValue(0)
  vi.spyOn(toast, "error").mockReturnValue(0)
})

describe("preferences card", () => {
  it("shows the saved time zone and saves another one found by search", async () => {
    const { queryClient, user } = renderCard()
    const invalidate = vi.spyOn(queryClient, "invalidateQueries")

    await expect(screen.findByRole("heading", { level: 3, name: labels.timezone.label })).resolves.toBeVisible()
    expect(timezoneField()).toHaveValue(timezonesMessages[SAVED_TIMEZONE])
    expect(timezoneField()).toHaveAccessibleDescription(labels.timezone.description)

    await search({ text: "Tokyo", user })
    await user.click(await screen.findByRole("option", { name: timezonesMessages[BROWSER_TIMEZONE] }))
    await user.click(saveButton())

    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.saved)
    })

    expect(save).toHaveBeenCalledExactlyOnceWith({ timezone: BROWSER_TIMEZONE }, expect.anything())
    expect(invalidate).toHaveBeenCalledWith({ queryKey: SESSION.QUERY_KEYS.CURRENT })
    expect(sessionRequest).toHaveBeenCalledOnce()
  })

  it("says so when no time zone matches the search", async () => {
    const { user } = renderCard()

    await search({ text: "Atlantis", user })

    await expect(screen.findByText(labels.timezone.empty)).resolves.toBeVisible()
  })

  it("keeps the saved time zone when the search is abandoned", async () => {
    const { user } = renderCard()

    await user.clear(timezoneField())
    await user.tab()
    await user.click(saveButton())

    await waitFor(() => {
      expect(save).toHaveBeenCalledExactlyOnceWith({ timezone: SAVED_TIMEZONE }, expect.anything())
    })
  })

  it("keeps the save button pending until the session shows the new time zone", async () => {
    const refreshed = Promise.withResolvers<ReturnType<typeof createAuthSessionFixture>>()
    sessionRequest.mockReturnValue(refreshed.promise)
    const { user } = renderCard()

    await user.click(saveButton())

    await waitFor(() => {
      expect(saveButton()).toHaveAttribute("aria-disabled", "true")
    })

    expect(toast.success).not.toHaveBeenCalled()

    await act(async () => {
      refreshed.resolve(createAuthSessionFixture())
      await refreshed.promise
    })
    await waitFor(() => {
      expect(saveButton()).not.toHaveAttribute("aria-disabled")
    })

    expect(toast.success).toHaveBeenCalledWith(labels.saved)
  })

  it("fills in the time zone this browser reports", async () => {
    reportBrowserTimezone(BROWSER_TIMEZONE)
    const { user } = renderCard()

    await user.click(screen.getByRole("button", { name: labels.timezone.detect }))

    await waitFor(() => {
      expect(timezoneField()).toHaveValue(timezonesMessages[BROWSER_TIMEZONE])
    })
    await user.click(saveButton())
    await waitFor(() => {
      expect(save).toHaveBeenCalledExactlyOnceWith({ timezone: BROWSER_TIMEZONE }, expect.anything())
    })
  })

  it("explains a browser time zone that is not in the list and keeps the saved one", async () => {
    reportBrowserTimezone(UNLISTED_BROWSER_TIMEZONE)
    const { user } = renderCard()

    await user.click(screen.getByRole("button", { name: labels.timezone.detect }))

    expect(toast.error).toHaveBeenCalledWith(
      formattedText({ message: labels.timezone.unsupported, values: { timezone: UNLISTED_BROWSER_TIMEZONE } }),
    )
    expect(timezoneField()).toHaveValue(timezonesMessages[SAVED_TIMEZONE])
  })

  it("reports a failed save and keeps the choice", async () => {
    save.mockRejectedValue(new AppError(ERROR_CODES.UNAUTHORIZED))
    const { user } = renderCard()

    await user.click(saveButton())

    await waitFor(() => {
      expect(toast.error).toHaveBeenCalledWith(errorsMessages.codes.UNAUTHORIZED)
    })

    expect(sessionRequest).not.toHaveBeenCalled()
    expect(timezoneField()).toHaveValue(timezonesMessages[SAVED_TIMEZONE])
  })
})

describe("the time zone of the settings page", () => {
  it("shows the dates of the settings page in the time zone a user saves", async () => {
    const { user } = await renderPage({
      account: {},
      path: `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.PREFERENCES}`,

      seed: (queryClient) => {
        queryClient.setQueryData(currentLicenseQuery.queryKey, { license: undefined })
        queryClient.setQueryData(getActiveSessionsQuery.queryKey, [])
        queryClient.setQueryData(getNewsletterSubscriptionQuery.queryKey, { isSubscribed: false })
        queryClient.setQueryData(listAccountsQuery.queryKey, [])
      },
    })
    sessionRequest.mockResolvedValue(createAuthSessionFixture({ timezone: BROWSER_TIMEZONE }))

    await search({ text: "Tokyo", user })
    await user.click(await screen.findByRole("option", { name: timezonesMessages[BROWSER_TIMEZONE] }))
    await user.click(saveButton())
    await waitFor(() => {
      expect(toast.success).toHaveBeenCalledWith(labels.saved)
    })
    await user.click(screen.getByRole("tab", { name: settingsMessages.sections.account.title }))

    await expect(screen.findByText(/9:00\sAM GMT\+9$/u)).resolves.toBeVisible()
  })
})
