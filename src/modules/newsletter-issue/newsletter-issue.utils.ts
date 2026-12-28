import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import type { NewsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.types"

import { isFilled } from "~/src/lib/forms/localized-form"
import { textParagraphs } from "~/src/lib/text/rich-text"

export const issueLocale = ({
  locale,
  texts,
}: {
  readonly locale: I18n["locale"]
  readonly texts: NewsletterIssue["texts"]
}): I18n["locale"] => (NEWSLETTER_ISSUE.TEXTS.every((text) => isFilled({ locale, value: texts[text] })) ? locale : I18N.DEFAULT_LOCALE)

export const hasSameTexts = ({
  sent,
  stored,
}: {
  readonly sent: NewsletterIssue["texts"]
  readonly stored: NewsletterIssue["texts"]
}): boolean =>
  NEWSLETTER_ISSUE.TEXTS.every((text) =>
    I18N.SUPPORTED_LOCALES.every((locale) => (sent[text][locale] ?? "") === (stored[text][locale] ?? "")),
  )

export const issueContent = ({ locale, texts }: { readonly locale: I18n["locale"]; readonly texts: NewsletterIssue["texts"] }) => {
  const shown = issueLocale({ locale, texts })

  return { locale: shown, paragraphs: textParagraphs(texts.body[shown] ?? ""), subject: (texts.subject[shown] ?? "").trim() }
}
