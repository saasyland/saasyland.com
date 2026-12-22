import { cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LOCALE_SUGGESTION_ATTRIBUTE, LOCALE_SUGGESTION_STORAGE } from "~/src/modules/_core/constants/locale"

import { LocaleSuggestion } from "~/src/presentation/components/custom/locale/locale-suggestion"

import germanSuggestion from "~/messages/de-DE/locale-suggestion.json"
import englishSuggestion from "~/messages/en-US/locale-suggestion.json"
import japaneseSuggestion from "~/messages/ja-JP/locale-suggestion.json"

const page = vi.hoisted(() => ({ locale: "en-US" }))

vi.mock(import("~/src/integrations/use-intl/i18n.utils"), async (importOriginal) => ({
  ...(await importOriginal()),
  getCurrentLocale: () => I18N.SUPPORTED_LOCALES.find((locale) => locale === page.locale) ?? I18N.DEFAULT_LOCALE,
}))

const GERMAN: SupportedLocale = "de-DE"
const POLISH: SupportedLocale = "pl-PL"

const root = document.documentElement

const visit = ({ locale = I18N.DEFAULT_LOCALE, path }: { locale?: SupportedLocale; path: string }) => {
  page.locale = locale
  root.setAttribute(LOCALE_SUGGESTION_ATTRIBUTE, GERMAN)
  renderWithRouter({ router: createTestRouter({ path }), ui: <LocaleSuggestion /> })

  return userEvent.setup({ delay: null })
}

const keepPage = (event: MouseEvent): void => {
  event.preventDefault()
}

const isDismissed = (): boolean =>
  !root.hasAttribute(LOCALE_SUGGESTION_ATTRIBUTE) &&
  localStorage.getItem(LOCALE_SUGGESTION_STORAGE.KEY) === LOCALE_SUGGESTION_STORAGE.SETTLED

describe("language suggestion banner", () => {
  beforeEach(() => {
    localStorage.clear()
    document.addEventListener("click", keepPage)
  })

  afterEach(() => {
    document.removeEventListener("click", keepPage)
    root.removeAttribute(LOCALE_SUGGESTION_ATTRIBUTE)
    cleanup()
    vi.restoreAllMocks()
  })

  it("renders the offer of every other language, each worded in its own language, and shows only the one the page is marked with", async () => {
    visit({ path: "/docs/guides" })

    const offers = await screen.findAllByRole("complementary")
    const [firstOffer] = offers

    expect(offers.map((offer) => offer.getAttribute("lang"))).toStrictEqual(
      I18N.SUPPORTED_LOCALES.filter((locale) => locale !== I18N.DEFAULT_LOCALE),
    )
    expect(screen.queryByRole("complementary", { name: englishSuggestion.label })).toBeNull()
    expect(firstOffer?.parentElement).toHaveClass("hidden", `[html[${LOCALE_SUGGESTION_ATTRIBUTE}]_&]:block`)
    expect(firstOffer?.parentElement).toHaveAttribute("data-nosnippet")

    for (const offer of offers) {
      const locale = present(offer.getAttribute("lang"))

      expect(offer).toHaveClass("hidden", `[html[${LOCALE_SUGGESTION_ATTRIBUTE}=${locale}]_&]:flex`)
      expect(within(offer).getByRole("link")).toHaveAttribute("hreflang", locale)
    }

    const german = screen.getByRole("complementary", { name: germanSuggestion.label })

    expect(german).toHaveTextContent(germanSuggestion.message)
    expect(within(german).getByRole("link", { name: germanSuggestion.switch })).toHaveAttribute("href", `/${GERMAN}/docs/guides`)
    expect(within(german).getByRole("button", { name: germanSuggestion.close })).toBeInTheDocument()
    expect(screen.getByRole("complementary", { name: japaneseSuggestion.label })).toHaveTextContent(japaneseSuggestion.message)
  })

  it("offers a prefixed page in the default language without the prefix, and remembers the visitor followed it", async () => {
    const user = visit({ locale: POLISH, path: `/${POLISH}/docs` })

    const offer = await screen.findByRole("complementary", { name: englishSuggestion.label })

    expect(screen.getAllByRole("complementary").map((element) => element.getAttribute("lang"))).not.toContain(POLISH)

    const link = within(offer).getByRole("link", { name: englishSuggestion.switch })

    expect(link).toHaveAttribute("href", "/docs")

    await user.click(link)

    expect(localStorage.getItem(LOCALE_SUGGESTION_STORAGE.KEY)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
  })

  it("closes for good from its close button", async () => {
    const user = visit({ path: "/" })

    const offer = await screen.findByRole("complementary", { name: germanSuggestion.label })
    await user.click(within(offer).getByRole("button", { name: germanSuggestion.close }))

    expect(isDismissed()).toBe(true)
  })

  it("closes on Escape from inside it and ignores other keys", async () => {
    const user = visit({ path: "/" })

    const offer = await screen.findByRole("complementary", { name: germanSuggestion.label })
    within(offer).getByRole("link", { name: germanSuggestion.switch }).focus()

    await user.keyboard("{ArrowDown}")

    expect(root).toHaveAttribute(LOCALE_SUGGESTION_ATTRIBUTE, GERMAN)

    await user.keyboard("{Escape}")

    expect(isDismissed()).toBe(true)
  })
})
