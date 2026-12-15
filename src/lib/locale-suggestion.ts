import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { toScriptJson } from "~/src/lib/script-json"
import { WEB_STORAGE, withWebStorage } from "~/src/lib/web-storage"

export const LOCALE_SUGGESTION_STORAGE = { KEY: "locale-suggestion", SETTLED: "settled" } as const

export const LOCALE_SUGGESTION_ATTRIBUTE = "data-locale-suggestion"

export interface LocaleSuggestionOptions {
  readonly attribute: string
  readonly key: string
  readonly locales: readonly string[]
}

const LOCALE_SUGGESTION: LocaleSuggestionOptions = {
  attribute: LOCALE_SUGGESTION_ATTRIBUTE,
  key: LOCALE_SUGGESTION_STORAGE.KEY,
  locales: I18N.SUPPORTED_LOCALES,
}

export const suggestLocale = ({ attribute, key, locales }: LocaleSuggestionOptions): void => {
  try {
    if (localStorage.getItem(key) !== null) {
      return
    }
  } catch {
    return
  }

  const localeOf = (tag: string): string | undefined => {
    const lowered = tag.toLowerCase()
    const [language] = lowered.split("-")

    return (
      locales.find((locale) => locale.toLowerCase() === lowered) ??
      locales.find((locale) => locale.toLowerCase().split("-")[0] === language)
    )
  }
  const preferred = navigator.languages.map((tag) => localeOf(tag)).find((locale) => locale !== undefined)
  const root = document.documentElement

  if (preferred !== undefined && preferred !== root.lang) {
    root.setAttribute(attribute, preferred)
  }
}

export const localeSuggestionScript = (): string => `(${suggestLocale.toString()})(${toScriptJson(LOCALE_SUGGESTION)})`

export const settleLocaleSuggestion = (): boolean =>
  withWebStorage(
    WEB_STORAGE.LOCAL,
    (area) => {
      area.setItem(LOCALE_SUGGESTION_STORAGE.KEY, LOCALE_SUGGESTION_STORAGE.SETTLED)
      return true
    },
    false,
  )

export const dismissLocaleSuggestion = (): void => {
  settleLocaleSuggestion()
  document.documentElement.removeAttribute(LOCALE_SUGGESTION_ATTRIBUTE)
}
