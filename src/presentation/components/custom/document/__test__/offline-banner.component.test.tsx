import type { JSX, PropsWithChildren } from "react"
import { renderToString } from "react-dom/server"

import { act, render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { OfflineBanner } from "~/src/presentation/components/custom/document/offline-banner"

const setNavigatorOnline = (value: boolean): void => {
  Object.defineProperty(globalThis.navigator, "onLine", { configurable: true, value })
}

const renderBanner = (): void => {
  const messages = getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)

  const Wrapper = ({ children }: Readonly<PropsWithChildren>): JSX.Element => (
    <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages}>
      {children}
    </IntlProvider>
  )

  render(<OfflineBanner />, { wrapper: Wrapper })
}

describe("offline banner component", () => {
  it("renders nothing while the connection is up", () => {
    setNavigatorOnline(true)

    renderBanner()

    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("renders nothing on the server, which cannot know the visitor's connection", () => {
    setNavigatorOnline(false)

    const html = renderToString(
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
        <OfflineBanner />
      </IntlProvider>,
    )

    expect(html).toBe("")
  })

  it("explains the wait once the connection drops", () => {
    setNavigatorOnline(false)

    renderBanner()

    expect(screen.getByRole("status")).toHaveTextContent(/offline/iu)
  })

  it("follows the browser's connection state when it fires its offline and online events after mount", () => {
    setNavigatorOnline(true)

    renderBanner()

    expect(screen.queryByRole("status")).not.toBeInTheDocument()

    act(() => {
      setNavigatorOnline(false)
      globalThis.dispatchEvent(new Event("offline"))
    })

    expect(screen.getByRole("status")).toHaveTextContent(/offline/iu)

    act(() => {
      setNavigatorOnline(true)
      globalThis.dispatchEvent(new Event("online"))
    })

    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })

  it("leaves browser caches and service workers alone", () => {
    const getRegistrations = vi.fn<ServiceWorkerContainer["getRegistrations"]>()
    const cacheKeys = vi.fn<CacheStorage["keys"]>()
    vi.stubGlobal("navigator", { onLine: true, serviceWorker: { getRegistrations } })
    vi.stubGlobal("caches", { keys: cacheKeys })

    renderBanner()

    expect(getRegistrations).not.toHaveBeenCalled()
    expect(cacheKeys).not.toHaveBeenCalled()
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
  })
})
