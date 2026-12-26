import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LOCALE_SUGGESTION_ATTRIBUTE, LOCALE_SUGGESTION_STORAGE } from "~/src/modules/_core/constants/locale"
import { WEB_STORAGE } from "~/src/modules/_core/constants/web-storage"

import { withWebStorage } from "~/src/lib/browser/web-storage"
import { toScriptJson } from "~/src/lib/encoding/script-json"

interface LocaleSuggestionOptions {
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
  if (typeof localStorage.getItem(key) === "string") {
    return
  }

  const localesOf = (tag: string): readonly string[] => {
    const lowered = tag.toLowerCase()
    const [language] = lowered.split("-")

    return [
      ...locales.filter((locale) => locale.toLowerCase() === lowered),
      ...locales.filter((locale) => new Intl.Locale(locale).language === language),
    ]
  }
  const root = document.documentElement
  const [preferred = root.lang] = navigator.languages.flatMap((tag) => localesOf(tag))

  if (preferred === root.lang) {
    return
  }

  root.setAttribute(attribute, preferred)
}

export const localeSuggestionScript = (): string => `(${suggestLocale.toString()})(${toScriptJson(LOCALE_SUGGESTION)})`

export const settleLocaleSuggestion = (): void => {
  withWebStorage({
    read: (area) => {
      area.setItem(LOCALE_SUGGESTION_STORAGE.KEY, LOCALE_SUGGESTION_STORAGE.SETTLED)

      return true
    },

    storage: WEB_STORAGE.LOCAL,
    unavailable: false,
  })
}

export const dismissLocaleSuggestion = (): void => {
  settleLocaleSuggestion()
  document.documentElement.removeAttribute(LOCALE_SUGGESTION_ATTRIBUTE)
}

export const dismissOnEscape = ({ key }: Pick<KeyboardEvent, "key">): void => {
  if (key === "Escape") {
    dismissLocaleSuggestion()
  }
}
