import { fireEvent, screen, waitFor, within } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { formattedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { APP_COMMAND_ACTIONS, APP_NAVIGATION } from "~/src/data/navigation"

import { settingsSections } from "~/src/lib/account/settings-sections"

import { renderAppPalette } from "~/src/presentation/components/custom/app/__test__/app-palette.fixtures"

import paletteMessages from "~/messages/en-US/components.custom.command-palette.json"
import settingsMessages from "~/messages/en-US/components.custom.settings.json"
import authNavigation from "~/messages/en-US/navigation.auth.json"
import contentNavigation from "~/messages/en-US/navigation.content.json"
import { ROUTES } from "~/src/routes"

const WORKSPACE_SECTIONS = settingsSections(false)

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const groupItems = ({ dialog, heading }: { readonly dialog: HTMLElement; readonly heading: string }): (string | null)[] =>
  within(within(dialog).getByRole("group", { name: heading }))
    .getAllByRole("menuitem")
    .map((item) => item.textContent)

describe("workspace command palette", () => {
  it("toggles with ⌘K or Ctrl+K and lists the pages, the settings sections and the actions, with the footer's keys", async () => {
    renderAppPalette()

    fireEvent.keyDown(document, { key: "k", metaKey: true })
    const dialog = await screen.findByRole("dialog")

    expect(within(dialog).getByRole("searchbox", { name: paletteMessages.app.placeholder })).toHaveFocus()
    expect(within(dialog).getByRole("group", { name: paletteMessages.groups.pages }).querySelectorAll("[role=menuitem]")).toHaveLength(
      APP_NAVIGATION.length,
    )
    expect(groupItems({ dialog, heading: paletteMessages.groups.settings })).toStrictEqual(
      WORKSPACE_SECTIONS.map((tab) => `${settingsMessages.sections[tab].title}${authNavigation.app.settings}`),
    )
    expect(groupItems({ dialog, heading: paletteMessages.groups.actions })).toStrictEqual([contentNavigation.command.docs])
    expect(within(dialog).getByText(authNavigation.shortcuts.move)).toBeInTheDocument()

    fireEvent.keyDown(document, { ctrlKey: true, key: "K" })
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })
  })

  it("opens a page and loads it when the pointer rests on it", async () => {
    const { navigate, open, preloadRoute, user } = renderAppPalette()

    const overview = within(await open()).getByRole("menuitem", { name: authNavigation.app.overview })
    await user.hover(overview)

    expect(preloadRoute).toHaveBeenLastCalledWith({ href: ROUTES.APP.INDEX })

    await user.click(overview)

    expect(navigate).toHaveBeenLastCalledWith({ href: ROUTES.APP.INDEX })
  })

  it.each(WORKSPACE_SECTIONS)("opens the %s settings section by its address", async (tab) => {
    const { navigate, open, preloadRoute, user } = renderAppPalette()

    const settings = within(await open()).getByRole("group", { name: paletteMessages.groups.settings })
    const section = within(settings).getByRole("menuitem", { name: new RegExp(`^${settingsMessages.sections[tab].title}`, "u") })
    await user.hover(section)

    expect(preloadRoute).toHaveBeenLastCalledWith({ search: { tab }, to: ROUTES.APP.SETTINGS.INDEX })

    await user.click(section)

    expect(navigate).toHaveBeenLastCalledWith({ search: { tab }, to: ROUTES.APP.SETTINGS.INDEX })
  })

  it("opens the documentation", async () => {
    const { navigate, open, preloadRoute, user } = renderAppPalette()

    const docs = within(await open()).getByRole("menuitem", { name: contentNavigation.command.docs })
    await user.hover(docs)

    expect(preloadRoute).toHaveBeenLastCalledWith({ href: APP_COMMAND_ACTIONS[0]?.to })

    await user.click(docs)

    expect(navigate).toHaveBeenLastCalledWith({ href: ROUTES.DOCS.INDEX })
  })

  it("narrows every group as the visitor types and says when nothing matches", async () => {
    const { open, user } = renderAppPalette()

    const dialog = await open()
    await user.paste(settingsMessages.sections.security.title.slice(0, 5))

    expect(
      within(dialog)
        .getAllByRole("menuitem")
        .map((item) => item.textContent),
    ).toStrictEqual([`${settingsMessages.sections.security.title}${authNavigation.app.settings}`])
    expect(within(dialog).queryByRole("group", { name: paletteMessages.groups.pages })).toBeNull()

    await user.paste("zzz")
    const empty = formattedText({
      message: paletteMessages.empty,
      values: { query: `${settingsMessages.sections.security.title.slice(0, 5)}zzz` },
    })

    expect(within(dialog).getByText(empty)).toBeVisible()
    expect(within(dialog).getByText(paletteMessages.app.emptyHint)).toBeVisible()
  })
})
