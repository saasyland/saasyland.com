import { render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DocsPageSource } from "~/src/presentation/components/custom/docs/docs-page-source"

import germanMessages from "~/messages/de-DE/fumadocs.json"
import { APP_GITHUB_URL } from "~/src/presentation/branding"

const GERMAN = I18N.SUPPORTED_LOCALE.DE_DE
const PATH = "getting-started/installation.de-DE.mdx"
const MODIFIED = "2026-12-09T23:30:00.000Z"

const renderSource = (page: Partial<Pick<Fumadocs["docsPage"], "modified">> = {}) =>
  render(
    <IntlProvider formats={I18N.FORMATS} locale={GERMAN} messages={getTestMessages(GERMAN)} timeZone="Pacific/Kiritimati">
      <DocsPageSource page={{ path: PATH, ...page }} />
    </IntlProvider>,
  )

describe(DocsPageSource, () => {
  it("names the day the page last changed in the reader's language, on the calendar day of its commit wherever the reader is", () => {
    renderSource({ modified: MODIFIED })
    const time = screen.getByText("9. Dezember 2026")

    expect(time.tagName).toBe("TIME")
    expect(time).toHaveAttribute("datetime", MODIFIED)
    expect(time.parentElement).toHaveTextContent("Aktualisiert am 9. Dezember 2026")
  })

  it("links the page's own file in the repository's editor on GitHub", () => {
    renderSource({ modified: MODIFIED })

    expect(screen.getByRole("link", { name: germanMessages.page.edit })).toHaveAttribute(
      "href",
      `${APP_GITHUB_URL}/edit/main/content/docs/${PATH}`,
    )
  })

  it("shows only the edit link while the docs are served without dates, as they are in development", () => {
    renderSource()

    expect(screen.queryByRole("time")).not.toBeInTheDocument()
    expect(screen.getByRole("paragraph")).toHaveTextContent(germanMessages.page.edit)
  })
})
