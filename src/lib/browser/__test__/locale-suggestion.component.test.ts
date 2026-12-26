import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LOCALE_SUGGESTION_ATTRIBUTE, LOCALE_SUGGESTION_STORAGE } from "~/src/modules/_core/constants/locale"

import {
  dismissLocaleSuggestion,
  dismissOnEscape,
  localeSuggestionScript,
  settleLocaleSuggestion,
  suggestLocale,
} from "~/src/lib/browser/locale-suggestion"

const OPTIONS = { attribute: LOCALE_SUGGESTION_ATTRIBUTE, key: LOCALE_SUGGESTION_STORAGE.KEY, locales: I18N.SUPPORTED_LOCALES }

const GERMAN: SupportedLocale = "de-DE"

const root = document.documentElement

const suggestFor = ({ languages, page = I18N.DEFAULT_LOCALE }: { languages: readonly string[]; page?: SupportedLocale }): string | null => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages)
  root.lang = page
  suggestLocale(OPTIONS)

  return root.getAttribute(LOCALE_SUGGESTION_ATTRIBUTE)
}

describe("the language suggestion decided before the first paint", () => {
  beforeEach(() => {
    localStorage.clear()
    root.removeAttribute(LOCALE_SUGGESTION_ATTRIBUTE)
  })

  afterEach(() => {
    root.removeAttribute("lang")
    vi.restoreAllMocks()
  })

  it.each<{ expected: SupportedLocale | null; languages: readonly string[] }>([
    { expected: "pl-PL", languages: ["pl-PL", "en-US"] },
    { expected: GERMAN, languages: ["de-AT", "en"] },
    { expected: "pt-BR", languages: ["pt-PT"] },
    { expected: "uk-UA", languages: ["uk"] },
    { expected: "ja-JP", languages: ["JA-jp"] },
    { expected: "fr-FR", languages: ["zh-CN", "fr-CA", GERMAN] },
    { expected: null, languages: ["zh-CN", "ko"] },
    { expected: null, languages: [] },
  ])("marks the page with the locale $languages maps to: $expected", ({ expected, languages }) => {
    expect(suggestFor({ languages, page: "es-ES" })).toBe(expected)
  })

  it("offers nothing when the browser's first supported language is the page's own", () => {
    expect(suggestFor({ languages: ["zh-CN", "en-GB", GERMAN] })).toBeNull()
    expect(suggestFor({ languages: [GERMAN], page: GERMAN })).toBeNull()
  })

  it("offers nothing once the visitor followed or dismissed an offer, or chose a language", () => {
    settleLocaleSuggestion()

    expect(localStorage.getItem(LOCALE_SUGGESTION_STORAGE.KEY)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
    expect(suggestFor({ languages: [GERMAN] })).toBeNull()
  })

  it("stops before it offers anything when the browser blocks storage, since a dismissal could not be remembered", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError")
    })

    expect(() => suggestFor({ languages: [GERMAN] })).toThrow("The operation is insecure.")
    expect(root).not.toHaveAttribute(LOCALE_SUGGESTION_ATTRIBUTE)
  })

  it("dismisses the offer for good and hides it at once", () => {
    expect(suggestFor({ languages: [GERMAN] })).toBe(GERMAN)

    dismissLocaleSuggestion()

    expect(root.hasAttribute(LOCALE_SUGGESTION_ATTRIBUTE)).toBe(false)
    expect(localStorage.getItem(LOCALE_SUGGESTION_STORAGE.KEY)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
  })

  it("dismisses the offer on Escape and on no other key", () => {
    suggestFor({ languages: [GERMAN] })

    dismissOnEscape({ key: "Enter" })

    expect(root).toHaveAttribute(LOCALE_SUGGESTION_ATTRIBUTE, GERMAN)

    dismissOnEscape({ key: "Escape" })

    expect(root).not.toHaveAttribute(LOCALE_SUGGESTION_ATTRIBUTE)
  })

  it("makes room for the bar in the stylesheet only while the page is marked, under the header and every offset that clears it", () => {
    const css = readFileSync("src/presentation/styles/globals.css", "utf8")

    expect(css).toContain("--spacing-locale-banner: 0rem;")
    expect(css).toContain("--spacing-header: calc(var(--spacing-locale-banner) + var(--spacing-header-bar));")
    expect(css).toContain(`html[${LOCALE_SUGGESTION_ATTRIBUTE}] {`)
  })

  it("inlines the same function into the document head with every supported locale and nothing that ends the script", () => {
    const script = localeSuggestionScript()

    expect(script).toBe(`(${suggestLocale.toString()})(${JSON.stringify(OPTIONS)})`)
    expect(script).not.toMatch(/<\/script|__vite|import\(/u)
  })
})
