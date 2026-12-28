import { screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { present } from "~/src/lib/testing/lib/present"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { LocaleSuggestion } from "~/src/presentation/components/custom/locale/locale-suggestion"

import germanSuggestion from "~/messages/de-DE/locale-suggestion.json"
import englishSuggestion from "~/messages/en-US/locale-suggestion.json"
import japaneseSuggestion from "~/messages/ja-JP/locale-suggestion.json"
import { ROUTES } from "~/src/routes"

const page = vi.hoisted((): { locale?: I18n["locale"] } => ({}))

vi.mock(import("~/src/integrations/use-intl/i18n.locale"), async (importOriginal) => ({
  ...(await importOriginal()),
  getCurrentLocale: () => page.locale ?? I18N.DEFAULT_LOCALE,
}))

const GERMAN: I18n["locale"] = I18N.SUPPORTED_LOCALE.DE_DE
const POLISH: I18n["locale"] = I18N.SUPPORTED_LOCALE.PL_PL

const root = document.documentElement

const visit = ({ locale = I18N.DEFAULT_LOCALE, path }: { locale?: I18n["locale"]; path: string }) => {
  page.locale = locale
  root.setAttribute(I18N.SUGGESTION.ATTRIBUTE, GERMAN)
  renderWithRouter({ router: createTestRouter({ path }), ui: <LocaleSuggestion /> })

  return userEvent.setup({ delay: null })
}

const keepPage = (event: MouseEvent): void => {
  event.preventDefault()
}

const isDismissed = (): boolean =>
  !root.hasAttribute(I18N.SUGGESTION.ATTRIBUTE) && localStorage.getItem(I18N.SUGGESTION.STORAGE.KEY) === I18N.SUGGESTION.STORAGE.SETTLED

describe("language suggestion banner", () => {
  beforeEach(() => {
    localStorage.clear()
    document.addEventListener("click", keepPage)
  })

  afterEach(() => {
    document.removeEventListener("click", keepPage)
    root.removeAttribute(I18N.SUGGESTION.ATTRIBUTE)
  })

  it("renders the offer of every other language, each worded in its own language, and shows only the one the page is marked with", async () => {
    visit({ path: "/docs/guides" })

    const offers = await screen.findAllByRole("complementary")

    expect(offers.map((offer) => offer.getAttribute("lang"))).toStrictEqual(
      I18N.SUPPORTED_LOCALES.filter((locale) => locale !== I18N.DEFAULT_LOCALE),
    )
    expect(screen.queryByRole("complementary", { name: englishSuggestion.label })).toBeNull()
    expect(offers[0]?.parentElement).toHaveClass("hidden", `[html[${I18N.SUGGESTION.ATTRIBUTE}]_&]:block`)
    expect(offers[0]?.parentElement).toHaveAttribute("data-nosnippet")

    for (const offer of offers) {
      const locale = present(offer.getAttribute("lang"))

      expect(offer).toHaveClass("hidden", `[html[${I18N.SUGGESTION.ATTRIBUTE}=${locale}]_&]:flex`)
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

    expect(link).toHaveAttribute("href", ROUTES.DOCS.INDEX)

    await user.click(link)

    expect(localStorage.getItem(I18N.SUGGESTION.STORAGE.KEY)).toBe(I18N.SUGGESTION.STORAGE.SETTLED)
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

    expect(root).toHaveAttribute(I18N.SUGGESTION.ATTRIBUTE, GERMAN)

    await user.keyboard("{Escape}")

    expect(isDismissed()).toBe(true)
  })
})
