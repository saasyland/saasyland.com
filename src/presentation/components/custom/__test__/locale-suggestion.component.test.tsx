import { act, cleanup, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadNamespace } from "~/src/integrations/use-intl/i18n.messages"

import { LOCALE_SUGGESTION_STORAGE } from "~/src/lib/locale-suggestion"

import { LocaleSuggestion } from "~/src/presentation/components/custom/locale-suggestion"

import germanSuggestion from "~/messages/de-DE/locale-suggestion.json"
import englishSuggestion from "~/messages/en-US/locale-suggestion.json"

const page = vi.hoisted(() => ({ locale: "en-US" }))

vi.mock(import("~/src/integrations/use-intl/i18n.utils"), async (importOriginal) => ({
  ...(await importOriginal()),
  getCurrentLocale: () => I18N.SUPPORTED_LOCALES.find((locale) => locale === page.locale) ?? I18N.DEFAULT_LOCALE,
}))

const GERMAN: SupportedLocale = "de-DE"
const POLISH: SupportedLocale = "pl-PL"

const idleCallbacks: IdleRequestCallback[] = []

const becomeIdle = async (): Promise<void> => {
  const callbacks = idleCallbacks.splice(0)
  await act(async () => {
    for (const callback of callbacks) {
      callback({ didTimeout: false, timeRemaining: () => 0 })
    }
    await import("~/src/presentation/components/custom/locale-suggestion-card")
  })
}

const visit = async ({
  languages,
  locale = I18N.DEFAULT_LOCALE,
  path,
}: {
  languages: readonly string[]
  locale?: SupportedLocale
  path: string
}) => {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages)
  page.locale = locale
  renderWithRouter(<LocaleSuggestion />, { router: createTestRouter(path) })
  await becomeIdle()

  return userEvent.setup({ delay: null })
}

const keepPage = (event: MouseEvent): void => {
  event.preventDefault()
}

describe("language suggestion", () => {
  beforeAll(async () => {
    await Promise.all([
      import("~/src/presentation/components/custom/locale-suggestion-card"),
      loadNamespace({ locale: GERMAN, namespace: "locale-suggestion" }),
      loadNamespace({ locale: I18N.DEFAULT_LOCALE, namespace: "locale-suggestion" }),
    ])
  })

  beforeEach(() => {
    page.locale = I18N.DEFAULT_LOCALE
    localStorage.clear()
    vi.stubGlobal("requestIdleCallback", (callback: IdleRequestCallback) => idleCallbacks.push(callback))
    vi.stubGlobal("cancelIdleCallback", vi.fn<(handle: number) => void>())
    document.addEventListener("click", keepPage)
  })

  afterEach(() => {
    document.removeEventListener("click", keepPage)
    cleanup()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it("waits for the browser to be idle, then offers the page in the browser's language, worded in that language", async () => {
    vi.spyOn(navigator, "languages", "get").mockReturnValue([GERMAN, I18N.DEFAULT_LOCALE])
    renderWithRouter(<LocaleSuggestion />, { router: createTestRouter("/docs/guides") })

    expect(screen.queryByRole("complementary")).toBeNull()
    await becomeIdle()

    const card = await screen.findByRole("complementary", { name: germanSuggestion.label })
    expect(card).toHaveAttribute("lang", GERMAN)
    expect(card).toHaveTextContent(germanSuggestion.message)
    const link = within(card).getByRole("link", { name: germanSuggestion.switch })
    expect(link).toHaveAttribute("href", `/${GERMAN}/docs/guides`)
    expect(link).toHaveAttribute("hreflang", GERMAN)
  })

  it("offers a prefixed page in the default language without the prefix, and remembers the visitor followed it", async () => {
    const user = await visit({ languages: ["en-GB"], locale: POLISH, path: `/${POLISH}/docs` })

    const card = await screen.findByRole("complementary", { name: englishSuggestion.label })
    const link = within(card).getByRole("link", { name: englishSuggestion.switch })
    expect(link).toHaveAttribute("href", "/docs")

    await user.click(link)
    expect(localStorage.getItem(LOCALE_SUGGESTION_STORAGE.KEY)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
  })

  it("closes for good from its close button", async () => {
    const user = await visit({ languages: [GERMAN], path: "/" })

    const card = await screen.findByRole("complementary", { name: germanSuggestion.label })
    await user.click(within(card).getByRole("button", { name: germanSuggestion.close }))

    expect(screen.queryByRole("complementary")).toBeNull()
    expect(localStorage.getItem(LOCALE_SUGGESTION_STORAGE.KEY)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)

    cleanup()
    await visit({ languages: [GERMAN], path: "/" })
    expect(screen.queryByRole("complementary")).toBeNull()
  })

  it("closes on Escape from inside it and ignores other keys", async () => {
    const user = await visit({ languages: [GERMAN], path: "/" })

    const card = await screen.findByRole("complementary", { name: germanSuggestion.label })
    await user.tab()
    expect(within(card).getByRole("link", { name: germanSuggestion.switch })).toHaveFocus()

    await user.keyboard("{ArrowDown}")
    expect(card).toBeInTheDocument()

    await user.keyboard("{Escape}")
    expect(screen.queryByRole("complementary")).toBeNull()
    expect(localStorage.getItem(LOCALE_SUGGESTION_STORAGE.KEY)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
  })

  it.each<{ languages: readonly string[]; reason: string }>([
    { languages: ["en-GB", GERMAN], reason: "the browser prefers the page's language" },
    { languages: ["zh-CN", "ko"], reason: "the browser prefers none of the site's languages" },
  ])("stays hidden when $reason", async ({ languages }) => {
    await visit({ languages, path: "/docs" })

    expect(screen.queryByRole("complementary")).toBeNull()
  })
})
