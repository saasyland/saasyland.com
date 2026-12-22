import { type AbstractIntlMessages, type MarkupTranslationValues, type Messages, createTranslator } from "use-intl"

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

export const getTestNamespace = ({
  locale,
  namespace,
}: {
  readonly locale: SupportedLocale
  readonly namespace: string
}): AbstractIntlMessages => {
  const [messages] = Object.entries(fixtures).flatMap(([path, file]) => (path.endsWith(`/${locale}/${namespace}.json`) ? [file] : []))

  if (!messages) {
    throw new Error(`No messages/${locale}/${namespace}.json`)
  }

  return messages
}

export const getNavigationLabel = (locale: SupportedLocale): ((entry: Pick<SiteEntry, "label" | "signedIn">) => string) => {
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
