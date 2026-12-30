import { readFileSync } from "node:fs"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import {
  dismissLocaleSuggestion,
  dismissOnEscape,
  localeSuggestionScript,
  settleLocaleSuggestion,
  suggestLocale,
} from "~/src/lib/browser/locale-suggestion"
import { scriptCall } from "~/src/lib/encoding/script-json"

const OPTIONS = { attribute: I18N.SUGGESTION.ATTRIBUTE, key: I18N.SUGGESTION.STORAGE.KEY, locales: I18N.SUPPORTED_LOCALES }

const GERMAN: I18n["locale"] = I18N.SUPPORTED_LOCALE.DE_DE

const root = document.documentElement

const suggestFor = ({ languages, page = I18N.DEFAULT_LOCALE }: { languages: readonly string[]; page?: I18n["locale"] }): string | null => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages)
  root.lang = page
  suggestLocale(OPTIONS)

  return root.getAttribute(I18N.SUGGESTION.ATTRIBUTE)
}

describe("the language suggestion decided before the first paint", () => {
  beforeEach(() => {
    localStorage.clear()
    root.removeAttribute(I18N.SUGGESTION.ATTRIBUTE)
  })

  afterEach(() => {
    root.removeAttribute("lang")
  })

  it.each<{ expected: I18n["locale"] | null; languages: readonly string[] }>([
    { expected: I18N.SUPPORTED_LOCALE.PL_PL, languages: [I18N.SUPPORTED_LOCALE.PL_PL, I18N.SUPPORTED_LOCALE.EN_US] },
    { expected: GERMAN, languages: ["de-AT", "en"] },
    { expected: I18N.SUPPORTED_LOCALE.PT_BR, languages: ["pt-PT"] },
    { expected: I18N.SUPPORTED_LOCALE.UK_UA, languages: ["uk"] },
    { expected: I18N.SUPPORTED_LOCALE.JA_JP, languages: ["JA-jp"] },
    { expected: I18N.SUPPORTED_LOCALE.FR_FR, languages: ["zh-CN", "fr-CA", GERMAN] },
    { expected: null, languages: ["zh-CN", "ko"] },
    { expected: null, languages: [] },
  ])("marks the page with the locale $languages maps to: $expected", ({ expected, languages }) => {
    expect(suggestFor({ languages, page: I18N.SUPPORTED_LOCALE.ES_ES })).toBe(expected)
  })

  it("offers nothing when the browser's first supported language is the page's own", () => {
    expect(suggestFor({ languages: ["zh-CN", "en-GB", GERMAN] })).toBeNull()
    expect(suggestFor({ languages: [GERMAN], page: GERMAN })).toBeNull()
  })

  it("offers nothing once the visitor followed or dismissed an offer, or chose a language", () => {
    settleLocaleSuggestion()

    expect(localStorage.getItem(I18N.SUGGESTION.STORAGE.KEY)).toBe(I18N.SUGGESTION.STORAGE.SETTLED)
    expect(suggestFor({ languages: [GERMAN] })).toBeNull()
  })

  it("stops before it offers anything when the browser blocks storage, since a dismissal could not be remembered", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new DOMException("The operation is insecure.", "SecurityError")
    })

    expect(() => suggestFor({ languages: [GERMAN] })).toThrow("The operation is insecure.")
    expect(root).not.toHaveAttribute(I18N.SUGGESTION.ATTRIBUTE)
  })

  it("dismisses the offer for good and hides it at once", () => {
    expect(suggestFor({ languages: [GERMAN] })).toBe(GERMAN)

    dismissLocaleSuggestion()

    expect(root.hasAttribute(I18N.SUGGESTION.ATTRIBUTE)).toBe(false)
    expect(localStorage.getItem(I18N.SUGGESTION.STORAGE.KEY)).toBe(I18N.SUGGESTION.STORAGE.SETTLED)
  })

  it("dismisses the offer on Escape and on no other key", () => {
    suggestFor({ languages: [GERMAN] })

    dismissOnEscape({ key: "Enter" })

    expect(root).toHaveAttribute(I18N.SUGGESTION.ATTRIBUTE, GERMAN)

    dismissOnEscape({ key: "Escape" })

    expect(root).not.toHaveAttribute(I18N.SUGGESTION.ATTRIBUTE)
  })

  it("makes room for the bar in the stylesheet only while the page is marked, under the header and every offset that clears it", () => {
    const css = readFileSync("src/presentation/styles/globals.css", "utf8")

    expect(css).toContain("--spacing-locale-banner: 0rem;")
    expect(css).toContain("--spacing-header: calc(var(--spacing-locale-banner) + var(--spacing-header-bar));")
    expect(css).toContain(`html[${I18N.SUGGESTION.ATTRIBUTE}] {`)
  })

  it("inlines the same function into the document head with every supported locale and nothing that ends the script", () => {
    const script = localeSuggestionScript()

    expect(script).toBe(scriptCall({ options: OPTIONS, run: suggestLocale }))
    expect(script).not.toMatch(/<\/script|__vite|import\(/u)
  })
})
