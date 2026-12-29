import { act, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import type { Settings } from "~/src/modules/_core/types/settings"

import { renderSettings } from "~/src/presentation/components/custom/settings/__test__/fixtures"
import { SettingsSection } from "~/src/presentation/components/custom/settings/settings-section"
import { SettingsTabs } from "~/src/presentation/components/custom/settings/settings-tabs"

import settingsMessages from "~/messages/en-US/components.custom.settings.json"
import { ROUTES } from "~/src/routes"

const ROW = "A setting"

const viewport = { listeners: new Set<() => void>(), matches: false }

const titlesOf = (entries: readonly Settings["entry"][]): string[] => entries.map(({ tab }) => settingsMessages.sections[tab].title)

const MENU = (
  <SettingsTabs>
    {SETTINGS.TABS.ADMIN.map(({ tab }) => (
      <SettingsSection id={tab} key={tab}>
        <p>{ROW}</p>
      </SettingsSection>
    ))}
  </SettingsTabs>
)

beforeEach(() => {
  viewport.listeners.clear()
  viewport.matches = false
  vi.stubGlobal("matchMedia", (media: string) => ({
    addEventListener: (_: string, listener: () => void) => viewport.listeners.add(listener),

    get matches() {
      return viewport.matches
    },

    media,
    removeEventListener: (_: string, listener: () => void) => viewport.listeners.delete(listener),
  }))
})

describe("settings menu", () => {
  it("lists the workspace's sections in order as links, without Business, and opens Profile at the page's own address", () => {
    renderSettings({ ui: MENU })
    const tabs = screen.getAllByRole("tab")

    expect(tabs.map((tab) => tab.textContent)).toStrictEqual(titlesOf(SETTINGS.TABS.APP))
    expect(screen.getByRole("tab", { name: settingsMessages.sections.profile.title })).toHaveAttribute("href", ROUTES.APP.SETTINGS.INDEX)
    expect(screen.getByRole("tab", { name: settingsMessages.sections.sessions.title })).toHaveAttribute(
      "href",
      `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.SESSIONS}`,
    )
    expect(screen.getByRole("tab", { name: settingsMessages.sections.profile.title })).toHaveAttribute("aria-selected", "true")
  })

  it("leaves Business out of the workspace, for an admin too", () => {
    renderSettings({ session: createAuthSessionFixture({ role: AUTH.ROLE.ADMIN }), ui: MENU })

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toStrictEqual(titlesOf(SETTINGS.TABS.APP))
  })

  it("adds Business before Account in the console for a role that manages the settings", () => {
    renderSettings({ path: ROUTES.ADMIN.SETTINGS, session: createAuthSessionFixture({ role: AUTH.ROLE.ADMIN }), ui: MENU })

    expect(screen.getAllByRole("tab").map((tab) => tab.textContent)).toStrictEqual(titlesOf(SETTINGS.TABS.ADMIN))
    expect(screen.getByRole("tab", { name: settingsMessages.sections.business.title })).toHaveAttribute(
      "href",
      `${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS.TAB.BUSINESS}`,
    )
  })

  it("loads a section's own address when the pointer rests on its tab", async () => {
    const { router, user } = renderSettings({ ui: MENU })
    const preloadRoute = vi.spyOn(router, "preloadRoute").mockResolvedValue(undefined)

    await user.hover(screen.getByRole("tab", { name: settingsMessages.sections.security.title }))

    expect(preloadRoute).toHaveBeenCalledExactlyOnceWith({ search: { tab: SETTINGS.TAB.SECURITY }, to: "." })
  })

  it("leaves Business out of the console for an editor and opens Profile in its place", () => {
    renderSettings({
      path: `${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS.TAB.BUSINESS}`,
      session: createAuthSessionFixture({ role: AUTH.ROLE.EDITOR }),
      ui: MENU,
    })

    expect(screen.queryByRole("tab", { name: settingsMessages.sections.business.title })).not.toBeInTheDocument()
    expect(screen.getByRole("tab", { name: settingsMessages.sections.profile.title })).toHaveAttribute("aria-selected", "true")
    expect(screen.getByRole("heading", { level: 2, name: settingsMessages.sections.profile.title })).toBeVisible()
  })

  it("shows only the selected section, as one card with its title, its description and its rows", () => {
    renderSettings({ path: `${ROUTES.APP.SETTINGS.INDEX}?tab=${SETTINGS.TAB.SECURITY}`, ui: MENU })
    const panel = screen.getByRole("tabpanel")

    expect(screen.getByRole("tab", { name: settingsMessages.sections.security.title })).toHaveAttribute("aria-selected", "true")
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1)
    expect(panel.querySelectorAll("[data-slot=card]")).toHaveLength(1)
    expect(screen.getByRole("heading", { level: 2, name: settingsMessages.sections.security.title })).toBeVisible()
    expect(screen.getByText(settingsMessages.sections.security.description)).toBeVisible()
    expect(panel.querySelector("[data-slot=field-group]")).toHaveTextContent(ROW)
  })

  it("lays the menu out vertically on a wide window and horizontally when the window narrows", () => {
    viewport.matches = true
    const { unmount } = renderSettings({ ui: MENU })

    expect(screen.getByRole("tablist")).toHaveAttribute("aria-orientation", "vertical")

    viewport.matches = false
    act(() => {
      for (const listener of viewport.listeners) {
        listener()
      }
    })

    expect(screen.getByRole("tablist")).toHaveAttribute("aria-orientation", "horizontal")

    unmount()

    expect(viewport.listeners.size).toBe(0)
  })
})
