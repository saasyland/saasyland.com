import { QueryClientProvider } from "@tanstack/react-query"
import { RouterContextProvider } from "@tanstack/react-router"
import { act, renderHook } from "@testing-library/react"
import { useMessages } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { TranslationsProvider } from "~/src/providers/translations-provider"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { getTestNamespace } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { combineMessages } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { seedApp } from "~/src/routes/__test__/data/app-pages"

import { useFormat } from "~/src/hooks/intl/use-format"

import { openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

const TIMEZONE = "America/Los_Angeles"
const ACTIVATED_AT = "2025-01-01T12:00:00.000Z"
const PUBLISHED_ON = "2026-11-14"

const messagesOf = (namespaces: readonly string[]) =>
  combineMessages({
    files: namespaces.map((namespace) => ({ messages: getTestNamespace({ locale: I18N.DEFAULT_LOCALE, namespace }), namespace })),
  })

const renderTranslations = (router: Awaited<ReturnType<typeof openPage>>) =>
  renderHook(
    () => {
      const format = useFormat()

      return {
        calendarDate: format.date({ format: I18N.FORMATS.dateTime.calendarDate, value: PUBLISHED_ON }),
        instant: format.date({ value: ACTIVATED_AT }),
        messages: useMessages(),
      }
    },
    {
      wrapper: ({ children }) => (
        <QueryClientProvider client={router.options.context.queryClient}>
          <RouterContextProvider router={router}>
            <TranslationsProvider>{children}</TranslationsProvider>
          </RouterContextProvider>
        </QueryClientProvider>
      ),
    },
  )

describe(TranslationsProvider, () => {
  it("gives the site's messages and those of the page, and the same object until the visitor opens a page with others", async () => {
    const router = await openPage({ path: ROUTES.TERMS })
    const { result, rerender } = renderTranslations(router)
    const { messages } = result.current

    expect(messages).toMatchObject(messagesOf([...I18N.ROOT_NAMESPACES, NAMESPACES.PAGES.LEGAL.TERMS]))

    rerender()

    expect(result.current.messages).toBe(messages)

    await act(() => router.navigate({ to: ROUTES.WITHDRAWAL }))

    expect(result.current.messages).toMatchObject(messagesOf([NAMESPACES.PAGES.WITHDRAWAL]))
  })

  it("writes dates in the time zone of the account on its own pages, calendar dates on their day, and in UTC again elsewhere", async () => {
    vi.spyOn(getCurrentSessionQuery, "queryFn").mockResolvedValue(createAuthSessionFixture({ timezone: TIMEZONE }))
    const router = await openPage({ account: { timezone: TIMEZONE }, path: ROUTES.APP.SETTINGS.INDEX, seed: seedApp })
    const { result } = renderTranslations(router)

    expect(result.current).toMatchObject({ calendarDate: "Nov 14, 2026", instant: "Jan 1, 2025, 4:00 AM PST" })

    await act(() => router.navigate({ to: ROUTES.PRIVACY }))

    expect(result.current).toMatchObject({ calendarDate: "Nov 14, 2026", instant: "Jan 1, 2025, 12:00 PM UTC" })
  })

  it("keeps the dates of a page anyone can open in UTC when a session in another time zone arrives later", async () => {
    const router = await openPage({ path: ROUTES.PRIVACY })
    const { result } = renderTranslations(router)

    act(() => {
      router.options.context.queryClient.setQueryData(getCurrentSessionQuery.queryKey, createAuthSessionFixture({ timezone: TIMEZONE }))
    })

    expect(result.current.instant).toBe("Jan 1, 2025, 12:00 PM UTC")
  })
})
