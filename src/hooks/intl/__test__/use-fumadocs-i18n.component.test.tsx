import type { ReactNode } from "react"

import { getRequest } from "@tanstack/react-start/server"
import { renderHook } from "@testing-library/react"
import { uiTranslations } from "fumadocs-ui/i18n"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { useFumadocsI18n } from "~/src/hooks/intl/use-fumadocs-i18n"

import { loadLocaleMessages } from "~/src/lib/translations/i18n-messages"

import fumadocsMessages from "~/messages/pl-PL/fumadocs.json"
import { ROUTES } from "~/src/routes"

const POLISH = I18N.SUPPORTED_LOCALE.PL_PL

const fumadocsSource = testingZodSchemas.fumadocsSource.parse(loadLocaleMessages({ locale: POLISH })["fumadocs"])

const renderI18n = (locale: I18n["locale"]) => {
  vi.mocked(getRequest).mockReturnValue(new Request(`http://127.0.0.1:3000${localizePathname({ locale, pathname: ROUTES.DOCS.INDEX })}`))
  const wrapper = ({ children }: Readonly<{ children: ReactNode }>) => (
    <IntlProvider locale={locale} messages={getTestMessages(locale)}>
      {children}
    </IntlProvider>
  )

  return renderHook(() => useFumadocsI18n(), { wrapper }).result.current
}

describe(useFumadocsI18n, () => {
  it("gives Fumadocs the page locale and the project's own message for each of its strings", () => {
    const { locale, translations = {} } = renderI18n(POLISH)

    expect(locale).toBe(POLISH)
    expect(translations).toMatchObject({
      "Copy Text(code block)(aria-label)": fumadocsMessages.copy.code,
      "On this page(table of contents)": fumadocsMessages.tableOfContents,
      "Open Sidebar(sidebar)(aria-label)": fumadocsMessages.sidebar.open,
      "Search failed, showing results for {query}(search dialog)": fumadocsSource.search.failedWithResults,
      "Search(search trigger)": fumadocsMessages.search.label,
    })
    expect(uiTranslations().keys).toStrictEqual(expect.arrayContaining(Object.keys(translations)))
  })

  it.each(I18N.SUPPORTED_LOCALES)("finds a %s message for every Fumadocs string the site renders", (locale) => {
    const { translations = {} } = renderI18n(locale)

    expect(Object.keys(translations).filter((key) => !translations[key]?.trim())).toStrictEqual([])
  })
})
