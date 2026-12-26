import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"
import { NEWSLETTER_ISSUE_TEXTS, type NewsletterIssueText } from "~/src/modules/newsletter-issue/newsletter-issue.constants"

import { isFilled } from "~/src/lib/forms/localized-form"
import { type TextPart, textParagraphs } from "~/src/lib/text/rich-text"

export type NewsletterIssueTexts = Readonly<Record<NewsletterIssueText, LocalizedText>>

export interface NewsletterIssueContent {
  readonly locale: SupportedLocale
  readonly paragraphs: readonly TextPart[]
  readonly subject: string
}

export const issueLocale = ({
  locale,
  texts,
}: {
  readonly locale: SupportedLocale
  readonly texts: NewsletterIssueTexts
}): SupportedLocale => (NEWSLETTER_ISSUE_TEXTS.every((text) => isFilled({ locale, value: texts[text] })) ? locale : I18N.DEFAULT_LOCALE)

export const hasSameTexts = ({ sent, stored }: { readonly sent: NewsletterIssueTexts; readonly stored: NewsletterIssueTexts }): boolean =>
  NEWSLETTER_ISSUE_TEXTS.every((text) =>
    I18N.SUPPORTED_LOCALES.every((locale) => (sent[text][locale] ?? "") === (stored[text][locale] ?? "")),
  )

export const issueContent = ({
  locale,
  texts,
}: {
  readonly locale: SupportedLocale
  readonly texts: NewsletterIssueTexts
}): NewsletterIssueContent => {
  const shown = issueLocale({ locale, texts })

  return { locale: shown, paragraphs: textParagraphs(texts.body[shown] ?? ""), subject: (texts.subject[shown] ?? "").trim() }
}
