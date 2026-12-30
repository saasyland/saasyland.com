import type { ReactNode } from "react"
import { renderToString } from "react-dom/server"

import { QueryClient } from "@tanstack/react-query"
import { act, fireEvent, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { getLocaleName } from "~/src/modules/_core/utils/locale"

import { selectTriggerNamed } from "~/src/lib/testing/lib/select-trigger-name"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"
import { TestProviders } from "~/src/lib/testing/render/test-providers"

import { LocaleGlobe } from "~/src/presentation/components/custom/locale/locale-globe"
import { LocaleSelect } from "~/src/presentation/components/custom/locale/locale-select"
import { LocaleSwitcher } from "~/src/presentation/components/custom/locale/locale-switcher"

import localeSwitcherMessages from "~/messages/en-US/components.custom.locale-switcher.json"
import { ROUTES } from "~/src/routes"

const TRIGGER_NAME = `${localeSwitcherMessages.label}: ${getLocaleName(I18N.DEFAULT_LOCALE)}`

const hidePopover = vi.fn<() => void>()

const keepPage = (event: MouseEvent): void => {
  event.preventDefault()
}

const renderMenus = ({ path = "/", ui }: { readonly path?: string; readonly ui: ReactNode }) => {
  renderWithRouter({
    router: createTestRouter({ path }),
    ui: (
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
        {ui}
      </IntlProvider>
    ),
  })

  return userEvent.setup({ delay: null })
}

const renderSwitcher = (path = "/") => {
  const user = renderMenus({ path, ui: <LocaleSwitcher /> })

  return { menu: screen.getByRole("list", { hidden: true }), trigger: screen.getByRole("button"), user }
}

describe("locale switcher", () => {
  beforeEach(() => {
    HTMLElement.prototype.hidePopover = hidePopover
  })

  afterEach(() => {
    Reflect.deleteProperty(HTMLElement.prototype, "hidePopover")
    hidePopover.mockReset()
  })

  it("links every supported language to the current page and marks the active language", () => {
    const { menu, trigger } = renderSwitcher("/pricing")

    expect(trigger).toHaveTextContent(TRIGGER_NAME)

    for (const locale of I18N.SUPPORTED_LOCALES) {
      const link = within(menu).getByRole("link", { hidden: true, name: getLocaleName(locale) })

      expect(link).toHaveAttribute("hreflang", locale)
      expect(link).toHaveAttribute("lang", locale)
    }

    expect(within(menu).getByRole("link", { hidden: true, name: getLocaleName(I18N.SUPPORTED_LOCALE.EN_US) })).toHaveAttribute(
      "href",
      "/pricing",
    )
    expect(within(menu).getByRole("link", { hidden: true, name: getLocaleName(I18N.SUPPORTED_LOCALE.PL_PL) })).toHaveAttribute(
      "href",
      "/pl-PL/pricing",
    )
    expect(within(menu).getByRole("link", { current: true, hidden: true })).toHaveAccessibleName(getLocaleName(I18N.DEFAULT_LOCALE))
    expect(within(menu).getAllByRole("link", { current: false, hidden: true })).toHaveLength(I18N.SUPPORTED_LOCALES.length - 1)
  })

  it("lists the languages in a native popover that its button toggles, so the menu opens before hydration, above every layer of the page", () => {
    const { menu, trigger } = renderSwitcher()

    expect(trigger).toHaveAttribute("type", "button")
    expect(trigger).toHaveAttribute("tabindex", "0")
    expect(trigger).toHaveAttribute("popovertarget", menu.id)
    expect(menu).toHaveAttribute("popover", "auto")
  })

  it("stays open while focus moves between the button and languages and closes once focus leaves", async () => {
    const { menu, trigger, user } = renderSwitcher()

    const first = within(menu).getByRole("link", { hidden: true, name: getLocaleName(I18N.SUPPORTED_LOCALES[0]) })

    act(() => {
      trigger.focus()
    })
    fireEvent.focusOut(trigger, { relatedTarget: first })
    fireEvent.focusOut(first, { relatedTarget: trigger })

    expect(hidePopover).not.toHaveBeenCalled()

    await user.tab({ shift: true })

    expect(trigger).not.toHaveFocus()
    expect(hidePopover).toHaveBeenCalledOnce()
    expect(hidePopover.mock.contexts[0]).toBe(menu)
  })

  it("keeps the button focused and the menu open while a language is pressed, as Safari moves focus nowhere on a link press", async () => {
    const { menu, trigger, user } = renderSwitcher()

    await user.click(trigger)
    const polish = within(menu).getByRole("link", { hidden: true, name: getLocaleName(I18N.SUPPORTED_LOCALE.PL_PL) })

    expect(fireEvent.mouseDown(polish)).toBe(false)
    expect(trigger).toHaveFocus()
    expect(hidePopover).not.toHaveBeenCalled()
  })

  it("remembers a chosen language, so the site stops suggesting another one", async () => {
    localStorage.clear()
    document.addEventListener("click", keepPage)
    const { menu, trigger, user } = renderSwitcher()

    await user.click(trigger)
    await user.click(within(menu).getByRole("link", { hidden: true, name: getLocaleName(I18N.SUPPORTED_LOCALE.PL_PL) }))
    document.removeEventListener("click", keepPage)

    expect(localStorage.getItem(I18N.SUGGESTION.STORAGE.KEY)).toBe(I18N.SUGGESTION.STORAGE.SETTLED)
  })
})

describe("locale globe", () => {
  it("names the current language behind a globe and links every supported language to the current page", () => {
    renderMenus({ path: ROUTES.BLOG.INDEX, ui: <LocaleGlobe /> })
    const trigger = screen.getByRole("button", { name: TRIGGER_NAME })
    const menu = screen.getByRole("list", { hidden: true })

    expect(within(trigger).getByText(TRIGGER_NAME)).toHaveClass("sr-only")
    expect(trigger).toHaveAttribute("popovertarget", menu.id)
    expect(menu).toHaveAttribute("popover", "auto")
    expect(within(menu).getByRole("link", { hidden: true, name: getLocaleName(I18N.SUPPORTED_LOCALE.DE_DE) })).toHaveAttribute(
      "href",
      "/de-DE/blog",
    )
    expect(within(menu).getByRole("link", { current: true, hidden: true })).toHaveAccessibleName(getLocaleName(I18N.DEFAULT_LOCALE))
  })

  it("opens its own menu beside the footer's, as both are on every public page", () => {
    renderMenus({
      ui: (
        <>
          <LocaleGlobe />
          <LocaleSwitcher />
        </>
      ),
    })
    const targets = screen.getAllByRole("button").map((trigger) => trigger.getAttribute("popovertarget"))

    expect(targets.map((id) => document.querySelector(`#${id}`))).toStrictEqual(screen.getAllByRole("list", { hidden: true }))
  })
})

const renderSelect = (path: string) => {
  const assign = vi.fn<(url: string) => void>()
  vi.stubGlobal("location", { assign, hash: "", pathname: path, search: "" })
  renderWithRouter({
    router: createTestRouter({ path }),
    ui: (
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
        <LocaleSelect />
      </IntlProvider>
    ),
  })

  return { assign, user: userEvent.setup({ delay: null }) }
}

describe("locale select", () => {
  it("shows the current language and opens the chosen language's version of the page", async () => {
    const { assign, user } = renderSelect("/docs/guides")

    const trigger = await screen.findByRole("button", { name: selectTriggerNamed(getLocaleName(I18N.DEFAULT_LOCALE)) })
    await user.click(trigger)
    await user.click(await screen.findByRole("option", { name: getLocaleName(I18N.SUPPORTED_LOCALE.PL_PL) }))

    expect(assign).toHaveBeenCalledWith("/pl-PL/docs/guides")
    expect(localStorage.getItem(I18N.SUGGESTION.STORAGE.KEY)).toBe(I18N.SUGGESTION.STORAGE.SETTLED)
  })

  it("ignores an empty selection from the native select", async () => {
    const { assign } = renderSelect(ROUTES.DOCS.INDEX)
    await screen.findByRole("button", { name: selectTriggerNamed(getLocaleName(I18N.DEFAULT_LOCALE)) })

    fireEvent.change(screen.getByRole("combobox", { hidden: true }), { target: { value: "" } })

    expect(assign).not.toHaveBeenCalled()
  })

  it("renders the current language on the server before the options are collected", () => {
    const html = renderToString(
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={getTestMessages(I18N.SUPPORTED_LOCALE.EN_US)}>
        <TestProviders queryClient={new QueryClient()} router={createTestRouter({ path: ROUTES.DOCS.INDEX })}>
          <LocaleSelect />
        </TestProviders>
      </IntlProvider>,
    )

    expect(html).toContain(getLocaleName(I18N.DEFAULT_LOCALE))
  })
})
