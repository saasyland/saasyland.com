import type { Locator, Page } from "@playwright/test"
import { CHOICE, DEPLOYMENT, ORM, STACK_CHOICES, STACK_EXTRAS, stackArguments, stackZodSchemas } from "@saasyland/stack"
import { createTranslator } from "use-intl"

import { CLI_EXEC } from "~/src/data/cli"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import landing from "~/messages/en-US/pages.landing.json" with { type: "json" }
import choices from "~/messages/en-US/stack.json" with { type: "json" }
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { expect, test } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { PHONE_VIEWPORT } from "~/e2e/data/viewports"

const { coming } = landing.cli

const PRESS_MS = 120
const EDGE_INSET_PX = 1
const HYDRATION_CPU_SLOWDOWN = 4
const PHONES = [
  { height: 780, width: 360 },
  PHONE_VIEWPORT,
] as const

interface Box {
  readonly height: number
  readonly width: number
  readonly x: number
  readonly y: number
}

const PRESS_POINTS = [
  { name: "centre", point: ({ height, width, x, y }: Box) => ({ x: x + width / 2, y: y + height / 2 }) },
  { name: "left edge", point: ({ height, x, y }: Box) => ({ x: x + EDGE_INSET_PX, y: y + height / 2 }) },
  { name: "right edge", point: ({ height, width, x, y }: Box) => ({ x: x + width - EDGE_INSET_PX, y: y + height / 2 }) },
] as const

type PressPoint = (typeof PRESS_POINTS)[number]["point"]

const configurator = (page: Page): Locator => page.locator(`#${MARKETING_SECTION_IDS.CLI}`)

const question = ({ label, page }: { readonly label: string; readonly page: Page }): Locator => configurator(page).getByRole("radiogroup", { name: label, exact: true })

const extras = (page: Page): Locator => configurator(page).getByRole("toolbar", { name: choices.extras.label, exact: true })

const command = (page: Page): Locator => configurator(page).locator("code").filter({ hasText: "$" }).first()

const rowsOf = async (options: Locator): Promise<number> =>
  new Set(await options.evaluateAll((radios) => radios.map((radio) => Math.round(radio.getBoundingClientRect().top)))).size

const optionBoxes = async (page: Page): Promise<string[]> =>
  configurator(page)
    .locator("dl button")
    .evaluateAll((options) =>
      options.map((option) => {
        const { height, width, x, y } = option.getBoundingClientRect()
        return `${option.textContent} ${String(x)},${String(y + window.scrollY)} ${String(width)}x${String(height)}`
      }),
    )

const press = async ({ option, page, point }: { readonly option: Locator; readonly page: Page; readonly point: PressPoint }): Promise<void> => {
  await option.evaluate((element) => {
    element.scrollIntoView({ behavior: "instant", block: "center" })
  })
  const box = await option.boundingBox()
  if (!box) {
    throw new Error("The option is not rendered")
  }
  const { x, y } = point(box)
  await page.mouse.click(x, y, { delay: PRESS_MS })
}

for (const { name, point } of PRESS_POINTS) {
  test(`every available option answers one press at its ${name}, and no press moves any option`, async ({ landingPage, page }) => {
    await landingPage.goto()

    for (const choice of STACK_CHOICES) {
      const options = question({ page, label: choices[choice.id].label }).getByRole("radio")
      await expect(options).toHaveCount(choice.options.length)
      for (const [index, { id }] of choice.options.entries()) {
        const flag = stackArguments(stackZodSchemas.flags.out.parse({ [choice.id]: id })).join(" ")
        const option = options.nth(index)
        if (await option.isEnabled()) {
          const before = await optionBoxes(page)
          await press({ page, option, point })
          expect(await option.getAttribute("aria-checked")).toBe("true")
          await expect(command(page)).toContainText(flag)
          expect(await optionBoxes(page)).toStrictEqual(before)
        }
      }
    }

    for (const [index, { id }] of STACK_EXTRAS.entries()) {
      const flag = stackArguments({ extras: [id] }).join(" ")
      const option = extras(page).getByRole("button").nth(index)
      if (await option.isEnabled()) {
        const before = await optionBoxes(page)
        await press({ page, option, point })
        expect(await option.getAttribute("aria-pressed")).toBe("true")
        await expect(command(page)).toContainText(flag)
        expect(await optionBoxes(page)).toStrictEqual(before)
      }
    }
  })
}

test("pressing an option the templates do not generate yet changes nothing, and every reader hears it is disabled and why", async ({
  landingPage,
  page,
}) => {
  await landingPage.goto()
  const library = question({ page, label: choices.library.label })
  const framework = question({ page, label: choices.framework.label })
  const angular = library.getByRole("radio", { name: choices.library.options.angular, exact: true })
  const next = framework.getByRole("radio", { name: choices.framework.options.next, exact: true })
  const analog = framework.getByRole("radio", { name: choices.framework.options.analog, exact: true })
  const vercel = question({ page, label: choices.deployment.label }).getByRole("radio", { name: choices.deployment.options.vercel, exact: true })
  const builder = extras(page).getByRole("button", { name: choices.extras.options["page-builder"], exact: true })
  await expect(command(page)).toContainText("--library react")
  await expect(command(page)).toContainText("--billing polar")
  const before = await command(page).textContent()
  const boxes = await optionBoxes(page)

  for (const option of [angular, next, vercel, builder]) {
    await press({ page, option, point: PRESS_POINTS[0].point })
    await expect(option).toBeDisabled()
    await expect(option).toHaveAccessibleDescription(coming)
  }
  await press({ page, option: analog, point: PRESS_POINTS[0].point })
  await expect(analog).toBeDisabled()
  await expect(analog).toHaveAccessibleDescription(`${coming} ${choices.framework.note}`)
  await expect(library).toMatchAriaSnapshot(`
    - radiogroup "${choices.library.label}":
      - radio "${choices.library.options.react}" [checked]
      - radio "${choices.library.options.angular}" [disabled]
      - radio "${choices.library.options.vue}" [disabled]
      - radio "${choices.library.options.svelte}" [disabled]
      - radio "${choices.library.options.solid}" [disabled]
  `)
  await expect(framework).toMatchAriaSnapshot(`
    - radiogroup "${choices.framework.label}":
      - group "${choices.library.options.react}":
        - radio "${choices.framework.options.tanstack}" [checked]
        - radio "${choices.framework.options.next}" [disabled]
        - radio "${choices.framework.options["react-router"]}" [disabled]
      - group "${choices.library.options.angular}":
        - radio "${choices.framework.options.analog}" [disabled]
        - radio "${choices.framework.options["angular-ssr"]}" [disabled]
      - group "${choices.library.options.vue}":
        - radio "${choices.framework.options.nuxt}" [disabled]
      - group "${choices.library.options.svelte}":
        - radio "${choices.framework.options.sveltekit}" [disabled]
      - group "${choices.library.options.solid}":
        - radio "${choices.framework.options["solid-start"]}" [disabled]
        - text: ${landing.cli.shared.replace("{option}", choices.framework.options.tanstack)}
  `)
  await expect(builder).toHaveAttribute("aria-pressed", "false")
  await expect(command(page)).toHaveText(before ?? "")
  expect(await optionBoxes(page)).toStrictEqual(boxes)
  await expect(configurator(page).getByText(coming, { exact: true })).toBeVisible()

  await framework.getByRole("radio", { name: choices.framework.options.tanstack, exact: true }).focus()
  await page.keyboard.press("ArrowRight")
  await page.keyboard.press("Space")
  await expect(framework.getByRole("radio", { name: choices.framework.options.tanstack, exact: true })).toBeFocused()
  await expect(next).not.toBeChecked()
  await expect(command(page)).toHaveText(before ?? "")
})

test("an answer the templates do not generate with the chosen answers yet stays in place, disabled, and names the answer it waits for", async ({
  landingPage,
  page,
}) => {
  await landingPage.goto()
  const self = question({ page, label: choices.deployment.label }).getByRole("radio", { name: choices.deployment.options.self, exact: true })
  const prisma = question({ page, label: choices.orm.label }).getByRole("radio", { name: choices.orm.options.prisma, exact: true })
  const t = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: { cli: landing.cli, stack: choices } })
  const prismaWithSelf = t("cli.arriving", {
    answers: t("stack.phrases.name", { label: choices[CHOICE.DEPLOYMENT].options[DEPLOYMENT.SELF], option: DEPLOYMENT.SELF }),
    option: t("stack.phrases.name", { label: choices[CHOICE.ORM].options[ORM.PRISMA], option: ORM.PRISMA }),
  })
  await expect(configurator(page).getByText(prismaWithSelf, { exact: true })).toBeVisible()
  await expect(prisma).toBeEnabled()
  const boxes = await optionBoxes(page)

  await press({ page, option: self, point: PRESS_POINTS[0].point })
  await expect(command(page)).toContainText("--deploy self")
  await expect(prisma).toBeDisabled()
  await expect(prisma).toHaveAccessibleDescription(prismaWithSelf)
  expect(await optionBoxes(page)).toStrictEqual(boxes)
  const before = await command(page).textContent()

  await press({ page, option: prisma, point: PRESS_POINTS[0].point })
  await expect(prisma).not.toBeChecked()
  await expect(command(page)).toHaveText(before ?? "")
})

test("the arrow keys move within a question, Space and Enter answer it, and Tab moves to the next question", async ({ landingPage, page }) => {
  await landingPage.goto()
  const betterAuth = question({ page, label: choices.auth.label }).getByRole("radio", { name: choices.auth.options["better-auth"], exact: true })
  const noAuth = question({ page, label: choices.auth.label }).getByRole("radio", { name: choices.auth.options.none, exact: true })
  const resend = question({ page, label: choices.email.label }).getByRole("radio", { name: choices.email.options.resend, exact: true })

  await betterAuth.focus()
  await page.keyboard.press("ArrowRight")
  await expect(noAuth).toBeFocused()
  await expect(betterAuth).toBeChecked()
  await page.keyboard.press("Space")
  await expect(noAuth).toBeChecked()
  await expect(command(page)).toContainText("--no-auth")

  await page.keyboard.press("ArrowLeft")
  await expect(betterAuth).toBeFocused()
  await page.keyboard.press("Enter")
  await expect(betterAuth).toBeChecked()
  await expect(command(page)).toContainText("--auth better-auth")

  await page.keyboard.press("Tab")
  await expect(resend).toBeFocused()
  await page.keyboard.press("Shift+Tab")
  await expect(betterAuth).toBeFocused()
})

test("an option that is coming and that another answer rules out stays in place, disabled, and names both reasons to every reader", async ({
  landingPage,
  page,
}) => {
  await landingPage.goto()
  const bun = question({ page, label: choices.runtime.label }).getByRole("radio", { name: choices.runtime.options.bun, exact: true })
  const deno = question({ page, label: choices.runtime.label }).getByRole("radio", { name: choices.runtime.options.deno, exact: true })

  await expect(bun).toBeDisabled()
  await expect(bun).toHaveAccessibleDescription(`${coming} ${choices.runtime.note}`)
  await expect(deno).toBeDisabled()
  await expect(deno).toHaveAccessibleDescription(`${coming} ${choices.runtime.note}`)
  await expect(configurator(page).getByText(choices.runtime.note, { exact: true })).toBeVisible()
  await expect(configurator(page).getByText(coming, { exact: true })).toBeVisible()
})

test("an option answers the first press right after the landing page hydrates", async ({ appPage, browserName, page }) => {
  if (browserName === "chromium") {
    const devtools = await page.context().newCDPSession(page)
    await devtools.send("Emulation.setCPUThrottlingRate", { rate: HYDRATION_CPU_SLOWDOWN })
  }
  await page.goto("/", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  const noAuth = question({ page, label: choices.auth.label }).getByRole("radio", { name: choices.auth.options.none, exact: true })
  await appPage.waitForHydration(configurator(page).locator("dl").first())

  await press({ page, option: noAuth, point: PRESS_POINTS[0].point })
  expect(await noAuth.getAttribute("aria-checked")).toBe("true")
  await expect(command(page)).toContainText("--no-auth")
})

test("the command, the output and the clipboard follow every answer", async ({ landingPage, page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          document.documentElement.dataset["copiedCommand"] = value
        },
      },
    })
  })
  await landingPage.goto()
  const cli = configurator(page)
  await expect(command(page)).toContainText("--provider d1")
  await expect(question({ page, label: choices.provider.label }).getByRole("radio", { name: choices.provider.options.d1, exact: true })).toBeChecked()

  await cli.getByRole("radio", { name: "npm", exact: true }).click()
  await expect(command(page)).toContainText(CLI_EXEC)
  await expect(command(page)).toContainText("--billing polar")
  await expect(command(page)).not.toContainText("--api")
  await question({ page, label: choices.auth.label }).getByRole("radio", { name: choices.auth.options.none, exact: true }).click()
  await expect(command(page)).toContainText("--no-auth")
  await expect(command(page)).not.toContainText("--auth better-auth")

  await cli.getByRole("button", { name: landing.cli.copy, exact: true }).click()
  await expect(cli.getByRole("button", { name: landing.cli.copied, exact: true })).toBeVisible()
  const copied = await page.locator("html").getAttribute("data-copied-command")
  expect(copied).toContain(CLI_EXEC)
  expect(copied).toContain("--provider d1")
  expect(copied).toContain("--no-auth")
  expect(copied).toContain("--no-billing")
  expect(copied).not.toContain("--with")
  expect(copied).not.toContain("--api")
  await expect(cli.getByRole("button", { name: landing.cli.copy, exact: true })).toBeVisible()
})

for (const colorScheme of COLOR_SCHEMES) {
  test(`the configurator with disabled options meets WCAG 2.2 AA in the ${colorScheme} theme`, async ({ landingPage, page }) => {
    await page.emulateMedia({ colorScheme })
    await landingPage.goto()
    await question({ page, label: choices.auth.label }).getByRole("radio", { name: choices.auth.options.none, exact: true }).click()

    expect(await accessibilityViolations(page)).toEqual([])
  })
}

for (const phone of PHONES) {
  test.describe(`the configurator on a ${String(phone.width)} px phone`, () => {
    test.use({ viewport: phone })

    test("lays the UI library options out on one row, and the frameworks of each library on one row", async ({ landingPage, page }) => {
      await landingPage.goto()
      const libraries = question({ page, label: choices.library.label }).getByRole("radio")
      const groups = question({ page, label: choices.framework.label }).getByRole("group")

      await expect(libraries).toHaveCount(Object.keys(choices.library.options).length)
      expect(await rowsOf(libraries)).toBe(1)
      await expect(groups).toHaveCount(Object.keys(choices.library.options).length)
      for (const group of await groups.all()) {
        expect(await rowsOf(group.getByRole("radio"))).toBe(1)
      }
    })
  })
}
