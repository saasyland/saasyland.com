import { basename } from "node:path"
import { type AbstractIntlMessages, type MarkupTranslationValues, type Messages, createTranslator } from "use-intl"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { combineMessages } from "~/src/integrations/use-intl/i18n.messages"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import type { SiteNavigation } from "~/src/modules/_core/types/site-navigation"

import { present } from "~/src/lib/testing/lib/present"

const MESSAGE_KEY = "message"
const WHITESPACE = /\s+/gu

const fixtures = import.meta.glob<AbstractIntlMessages>("../../../../../messages/*/*.json", { eager: true, import: "default" })

export const getTestMessages = (locale: I18n["locale"]): AbstractIntlMessages =>
  combineMessages({
    files: Object.entries(fixtures)
      .filter(([path]) => path.includes(`/${locale}/`))
      .map(([path, messages]) => ({ messages, namespace: basename(path, I18N.MESSAGES.FILE_EXTENSION) })),
  })

export const getTestNamespace = ({
  locale,
  namespace,
}: {
  readonly locale: I18n["locale"]
  readonly namespace: string
}): AbstractIntlMessages => present(fixtures[`../../../../../messages/${locale}/${namespace}${I18N.MESSAGES.FILE_EXTENSION}`])

export const testTranslator = ({ locale, namespace }: { readonly locale: I18n["locale"]; readonly namespace: string }) =>
  createTranslator<Messages>({ locale, messages: getTestNamespace({ locale, namespace }) })

export const getNavigationLabel = (locale: I18n["locale"]): ((entry: Pick<SiteNavigation["link"], "label" | "signedIn">) => string) => {
  const t = createTranslator<Messages>({ locale, messages: getTestMessages(locale) })

  return (entry) => [entry, ...(entry.signedIn ? [entry.signedIn] : [])].map(({ label }) => t(label)).join("")
}

export const matchedText = (text: string): string => text.replaceAll(WHITESPACE, " ")

export const nameMatching =
  (text: string): ((name: string) => boolean) =>
  (name) =>
    matchedText(name) === text

interface FormattedMessage {
  readonly message: string
  readonly values?: MarkupTranslationValues
}

export const formattedText = ({ message, values }: FormattedMessage): string =>
  createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: { [MESSAGE_KEY]: message } }).markup(MESSAGE_KEY, values)

export const matchableText = (formatted: FormattedMessage): string => matchedText(formattedText(formatted))
