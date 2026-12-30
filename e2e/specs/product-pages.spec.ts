import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { HTTP } from "~/src/modules/_core/constants/http"

import { expect, test } from "~/e2e/fixtures/test"
import openSource from "~/messages/de-DE/pages.open-source.json" with { type: "json" }
import navigation from "~/messages/en-US/navigation.license.json" with { type: "json" }
import pricingLicense from "~/messages/en-US/pages.landing.pricing.license.json" with { type: "json" }
import tanstackStart from "~/messages/en-US/pages.tanstack-start.json" with { type: "json" }
import { APP_GITHUB_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const GERMAN = I18N.SUPPORTED_LOCALE.DE_DE

const STRUCTURED_DATA = `script[type="${HTTP.CONTENT_TYPE.LD_JSON}"]`

test("the TanStack Start page, linked from the pricing, shows the command, the project it writes and the comparison, and leads to pricing", async ({
  appPage,
  page,
}) => {
  await page.goto(ROUTES.HOME)
  await appPage.waitForAppReady()
  await expect(page.getByRole("contentinfo").getByRole("link", { exact: true, name: navigation.footer.tanstackStart })).toHaveAttribute(
    "href",
    ROUTES.TANSTACK_START,
  )
  await page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`).getByRole("link", { exact: true, name: pricingLicense.product }).click()

  await expect(page).toHaveURL(ROUTES.TANSTACK_START)
  await expect(page.getByRole("heading", { level: 1, name: tanstackStart.title })).toBeVisible()
  await expect(page.getByRole("button", { name: tanstackStart.command.copy }).locator("..").locator("code")).toContainText(
    CLI.LINE.INIT.command,
  )
  await expect(page.getByRole("figure", { name: tanstackStart.tree.label })).toContainText("saasyland.json")
  await expect(page.getByRole("table", { name: tanstackStart.compare.label }).getByRole("link", { name: "supastarter" })).toBeVisible()
  await expect.poll(() => page.locator(STRUCTURED_DATA).textContent()).toContain('"@type":"BreadcrumbList"')

  await page.getByRole("main").getByRole("link", { exact: true, name: tanstackStart.ctaPrimary }).first().click()

  await expect(page).toHaveURL(`${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`)
  await expect(page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`)).toBeInViewport()
})

test("the open-source page in German links the repository, shows the clone command and compares it with the CLI", async ({
  appPage,
  page,
}) => {
  await page.goto(localizePathname({ locale: GERMAN, pathname: ROUTES.OPEN_SOURCE }))
  await appPage.waitForAppReady()

  await expect(page.locator("html")).toHaveAttribute("lang", GERMAN)
  await expect(page.getByRole("heading", { level: 1, name: openSource.title })).toBeVisible()
  await expect(page.getByRole("main").getByRole("link", { name: new RegExp(`^${openSource.ctaPrimary}`, "u") })).toHaveAttribute(
    "href",
    APP_GITHUB_URL,
  )
  await expect(page.getByRole("button", { name: openSource.command.copy }).locator("..").locator("code")).toContainText(
    `git clone ${APP_GITHUB_URL}.git`,
  )

  await page.getByRole("main").getByRole("link", { name: openSource.ctaSecondary }).click()

  await expect(page.getByRole("table", { name: openSource.cli.label })).toBeInViewport()
  await expect(page.getByRole("table", { name: openSource.cli.label }).getByRole("link")).toHaveAttribute(
    "href",
    localizePathname({ locale: GERMAN, pathname: ROUTES.TANSTACK_START }),
  )
})
