import { render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages, matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { LegalNotice } from "~/src/presentation/components/custom/mdx/legal-notice"

import englishNotice from "~/messages/en-US/components.custom.legal-notice.json"

describe(LegalNotice, () => {
  it("warns that the page describes an implementation and is not legal advice", () => {
    render(
      <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <LegalNotice />
      </IntlProvider>,
    )

    expect(screen.getByText(matchedText(englishNotice.title))).toBeInTheDocument()
    expect(screen.getByText(matchedText(englishNotice.body))).toBeInTheDocument()
  })

  it.each(I18N.SUPPORTED_LOCALES)("prints the one shared wording in %s", (locale) => {
    const messages = getTestMessages(locale)
    const notice = testingZodSchemas.legalNoticeMessages.parse(messages).components.custom["legal-notice"]

    render(
      <IntlProvider locale={locale} messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
        <LegalNotice />
      </IntlProvider>,
    )

    expect(screen.getByText(matchedText(notice.title))).toBeInTheDocument()
    expect(screen.getByText(matchedText(notice.body))).toBeInTheDocument()
  })
})
