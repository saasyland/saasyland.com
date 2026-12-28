import { screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { stubMatchMedia } from "~/src/lib/testing/lib/match-media"
import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { SidebarProvider } from "~/src/presentation/components/shadcn/sidebar"

import { AppHeader } from "~/src/presentation/components/custom/app/header"

import authLayoutMessages from "~/messages/en-US/auth.layout.json"
import paletteMessages from "~/messages/en-US/components.custom.command-palette.json"
import commandMessages from "~/messages/en-US/components.shadcn.command.json"
import dialogMessages from "~/messages/en-US/components.shadcn.dialog.json"
import shadcnSidebarMessages from "~/messages/en-US/components.shadcn.sidebar.json"
import sidebarMessages from "~/messages/en-US/pages.app.sidebar.json"
import { ROUTES } from "~/src/routes"

const TEST_ENTRY = await vi.hoisted(async () => {
  const { Settings } = await import("lucide-react")
  const { ROUTES: PATHS } = await import("~/src/routes")

  return { icon: Settings, label: "navigation.sample.app.settings", to: PATHS.APP.SETTINGS.INDEX } as const
})

const TEST_ENTRY_LABEL = "Sample settings"

vi.mock(import("~/src/modules/_core/constants/app-navigation"), async (importOriginal) => {
  const { APP_NAVIGATION } = await importOriginal()

  return { APP_NAVIGATION: Object.assign(APP_NAVIGATION, { PAGES: [TEST_ENTRY] }) }
})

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
      <IntlProvider locale={I18N.SUPPORTED_LOCALE.EN_US} messages={messages}>
        <SidebarProvider>
          <AppHeader />
        </SidebarProvider>
      </IntlProvider>
    ),
  })

beforeEach(() => {
  stubMatchMedia(() => false)
})

describe(AppHeader, () => {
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
