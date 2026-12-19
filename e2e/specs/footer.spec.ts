import type { Locator, Page } from "@playwright/test"

import validations from "~/messages/en-US/auth.validations.json" with { type: "json" }
import localeSwitcherMessages from "~/messages/en-US/components.custom.locale-switcher.json" with { type: "json" }
import formMessages from "~/messages/en-US/components.custom.newsletter-form.json" with { type: "json" }
import errors from "~/messages/en-US/errors.json" with { type: "json" }
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { getLocaleName } from "~/src/modules/_core/utils/locale"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"
import { FOOTER_PHONE_WIDTHS } from "~/e2e/data/viewports"
import { ownAddress } from "~/e2e/fixtures/address"
import { NOTIFICATION_REST, isAboveTheNotifications } from "~/e2e/fixtures/notifications"
import { expect, test } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage } from "~/e2e/pages/base-page"

const PHONE_HEIGHT = 844
const MINIMUM_TARGET = 24
const SERVER_FUNCTION = "**/_serverFn/**"
const STACKED_FAILURES = 2

const SECTION_LINKS = [
  { name: "Foundation", section: MARKETING_SECTION_IDS.FOUNDATION },
  { name: "Pricing", section: MARKETING_SECTION_IDS.PRICING },
  { name: "FAQ", section: MARKETING_SECTION_IDS.FAQ },
] as const

interface Layout {
  readonly closest: { readonly gap: number; readonly pair: string }
  readonly overflow: number
}

const visit = async ({ page, path }: { readonly page: Page; readonly path: string }): Promise<void> => {
  await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await new BasePage(page).waitForAppReady()
}

const footer = (page: Page): Locator => page.getByRole("contentinfo")

const layoutOf = async (page: Page): Promise<Layout> =>
  footer(page).evaluate((element) => {
    const content = element.firstElementChild
    if (!(content instanceof HTMLElement)) {
      throw new TypeError("The footer has no content box")
    }
    const { paddingLeft, paddingRight } = getComputedStyle(content)
    const bounds = content.getBoundingClientRect()
    const left = bounds.left + Number.parseFloat(paddingLeft)
    const right = bounds.right - Number.parseFloat(paddingRight)
    const links = [...element.querySelectorAll("a, button[popovertarget]")]
      .filter((link) => link.checkVisibility())
      .map((link) => ({ box: link.getBoundingClientRect(), text: link.textContent.trim() }))

    let closest = { gap: Number.POSITIVE_INFINITY, pair: "" }
    for (const first of links) {
      for (const second of links) {
        const sameRow = first.box.top < second.box.bottom && second.box.top < first.box.bottom
        const gap = second.box.left - first.box.right
        if (first !== second && sameRow && second.box.left >= first.box.left && gap < closest.gap) {
          closest = { gap, pair: `${first.text} | ${second.text}` }
        }
      }
    }
    const overflow = Math.max(...links.map(({ box }) => Math.max(left - box.left, box.right - right)))

    return { closest, overflow }
  })

for (const locale of I18N.SUPPORTED_LOCALES) {
  test(`${locale}: no two footer links touch, and none leaves the footer, on a phone`, async ({ page }) => {
    for (const width of FOOTER_PHONE_WIDTHS) {
      await page.setViewportSize({ height: PHONE_HEIGHT, width })
      await visit({ page, path: localizePathname({ locale, pathname: ROUTES.LICENCE }) })
      const { closest, overflow } = await layoutOf(page)

      expect(closest.gap, `${String(width)} px: ${closest.pair}`).toBeGreaterThan(0)
      expect(overflow, `${String(width)} px`).toBeLessThanOrEqual(0)
    }
  })
}

test("marks no landing section current on the rest of the home page", async ({ page }) => {
  await visit({ page, path: ROUTES.HOME })

  for (const { name } of SECTION_LINKS) {
    await expect(footer(page).getByRole("link", { exact: true, name })).not.toHaveAttribute("aria-current")
  }
})

for (const { name, section } of SECTION_LINKS) {
  test(`marks only ${name} current on the ${section} section`, async ({ page }) => {
    await visit({ page, path: `${ROUTES.HOME}#${section}` })

    await expect(footer(page).getByRole("link", { exact: true, name })).toHaveAttribute("aria-current", "page")
    for (const other of SECTION_LINKS.filter((link) => link.section !== section)) {
      await expect(footer(page).getByRole("link", { exact: true, name: other.name })).not.toHaveAttribute("aria-current")
    }
  })
}

test("gives the contact address a tap target of at least 24 by 24 pixels", async ({ page }) => {
  await page.setViewportSize({ height: PHONE_HEIGHT, width: FOOTER_PHONE_WIDTHS[1] })
  await visit({ page, path: ROUTES.LICENCE })
  const email = await footer(page).getByRole("link", { exact: true, name: CONTACT_EMAIL }).boundingBox()

  expect(email?.width).toBeGreaterThanOrEqual(MINIMUM_TARGET)
  expect(email?.height).toBeGreaterThanOrEqual(MINIMUM_TARGET)
})

const SEND_SIGN_UP = [
  { send: async (form: Locator): Promise<void> => form.getByRole("button", { exact: true, name: formMessages.button }).click(), way: "the button" },
  { send: async (form: Locator): Promise<void> => form.getByRole("textbox", { exact: true, name: formMessages.label }).press("Enter"), way: "Enter" },
] as const

for (const { send, way } of SEND_SIGN_UP) {
  test(`a sign-up sent with ${way} is confirmed in the form, which takes the focus, so leaving the emptied field shows no error`, async ({ page }) => {
    await page.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })
    await visit({ page, path: ROUTES.LICENCE })
    const form = footer(page).locator("form")
    await new BasePage(page).waitForHydration(form)
    const field = form.getByRole("textbox", { exact: true, name: formMessages.label })
    await field.fill(`footer.${crypto.randomUUID()}@example.test`)
    await send(form)

    await expect(form.getByRole("status").filter({ hasText: formMessages.confirmationSent })).toBeFocused()
    await expect(field).toHaveValue("")
    await page.getByRole("heading", { level: 1 }).click()
    await expect(field).toHaveAttribute("aria-invalid", "false")
    await expect(form.getByText(validations.emailInvalid, { exact: true })).toHaveCount(0)
  })
}

test("the language menu opens above the notifications the newsletter form shows when sign-ups fail", async ({ page }) => {
  await visit({ page, path: ROUTES.LICENCE })
  await new BasePage(page).waitForHydration(footer(page).locator("form"))
  await page.route(SERVER_FUNCTION, async (route) => route.abort())
  await footer(page).getByRole("textbox", { exact: true, name: formMessages.label }).fill(`footer.${crypto.randomUUID()}@example.test`)
  const failures = page.getByRole("listitem").filter({ hasText: errors.codes.INTERNAL_ERROR })
  for (const count of Array.from({ length: STACKED_FAILURES }, (_, index) => index + 1)) {
    await footer(page).getByRole("button", { exact: true, name: formMessages.button }).click()
    await expect(failures).toHaveCount(count)
  }
  await failures.first().hover({ position: NOTIFICATION_REST })

  await footer(page).getByText(`${localeSwitcherMessages.label}: ${getLocaleName(I18N.DEFAULT_LOCALE)}`, { exact: true }).focus()
  await page.keyboard.press("Enter")
  const menu = footer(page).getByRole("list").filter({ has: page.locator("a[hreflang]") })
  await expect(menu).toBeVisible()

  expect(await menu.evaluate(isAboveTheNotifications)).toBe(true)
})
