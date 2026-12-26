import { Suspense } from "react"

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Outlet, RouterProvider, createMemoryHistory, createRootRouteWithContext, createRoute, createRouter } from "@tanstack/react-router"
import { act, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { IntlProvider, useFormatter } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { TranslationsProvider } from "~/src/providers/translations-provider"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { requireSignedIn } from "~/src/integrations/better-auth/auth.routes"
import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { ROOT_NAMESPACES, SIGNED_IN_NAMESPACES, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"
import { type getCurrentSession, getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import type { updatePreferencesMutation } from "~/src/modules/user/use-cases/update-preferences"
import { USER_MUTATION_KEYS } from "~/src/modules/user/user.constants"

import { reportBrowserTimezone } from "~/src/lib/testing/lib/browser-timezone"
import { renderWithRouter } from "~/src/lib/testing/lib/render"

import { PreferencesCard } from "~/src/presentation/components/custom/settings/preferences-card"

import preferencesCardMessages from "~/messages/en-US/components.custom.preferences-card.json"
import errorsMessages from "~/messages/en-US/errors.json"
import timezonesMessages from "~/messages/en-US/timezones.json"
import type { RouterContext } from "~/src/router"
import { ROUTES } from "~/src/routes"

const SAVED_TIMEZONE = "Europe/Warsaw"
const BROWSER_TIMEZONE = "Asia/Tokyo"
const UNLISTED_BROWSER_TIMEZONE = "Etc/GMT+5"
const SIGNED_IN_AT = new Date("2025-01-01T12:00:00Z")
const SETTINGS_NAMESPACES = [...SIGNED_IN_NAMESPACES, "timezones"]

const save = vi.hoisted(() => vi.fn<NonNullable<typeof updatePreferencesMutation.mutationFn>>())
const sessionRequest = vi.hoisted(() => vi.fn<typeof getCurrentSession>())

vi.mock(import("~/src/modules/user/use-cases/update-preferences"), () => ({
  updatePreferencesMutation: { mutationFn: save, mutationKey: USER_MUTATION_KEYS.UPDATE_PREFERENCES },
}))
vi.mock(import("~/src/modules/session/use-cases/get-current-session"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, getCurrentSessionQuery: { ...actual.getCurrentSessionQuery, queryFn: sessionRequest } }
})

const SignedInAt = () => <time>{useFormatter().dateTime(SIGNED_IN_AT, "time")}</time>

const labels = preferencesCardMessages
const messages = getTestMessages("en-US")

const renderCard = () => {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
  queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture())
  const result = renderWithRouter({
    queryClient,
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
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

afterEach(() => {
  vi.restoreAllMocks()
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
    expect(invalidate).toHaveBeenCalledWith({ queryKey: SESSION_QUERY_KEYS.CURRENT })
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

describe("the time zone of the signed-in pages", () => {
  it("shows every date of the signed-in pages in the time zone a user saves", async () => {
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false }, queries: { retry: false } } })
    const root = createRootRouteWithContext<RouterContext>()({
      component: () => (
        <Suspense>
          <TranslationsProvider>
            <Outlet />
          </TranslationsProvider>
        </Suspense>
      ),
    })
    const settings = createRoute({
      beforeLoad: requireSignedIn,

      component: () => (
        <>
          <SignedInAt />
          <PreferencesCard />
        </>
      ),

      getParentRoute: () => root,
      path: ROUTES.APP.SETTINGS.INDEX,
      staticData: { namespaces: SETTINGS_NAMESPACES },
    })
    const router = createRouter({
      context: { queryClient },
      history: createMemoryHistory({ initialEntries: [ROUTES.APP.SETTINGS.INDEX] }),
      routeTree: root.addChildren([settings]),
    })
    await preloadNamespaces({ locale: I18N.DEFAULT_LOCALE, namespaces: [...ROOT_NAMESPACES, ...SETTINGS_NAMESPACES], queryClient })
    render(
      <QueryClientProvider client={queryClient}>
        <RouterProvider router={router} />
      </QueryClientProvider>,
    )
    await act(() => router.load())
    const user = userEvent.setup({ delay: null })

    expect(screen.getByRole("time")).toHaveTextContent("1:00 PM GMT+1")

    const session = createAuthSessionFixture()
    sessionRequest.mockResolvedValue({ ...session, user: { ...session.user, timezone: BROWSER_TIMEZONE } })
    await search({ text: "Tokyo", user })
    await user.click(await screen.findByRole("option", { name: timezonesMessages[BROWSER_TIMEZONE] }))
    await user.click(saveButton())

    await waitFor(() => {
      expect(screen.getByRole("time")).toHaveTextContent("9:00 PM GMT+9")
    })
  })
})
