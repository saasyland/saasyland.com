import { renderToString } from "react-dom/server"

import { render, screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { MILLISECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"

import { RelativeTime } from "~/src/presentation/components/custom/admin/dashboard/relative-time"

const DATE = new Date("2026-12-15T09:00:00.000Z")
const FIVE_MINUTES_LATER = DATE.getTime() + 5 * MILLISECONDS_PER_MINUTE

describe("relative time", () => {
  it("sends the date in the server's HTML and turns it into how long ago once the page hydrates, without a mismatch", async () => {
    const element = (
      <IntlProvider formats={I18N.FORMATS} locale={I18N.DEFAULT_LOCALE} messages={{}} timeZone={I18N.DEFAULT_TIMEZONE}>
        <RelativeTime className="text-spec" date={DATE} now={FIVE_MINUTES_LATER} />
      </IntlProvider>
    )
    document.body.innerHTML = `<div data-testid="relative-time-root">${renderToString(element)}</div>`
    const container = screen.getByTestId("relative-time-root")

    expect(container.querySelector("time")).toHaveTextContent("Dec 15, 2026")

    const onRecoverableError = vi.fn<(error: unknown) => void>()
    render(element, { container, hydrate: true, onRecoverableError })

    const time = await within(container).findByText("5 minutes ago")

    expect(time).toHaveAttribute("datetime", DATE.toISOString())
    expect(time).toHaveClass("text-spec")
    expect(onRecoverableError).not.toHaveBeenCalled()
  })
})
