import type { Locator, Page } from "@playwright/test"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { boxOf } from "~/e2e/fixtures/box"
import { expect, test } from "~/e2e/fixtures/test"

const scrollY = (page: Page): Promise<number> => page.evaluate(() => window.scrollY)

const hasScrolledAndStopped = (page: Page): Promise<boolean> =>
  page.evaluate(async () => {
    const start = window.scrollY
    const painted = Promise.withResolvers<void>()
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        painted.resolve()
      })
    })
    await painted.promise

    return start > 0 && window.scrollY === start
  })

const scrollScreens = async ({ page, screens }: { readonly page: Page; readonly screens: number }): Promise<void> => {
  await page.evaluate((count) => {
    window.scrollTo({ behavior: "instant", top: window.innerHeight * count })
  }, screens)
}

const MID_SLIDE_MS = 48
const PAUSE_AHEAD_MS = 1000

const glowOf = (item: Locator): Locator => item.locator(":scope > [aria-hidden]")

const tierOf = ({ name, page }: { readonly name: string; readonly page: Page }): Locator =>
  page
    .locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING} .grid > div`)
    .filter({ has: page.getByRole("heading", { exact: true, level: 3, name }) })

const otherOptionOf = ({ page, title }: { readonly page: Page; readonly title: string }): Locator =>
  page
    .locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`)
    .getByRole("heading", { exact: true, name: "Other options" })
    .locator("..")
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { exact: true, level: 4, name: title }) })

const comparisonRowOf = ({ label, page }: { readonly label: string; readonly page: Page }): Locator =>
  page
    .locator("dl", { has: page.getByText("What you pay", { exact: true }) })
    .locator(":scope > div")
    .filter({ has: page.getByText(label, { exact: true }) })

const SLIDES = [
  {
    from: (page: Page) => tierOf({ name: "Complete", page }),
    name: "back over the featured tier",
    to: (page: Page) => tierOf({ name: "Core", page }),
  },
  {
    from: (page: Page) => tierOf({ name: "Core", page }),
    name: "forward over the tiers",
    to: (page: Page) => tierOf({ name: "Complete", page }),
  },
  {
    from: (page: Page) => otherOptionOf({ page, title: "The engineer is reachable." }),
    name: "back over the other options",
    to: (page: Page) => otherOptionOf({ page, title: "Start from the MIT source." }),
  },
  {
    from: (page: Page) => comparisonRowOf({ label: "What you pay", page }),
    name: "down the comparison",
    to: (page: Page) => comparisonRowOf({ label: "Code coverage", page }),
  },
] as const

const layersUnderGlow = async ({
  glow,
  leaving,
}: {
  readonly glow: Locator
  readonly leaving: Locator
}): Promise<{ content: number; glow: number; item: number }> => {
  const item = await leaving.elementHandle()

  return glow.evaluate((slidingGlow, leavingItem) => {
    const glowBox = slidingGlow.getBoundingClientRect()

    const [probe] = [...leavingItem.children]
      .filter((child) => !child.hasAttribute("aria-hidden"))
      .map((child) => {
        const box = child.getBoundingClientRect()
        const left = Math.max(box.left, glowBox.left)
        const right = Math.min(box.right, glowBox.right)
        const top = Math.max(box.top, glowBox.top)
        const bottom = Math.min(box.bottom, glowBox.bottom)

        return { area: Math.max(0, right - left) * Math.max(0, bottom - top), x: (left + right) / 2, y: (top + bottom) / 2 }
      })
      .filter(({ area }) => area > 0)
      .toSorted((first, second) => second.area - first.area)
    if (probe) {
      slidingGlow.style.pointerEvents = "auto"
      const stack = document.elementsFromPoint(probe.x, probe.y)
      slidingGlow.style.removeProperty("pointer-events")

      return {
        content: stack.findIndex(
          (element) => element !== leavingItem && leavingItem.contains(element) && !element.hasAttribute("aria-hidden"),
        ),
        glow: stack.indexOf(slidingGlow),
        item: stack.indexOf(leavingItem),
      }
    }

    return { content: -1, glow: -1, item: -1 }
  }, item)
}

test("hero install command follows the selected package manager", async ({ landingPage, page }) => {
  await landingPage.goto()
  const hero = page.locator("#floor")
  await hero.getByRole("radio", { exact: true, name: "pnpm" }).click()
  const command = hero.getByRole("button", { name: "Copy the install command" }).locator("..").locator("code")
  await expect(command).toContainText(`${CLI.PACKAGE_MANAGER.PNPM.exec} ${CLI.RELEASE.SPEC}`)
  await expect(hero.getByRole("radio", { exact: true, name: "pnpm" })).toBeChecked()
})

test("foundation shares its hover highlight and clears it when leaving", async ({ landingPage, page }) => {
  await landingPage.goto()
  const cells = page.locator("#foundation .grid.gap-px > div")
  await cells.nth(0).hover()
  await expect(glowOf(cells.nth(0))).toHaveCSS("opacity", "1")
  await cells.nth(1).hover()
  await expect(glowOf(cells.nth(1))).toHaveCSS("opacity", "1")
  await expect(glowOf(cells.nth(0))).toHaveCount(0)
  await page.locator("#foundation h2").hover()
  await expect(glowOf(cells.nth(1))).toHaveCount(0)
})

test("other options share a rounded hover highlight and clear it when leaving", async ({ landingPage, page }) => {
  await landingPage.goto()
  const heading = page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`).getByRole("heading", { exact: true, name: "Other options" })
  const options = heading.locator("..").getByRole("listitem")
  await options.nth(0).hover()
  await expect(glowOf(options.nth(0))).toHaveCSS("opacity", "1")
  await options.nth(1).hover()
  await expect(glowOf(options.nth(1))).toHaveCSS("opacity", "1")
  await expect(glowOf(options.nth(0))).toHaveCount(0)
  const radius = await options.nth(1).evaluate((option) => getComputedStyle(option).borderTopLeftRadius)
  await expect(glowOf(options.nth(1))).toHaveCSS("border-top-left-radius", radius)
  await heading.hover()
  await expect(glowOf(options.nth(1))).toHaveCount(0)
})

for (const slide of SLIDES) {
  test(`the hover highlight slides ${slide.name} over every background and under every text`, async ({ landingPage, page }) => {
    await page.clock.install()
    await landingPage.goto()
    const leaving = slide.from(page)
    const entering = slide.to(page)
    await leaving.hover()
    await expect(glowOf(leaving)).toHaveCSS("opacity", "1")

    const target = await boxOf(entering)

    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + PAUSE_AHEAD_MS)
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2)
    await page.clock.runFor(MID_SLIDE_MS)

    const { content, glow, item } = await layersUnderGlow({ glow: glowOf(entering), leaving })
    expect(content).toBeGreaterThanOrEqual(0)
    expect(content).toBeLessThan(glow)
    expect(glow).toBeLessThan(item)
  })
}

test("mobile menu closes with Escape and after choosing the pricing section", async ({ landingPage, page }) => {
  await page.setViewportSize(PHONE_VIEWPORT)
  await landingPage.goto()
  const menu = page.getByRole("dialog", { exact: true, name: "Menu" })
  await page.getByRole("button", { exact: true, name: "Open menu" }).click()
  await expect(menu).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(menu).toBeHidden()
  await page.getByRole("button", { exact: true, name: "Open menu" }).click()
  await menu.getByRole("link", { exact: true, name: "Pricing" }).click()
  await expect(menu).toBeHidden()
  await expect(page).toHaveURL(new RegExp(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}$`, "u"))
  await expect(page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`)).toBeInViewport()
})

test("back to top appears past half a screen while the visitor scrolls up, keeps out of the way while they read on, and returns smoothly to the page heading", async ({
  landingPage,
  page,
}) => {
  await landingPage.goto()
  const backToTop = page.getByRole("button", { exact: true, name: "Back to top" })
  await expect(backToTop).toBeHidden()

  await test.step("scroll down and up around half a screen", async () => {
    await scrollScreens({ page, screens: 0.25 })
    await expect(backToTop).toBeHidden()
    await scrollScreens({ page, screens: 0.8 })
    await expect(backToTop).toHaveCSS("opacity", "0")
    await expect(backToTop).toHaveCSS("pointer-events", "none")
    await scrollScreens({ page, screens: 0.7 })
    await expect(backToTop).toBeVisible()
    await expect(backToTop).toHaveCSS("opacity", "1")
    await scrollScreens({ page, screens: 0.25 })
    await expect(backToTop).toBeHidden()
  })

  await test.step("press it far down the page, and glide to the heading", async () => {
    await scrollScreens({ page, screens: 3 })
    await expect(backToTop).toHaveCSS("pointer-events", "none")
    await scrollScreens({ page, screens: 2.9 })
    await expect(backToTop).toHaveCSS("opacity", "1")
    await backToTop.click()
    expect(await scrollY(page)).toBeGreaterThan(0)
    await expect.poll(() => scrollY(page)).toBe(0)
    await expect(landingPage.heroHeading()).toBeFocused()
    await expect(landingPage.heroHeading()).toHaveCSS("outline-style", "none")
    await expect(backToTop).toBeHidden()
  })
})

test("back to top stays reachable from the keyboard while it keeps out of the way, and shows itself when focused", async ({
  landingPage,
  page,
}) => {
  await landingPage.goto()
  await scrollScreens({ page, screens: 3 })
  const backToTop = page.getByRole("button", { exact: true, name: "Back to top" })
  await expect(backToTop).toHaveCSS("opacity", "0")

  await backToTop.focus()
  await page.keyboard.press("Shift+Tab")
  await page.keyboard.press("Tab")
  await expect(backToTop).toBeFocused()
  await expect(backToTop).toHaveCSS("opacity", "1")
  await page.keyboard.press("Enter")
  await expect.poll(() => scrollY(page)).toBe(0)
  await expect(landingPage.heroHeading()).toBeFocused()
})

test("back to top jumps straight to the top for reduced motion", async ({ landingPage, page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await landingPage.goto()
  const backToTop = page.getByRole("button", { exact: true, name: "Back to top" })
  await scrollScreens({ page, screens: 3 })
  await expect(backToTop).toHaveCSS("pointer-events", "none")
  await scrollScreens({ page, screens: 2.9 })
  await expect(backToTop).toHaveCSS("opacity", "1")

  await backToTop.click()
  expect(await scrollY(page)).toBe(0)
})

test("the logo on the landing page scrolls back to the top and drops the section hash", async ({ landingPage, page }) => {
  await landingPage.goto()
  const logo = landingPage.navigation().getByRole("link", { exact: true, name: "SaaSy Land" })

  await scrollScreens({ page, screens: 3 })
  await logo.click()
  await expect.poll(() => scrollY(page)).toBe(0)
  await expect(page).toHaveURL("/")

  await landingPage.navigation().getByRole("link", { exact: true, name: "Pricing" }).click()
  await expect(page).toHaveURL(/#pricing$/u)
  await expect.poll(() => hasScrolledAndStopped(page)).toBe(true)
  const entries = await page.evaluate(() => history.length)
  await logo.click()
  await expect.poll(() => scrollY(page)).toBe(0)
  await expect(page).toHaveURL("/")
  expect(await page.evaluate(() => history.length)).toBe(entries)
})
