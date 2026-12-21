import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

import { CLI_INIT_COMMAND } from "~/src/data/cli"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { expect, test } from "~/e2e/fixtures/test"
import openSource from "~/messages/de-DE/pages.open-source.json" with { type: "json" }
import navigation from "~/messages/en-US/navigation.license.json" with { type: "json" }
import pricingLicense from "~/messages/en-US/pages.landing.pricing.license.json" with { type: "json" }
import tanstackStart from "~/messages/en-US/pages.tanstack-start.json" with { type: "json" }
import { APP_GITHUB_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const GERMAN = "de-DE"

const STRUCTURED_DATA = `script[type="${CONTENT_TYPE.LD_JSON}"]`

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
  await page.locator(`#${MARKETING_SECTION_IDS.PRICING}`).getByRole("link", { exact: true, name: pricingLicense.product }).click()

  await expect(page).toHaveURL(ROUTES.TANSTACK_START)
  await expect(page.getByRole("heading", { level: 1, name: tanstackStart.title })).toBeVisible()
  await expect(page.getByRole("button", { name: tanstackStart.command.copy }).locator("..").locator("code")).toContainText(CLI_INIT_COMMAND)
  await expect(page.getByRole("figure", { name: tanstackStart.tree.label })).toContainText("saasyland.json")
  await expect(page.getByRole("table", { name: tanstackStart.compare.label }).getByRole("link", { name: "supastarter" })).toBeVisible()
  expect(await page.locator(STRUCTURED_DATA).textContent()).toContain('"@type":"BreadcrumbList"')

  await page.getByRole("main").getByRole("link", { exact: true, name: tanstackStart.ctaPrimary }).first().click()

  await expect(page).toHaveURL(`${ROUTES.HOME}#${MARKETING_SECTION_IDS.PRICING}`)
  await expect(page.locator(`#${MARKETING_SECTION_IDS.PRICING}`)).toBeInViewport()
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
