import { Suspense } from "react"

import { QueryClient } from "@tanstack/react-query"
import { screen } from "@testing-library/react"
import { useFormatter } from "use-intl/react"
import { expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { TranslationsProvider } from "~/src/providers/translations-provider"

import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { ROOT_NAMESPACES, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"

vi.mock("~/src/hooks/use-session-time-zone", () => ({ useSessionTimeZone: undefined }))

const ACTIVATED_AT = new Date("2025-01-01T12:00:00Z")

const TimeProbe = () => {
  const format = useFormatter()

  return <p data-testid="instant">{format.dateTime(ACTIVATED_AT, "time")}</p>
}

it("formats in the default time zone when no feature contributes a time zone hook", async () => {
  const queryClient = new QueryClient()
  await preloadNamespaces({ locale: I18N.DEFAULT_LOCALE, namespaces: ROOT_NAMESPACES, queryClient })

  renderWithRouter({
    queryClient,
    ui: (
      <Suspense fallback="pending">
        <TranslationsProvider>
          <TimeProbe />
        </TranslationsProvider>
      </Suspense>
    ),
  })

  expect(await screen.findByTestId("instant")).toHaveTextContent(`12:00 PM ${I18N.DEFAULT_TIMEZONE}`)
})
