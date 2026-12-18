import { renderToString } from "react-dom/server"

import { QueryClient } from "@tanstack/react-query"
import { fireEvent, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { TestProviders, createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"
import { selectTriggerNamed } from "~/src/platform/testing/lib/select-trigger-name"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LOCALE_SUGGESTION_STORAGE } from "~/src/modules/_core/constants/locale"
import { getLocaleName } from "~/src/modules/_core/utils/locale"

import { LocaleGlobe, LocaleSelect, LocaleSwitcher } from "~/src/presentation/components/custom/locale-switcher"

import localeSwitcherMessages from "~/messages/en-US/components.custom.locale-switcher.json"

const keepPage = (event: MouseEvent): void => {
  event.preventDefault()
}

const renderSwitcher = (path = "/") => {
  renderWithRouter({
    router: createTestRouter({ path }),
    ui: (
      <IntlProvider locale="en-US" messages={getTestMessages("en-US")}>
        <LocaleSwitcher />
      </IntlProvider>
    ),
  })
  const trigger = screen.getByText(getLocaleName(I18N.DEFAULT_LOCALE), { selector: "summary" })

  return { menu: screen.getByRole("group"), trigger, user: userEvent.setup({ delay: null }) }
}

describe("locale switcher", () => {
  it("links every supported language to the current page and marks the active language", () => {
    const { menu, trigger } = renderSwitcher("/pricing")

    expect(trigger).toHaveTextContent(`${localeSwitcherMessages.label}: ${getLocaleName(I18N.DEFAULT_LOCALE)}`)
    expect(menu).not.toHaveAttribute("open")
    for (const locale of I18N.SUPPORTED_LOCALES) {
      const link = within(menu).getByRole("link", { name: getLocaleName(locale) })
      expect(link).toHaveAttribute("hreflang", locale)
      expect(link).toHaveAttribute("lang", locale)
    }

    expect(within(menu).getByRole("link", { name: getLocaleName("en-US") })).toHaveAttribute("href", "/pricing")
    expect(within(menu).getByRole("link", { name: getLocaleName("pl-PL") })).toHaveAttribute("href", "/pl-PL/pricing")
    expect(within(menu).getByRole("link", { current: true })).toHaveAccessibleName(getLocaleName(I18N.DEFAULT_LOCALE))
    expect(within(menu).getAllByRole("link", { current: false })).toHaveLength(I18N.SUPPORTED_LOCALES.length - 1)
  })

  it("stays open while focus moves between the trigger and languages and closes once focus leaves", async () => {
    const { menu, trigger, user } = renderSwitcher()

    await user.click(trigger)
    expect(menu).toHaveAttribute("open")
    expect(trigger).toHaveFocus()

    await user.tab()
    expect(within(menu).getByRole("link", { name: getLocaleName(I18N.SUPPORTED_LOCALES[0]) })).toHaveFocus()
    expect(menu).toHaveAttribute("open")

    await user.tab({ shift: true })
    expect(trigger).toHaveFocus()
    expect(menu).toHaveAttribute("open")

    await user.tab({ shift: true })
    expect(trigger).not.toHaveFocus()
    expect(menu).not.toHaveAttribute("open")
  })

  it("keeps the trigger focused and the menu open while a language is pressed, as Safari moves focus nowhere on a link press", async () => {
    const { menu, trigger, user } = renderSwitcher()

    await user.click(trigger)
    const polish = within(menu).getByRole("link", { name: getLocaleName("pl-PL") })

    expect(fireEvent.mouseDown(polish)).toBe(false)
    expect(trigger).toHaveFocus()
    expect(menu).toHaveAttribute("open")
  })

  it("remembers a chosen language, so the site stops suggesting another one", async () => {
    localStorage.clear()
    document.addEventListener("click", keepPage)
    const { menu, trigger, user } = renderSwitcher()

    await user.click(trigger)
    await user.click(within(menu).getByRole("link", { name: getLocaleName("pl-PL") }))
    document.removeEventListener("click", keepPage)

    expect(localStorage.getItem(LOCALE_SUGGESTION_STORAGE.KEY)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
  })

  it("closes on Escape and ignores other keys", async () => {
    const { menu, trigger, user } = renderSwitcher()

    await user.click(trigger)
    await user.keyboard("{ArrowDown}")
    expect(menu).toHaveAttribute("open")

    await user.keyboard("{Escape}")
    expect(menu).not.toHaveAttribute("open")
    expect(trigger).toHaveFocus()
  })
})

describe("locale globe", () => {
  it("names the current language behind a globe and links every supported language to the current page", async () => {
    renderWithRouter({
      router: createTestRouter({ path: "/blog" }),
      ui: (
        <IntlProvider locale="en-US" messages={getTestMessages("en-US")}>
          <LocaleGlobe />
        </IntlProvider>
      ),
    })
    const menu = screen.getByRole("group")
    const trigger = within(menu).getByText(`${localeSwitcherMessages.label}: ${getLocaleName(I18N.DEFAULT_LOCALE)}`)
    expect(trigger).toHaveClass("sr-only")

    await userEvent.setup({ delay: null }).click(trigger)

    expect(menu).toHaveAttribute("open")
    expect(within(menu).getByRole("link", { name: getLocaleName("de-DE") })).toHaveAttribute("href", "/de-DE/blog")
    expect(within(menu).getByRole("link", { current: true })).toHaveAccessibleName(getLocaleName(I18N.DEFAULT_LOCALE))
  })
})

const renderSelect = (path: string) => {
  const assign = vi.fn<(url: string) => void>()
  vi.stubGlobal("location", { assign, hash: "", pathname: path, search: "" })
  renderWithRouter({
    router: createTestRouter({ path }),
    ui: (
      <IntlProvider locale="en-US" messages={getTestMessages("en-US")}>
        <LocaleSelect />
      </IntlProvider>
    ),
  })

  return { assign, user: userEvent.setup({ delay: null }) }
}

describe("locale select", () => {
  afterEach(() => vi.unstubAllGlobals())

  it("shows the current language and opens the chosen language's version of the page", async () => {
    const { assign, user } = renderSelect("/docs/guides")

    const trigger = await screen.findByRole("button", { name: selectTriggerNamed(getLocaleName(I18N.DEFAULT_LOCALE)) })
    await user.click(trigger)
    await user.click(await screen.findByRole("option", { name: getLocaleName("pl-PL") }))

    expect(assign).toHaveBeenCalledWith("/pl-PL/docs/guides")
    expect(localStorage.getItem(LOCALE_SUGGESTION_STORAGE.KEY)).toBe(LOCALE_SUGGESTION_STORAGE.SETTLED)
  })

  it("ignores an empty selection from the native select", async () => {
    const { assign } = renderSelect("/docs")
    await screen.findByRole("button", { name: selectTriggerNamed(getLocaleName(I18N.DEFAULT_LOCALE)) })

    fireEvent.change(screen.getByRole("combobox", { hidden: true }), { target: { value: "" } })

    expect(assign).not.toHaveBeenCalled()
  })

  it("renders the current language on the server before the options are collected", () => {
    const html = renderToString(
      <IntlProvider locale="en-US" messages={getTestMessages("en-US")}>
        <TestProviders queryClient={new QueryClient()} router={createTestRouter({ path: "/docs" })}>
          <LocaleSelect />
        </TestProviders>
      </IntlProvider>,
    )

    expect(html).toContain(getLocaleName(I18N.DEFAULT_LOCALE))
  })
})
