import { screen } from "@testing-library/react"
import { Settings } from "lucide-react"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { stubMatchMedia } from "~/src/platform/testing/lib/match-media"
import { createTestRouter, renderWithRouter } from "~/src/platform/testing/lib/render"

import type { APP_NAVIGATION } from "~/src/data/navigation"

import { SidebarProvider } from "~/src/presentation/components/shadcn/sidebar"

import { AppHeader } from "~/src/presentation/components/custom/app/header"

import authLayoutMessages from "~/messages/en-US/auth.layout.json"
import paletteMessages from "~/messages/en-US/components.custom.command-palette.json"
import commandMessages from "~/messages/en-US/components.shadcn.command.json"
import dialogMessages from "~/messages/en-US/components.shadcn.dialog.json"
import shadcnSidebarMessages from "~/messages/en-US/components.shadcn.sidebar.json"
import sidebarMessages from "~/messages/en-US/pages.app.sidebar.json"
import { ROUTES } from "~/src/routes"

const appNavigation = vi.hoisted(() => vi.fn<() => typeof APP_NAVIGATION>())

vi.mock(import("~/src/data/navigation"), async (importOriginal) => {
  const original = await importOriginal()
  appNavigation.mockReturnValue(original.APP_NAVIGATION)

  return {
    ...original,

    get APP_NAVIGATION() {
      return appNavigation()
    },
  }
})

const TEST_ENTRY = { icon: Settings, label: "navigation.sample.app.settings", to: ROUTES.APP.SETTINGS.INDEX } as const

const TEST_ENTRY_LABEL = "Sample settings"

const messages = {
  auth: { layout: authLayoutMessages },
  components: {
    custom: { "command-palette": paletteMessages },
    shadcn: { command: commandMessages, dialog: dialogMessages, sidebar: shadcnSidebarMessages },
  },
  navigation: { sample: { app: { settings: TEST_ENTRY_LABEL } } },
  pages: { app: { sidebar: sidebarMessages } },
}

const renderHeader = (path: string) =>
  renderWithRouter({
    router: createTestRouter({ path }),
    ui: (
      <IntlProvider locale="en-US" messages={messages}>
        <SidebarProvider>
          <AppHeader />
        </SidebarProvider>
      </IntlProvider>
    ),
  })

beforeEach(() => {
  appNavigation.mockReturnValue([TEST_ENTRY])
  stubMatchMedia(() => false)
})

describe("AppHeader", () => {
  it("names the page of the menu entry for the current path", () => {
    renderHeader(ROUTES.APP.SETTINGS.INDEX)

    expect(screen.getByText(TEST_ENTRY_LABEL)).toBeVisible()
  })

  it("names no page for a path without a menu entry when no area adds the workspace home", () => {
    renderHeader(`${ROUTES.APP.INDEX}/unknown`)

    expect(screen.queryByText(TEST_ENTRY_LABEL)).toBeNull()
    expect(screen.getByRole("link", { name: authLayoutMessages.website })).toHaveAttribute("href", ROUTES.HOME)
  })

  it("offers the workspace's command palette beside the way back to the website", () => {
    renderHeader(ROUTES.APP.INDEX)

    expect(screen.getByRole("button", { name: paletteMessages.app.title })).toBeVisible()
  })
})
