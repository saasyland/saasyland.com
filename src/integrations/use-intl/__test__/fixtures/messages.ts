import { type AbstractIntlMessages, type Messages, type TranslationValues, createTranslator } from "use-intl"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { type NamespaceEntry, buildMessageTree, toNamespace } from "~/src/integrations/use-intl/i18n.tree"

import type { SiteEntry } from "~/src/data/navigation.constants"

const MESSAGE_KEY = "message"
const WHITESPACE = /\s+/gu

const fixtures = import.meta.glob<AbstractIntlMessages>("../../../../../messages/*/*.json", { eager: true, import: "default" })

export const getTestMessages = (locale: SupportedLocale): AbstractIntlMessages =>
  buildMessageTree(
    Object.entries(fixtures)
      .filter(([path]) => path.includes(`/${locale}/`))
      .map(([path, messages]): NamespaceEntry => [toNamespace(path), messages]),
  )

export const getTestNamespace = ({ locale, namespace }: { locale: SupportedLocale; namespace: string }): AbstractIntlMessages => {
  const entry = Object.entries(fixtures).find(([path]) => path.endsWith(`/${locale}/${namespace}.json`))

  if (entry === undefined) {
    throw new Error(`No messages/${locale}/${namespace}.json`)
  }

  return entry[1]
}

export const getNavigationLabel = (locale: SupportedLocale): ((entry: Pick<SiteEntry, "label" | "signedIn">) => string) => {
  const t = createTranslator<Messages>({ locale, messages: getTestMessages(locale) })

  return (entry) => [entry, ...(entry.signedIn === undefined ? [] : [entry.signedIn])].map(({ label }) => t(label)).join("")
}

export const matchedText = (text: string): string => text.replaceAll(WHITESPACE, " ")

export const nameMatching =
  (text: string): ((name: string) => boolean) =>
  (name) =>
    matchedText(name) === text

interface FormattedMessage {
  readonly message: string
  readonly values?: TranslationValues
}

export const formattedText = ({ message, values }: FormattedMessage): string =>
  createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: { [MESSAGE_KEY]: message } })(MESSAGE_KEY, values)

export const matchableText = (formatted: FormattedMessage): string => matchedText(formattedText(formatted))
