import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { KEYBOARD_SHORTCUTS } from "~/src/data/navigation"
import { SHORTCUT_SCOPE } from "~/src/data/navigation.constants"

import { KeyboardShortcutsListener } from "~/src/presentation/components/custom/keyboard-shortcuts"

import shortcutsMessages from "~/messages/en-US/components.custom.keyboard-shortcuts.json"
import authNavigation from "~/messages/en-US/navigation.auth.json"

const messages = getTestMessages(I18N.DEFAULT_LOCALE)

const renderListener = () =>
  render(
    <IntlProvider formats={I18N.FORMATS} locale={I18N.DEFAULT_LOCALE} messages={messages} timeZone={I18N.DEFAULT_TIMEZONE}>
      <KeyboardShortcutsListener />
      <input aria-label="Search" />
      <div contentEditable aria-label="Editor" role="textbox" suppressContentEditableWarning />
    </IntlProvider>,
  )

afterEach(() => vi.restoreAllMocks())

describe("keyboard shortcuts", () => {
  it("opens on ? with every shortcut of both areas, grouped by where it works, the modifier of the visitor's platform included", async () => {
    vi.spyOn(globalThis.navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (X11; Linux x86_64)")
    renderListener()

    fireEvent.keyDown(document.body, { key: "?" })

    const dialog = await screen.findByRole("dialog", { name: shortcutsMessages.title })
    const anywhere = within(dialog).getByRole("region", { name: shortcutsMessages.scopes.workspace })
    const palette = within(dialog).getByRole("region", { name: shortcutsMessages.scopes.palette })
    expect(
      within(anywhere)
        .getAllByRole("term")
        .map((term) => term.textContent),
    ).toStrictEqual([
      authNavigation.shortcuts.palette,
      authNavigation.shortcuts.sidebar,
      authNavigation.shortcuts.help,
      authNavigation.shortcuts.dismiss,
    ])
    expect(within(palette).getAllByRole("term")).toHaveLength(
      KEYBOARD_SHORTCUTS.filter(({ scope }) => scope === SHORTCUT_SCOPE.PALETTE).length,
    )
    expect(within(anywhere).getAllByRole("definition").at(0)).toHaveTextContent("CtrlK")
  })

  it("leaves ? alone in a text field and with a modifier", () => {
    renderListener()

    fireEvent.keyDown(screen.getByRole("textbox", { name: "Search" }), { key: "?" })
    fireEvent.keyDown(screen.getByRole("textbox", { name: "Editor" }), { key: "?" })
    fireEvent.keyDown(document.body, { key: "?", metaKey: true })
    fireEvent.keyDown(document.body, { ctrlKey: true, key: "?" })
    fireEvent.keyDown(document.body, { altKey: true, key: "?" })
    fireEvent.keyDown(document.body, { key: "/" })

    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("closes with Escape", async () => {
    renderListener()

    fireEvent.keyDown(document.body, { key: "?" })
    const dialog = await screen.findByRole("dialog")
    fireEvent.keyDown(dialog, { key: "Escape" })

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it.each(I18N.SUPPORTED_LOCALES)("names every shortcut and the places they work in %s", (locale) => {
    const localeMessages = getTestMessages(locale)

    for (const key of [
      ...KEYBOARD_SHORTCUTS.map(({ label }) => label),
      ...Object.values(SHORTCUT_SCOPE).map((scope) => `components.custom.keyboard-shortcuts.scopes.${scope}`),
    ]) {
      expect(localeMessages).toHaveProperty(key.split("."), expect.stringMatching(/\S/u))
    }
  })
})
