import { screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { APP_NAVIGATION } from "~/src/modules/_core/constants/app-navigation"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { AppPending } from "~/src/presentation/components/custom/app/app-pending"
import { AppBottomNavigation } from "~/src/presentation/components/custom/app/bottom-navigation"

import sidebarMessages from "~/messages/en-US/pages.app.sidebar.json"
import { ROUTES } from "~/src/routes"
import { routeTree } from "~/src/routeTree.gen"

const messages = getTestMessages(I18N.DEFAULT_LOCALE)

const renderBar = (path: string) =>
  renderWithRouter({
    router: createTestRouter({ path, routeTree }),
    ui: (
      <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={messages}>
        <AppBottomNavigation />
      </IntlProvider>
    ),
  })

describe("the workspace's phone navigation", () => {
  it("links every main page but the settings, as plain links that work before the page hydrates, and marks the one on screen", () => {
    renderBar(ROUTES.APP.LICENSE)

    const bar = screen.getByRole("navigation", { name: sidebarMessages.navigation.sections })
    const links = within(bar).getAllByRole("link")

    expect(links.map((link) => link.getAttribute("href"))).toStrictEqual(
      APP_NAVIGATION.PAGES.filter(({ to }) => to !== ROUTES.APP.SETTINGS.INDEX).map(({ to }) => to),
    )
    expect(within(bar).getByRole("link", { current: "page" })).toHaveAttribute("href", ROUTES.APP.LICENSE)
    expect(bar).toHaveClass("md:hidden")
  })

  it("marks the overview only on the overview itself", () => {
    renderBar(ROUTES.APP.BILLING)

    expect(screen.getByRole("link", { current: "page" })).toHaveAttribute("href", ROUTES.APP.BILLING)
  })

  it("draws a placeholder for each entry in the workspace's skeleton", () => {
    const { container } = renderWithRouter({
      router: createTestRouter({ path: ROUTES.APP.INDEX, routeTree }),
      ui: (
        <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={messages}>
          <AppPending />
        </IntlProvider>
      ),
    })

    expect(container.querySelectorAll(String.raw`.md\:hidden > div`)).toHaveLength(APP_NAVIGATION.PHONE_PAGES.length)
  })
})
