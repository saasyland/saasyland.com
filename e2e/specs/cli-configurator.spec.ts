import type { Locator, Page } from "@playwright/test"
import {
  CHOICE,
  CHOICE_GROUP,
  DEPLOYMENT,
  ORM,
  STACK_CHOICES,
  STACK_EXTRAS,
  type Stack,
  isOptionLegal,
  optionCoverage,
  stackArguments,
  stackZodSchemas,
} from "@saasyland/stack"
import assert from "node:assert/strict"
import { createTranslator } from "use-intl"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { resolveCliAnswers } from "~/src/lib/cli/cli"

import { PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { boxOf } from "~/e2e/fixtures/box"
import { CHROMIUM_TAG, slowDownCpu } from "~/e2e/fixtures/chromium"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { expect, test } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import landing from "~/messages/en-US/pages.landing.json" with { type: "json" }
import choices from "~/messages/en-US/stack.json" with { type: "json" }

const { coming } = landing.cli

const PRESS_MS = 120
const EDGE_INSET_PX = 1
const PHONES = [{ height: 780, width: 360 }, PHONE_VIEWPORT] as const

interface Box {
  readonly height: number
  readonly width: number
  readonly x: number
  readonly y: number
}

type PressPoint = (box: Box) => Pick<Box, "x" | "y">

const centre: PressPoint = ({ height, width, x, y }) => ({ x: x + width / 2, y: y + height / 2 })

const PRESS_POINTS: readonly { readonly name: string; readonly point: PressPoint }[] = [
  { name: "centre", point: centre },
  { name: "left edge", point: ({ height, x, y }) => ({ x: x + EDGE_INSET_PX, y: y + height / 2 }) },
  { name: "right edge", point: ({ height, width, x, y }) => ({ x: x + width - EDGE_INSET_PX, y: y + height / 2 }) },
]

const configurator = (page: Page): Locator => page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.CLI}`)

const question = ({ label, page }: { readonly label: string; readonly page: Page }): Locator =>
  configurator(page).getByRole("radiogroup", { exact: true, name: label })

const answer = ({ label, option, page }: { readonly label: string; readonly option: string; readonly page: Page }): Locator =>
  question({ label, page }).getByRole("radio", { exact: true, name: option })

const extras = (page: Page): Locator => configurator(page).getByRole("toolbar", { exact: true, name: choices.extras.label })

const command = (page: Page): Locator => configurator(page).locator("code").filter({ hasText: "$" }).first()

const rowsOf = async (options: Locator): Promise<number> =>
  new Set(await options.evaluateAll((radios) => radios.map((radio) => Math.round(radio.getBoundingClientRect().top)))).size

const optionBoxes = (page: Page): Promise<string[]> =>
  configurator(page)
    .locator("dl button")
    .evaluateAll((options) =>
      options.map((option) => {
        const { height, width, x, y } = option.getBoundingClientRect()

        return `${option.textContent} ${x},${y + window.scrollY} ${width}x${height}`
      }),
    )

const press = async ({
  option,
  page,
  point = centre,
}: {
  readonly option: Locator
  readonly page: Page
  readonly point?: PressPoint
}): Promise<void> => {
  await option.evaluate((element) => {
    element.scrollIntoView({ behavior: "instant", block: "center" })
  })

  const { x, y } = point(await boxOf(option))
  await page.mouse.click(x, y, { delay: PRESS_MS })
}

const expectAnsweredInPlace = async ({
  flag,
  option,
  page,
  point,
  state,
}: {
  readonly flag: string
  readonly option: Locator
  readonly page: Page
  readonly point: PressPoint
  readonly state: "aria-checked" | "aria-pressed"
}): Promise<void> => {
  const before = await optionBoxes(page)
  await press({ option, page, point })
  await expect(option).toHaveAttribute(state, "true")
  await expect(command(page)).toContainText(flag)
  expect(await optionBoxes(page)).toStrictEqual(before)
}

const pressGeneratedOptions = async ({
  answers,
  buttons,
  choiceId,
  flagOf,
  options,
  page,
  point,
  state,
}: Pick<Parameters<typeof expectAnsweredInPlace>[0], "page" | "point" | "state"> & {
  readonly answers: Stack["partialAnswers"]
  readonly buttons: Locator
  readonly choiceId: string
  readonly flagOf: (id: string) => string
  readonly options: readonly Stack["option"][]
}): Promise<string[]> => {
  await expect(buttons).toHaveCount(options.length)
  const states = options.map((option, index) => ({
    enabled: isOptionLegal(option, answers) && optionCoverage(CLI.TEMPLATE_SUPPORT, answers, [choiceId, option.id]).generated,
    id: option.id,
    option: buttons.nth(index),
  }))
  for (const { enabled, option } of states) {
    await expect(option).toBeEnabled({ enabled })
  }

  const generated = states.filter(({ enabled }) => enabled)
  for (const { id, option } of generated) {
    await expectAnsweredInPlace({ flag: flagOf(id), option, page, point, state })
  }

  return generated.map(({ id }) => id)
}

for (const { name, point } of PRESS_POINTS) {
  test(`every option the templates generate answers one press at its ${name}, every other one is disabled, and no press moves any option`, async ({
    landingPage,
    page,
  }) => {
    await landingPage.goto()
    const pressed: Record<string, string> = {}
    const answersSoFar = () => resolveCliAnswers({ selection: pressed, supported: CLI.TEMPLATE_SUPPORT.choices })

    const pressedExtras = await pressGeneratedOptions({
      answers: answersSoFar(),
      buttons: extras(page).getByRole("button"),
      choiceId: CHOICE_GROUP.EXTRAS,
      flagOf: (id) => stackArguments(stackZodSchemas.flags.out.parse({ [CHOICE_GROUP.EXTRAS]: [id] })).join(" "),
      options: STACK_EXTRAS,
      page,
      point,
      state: "aria-pressed",
    })
    expect(pressedExtras).toStrictEqual(CLI.TEMPLATE_SUPPORT.extras)

    for (const choice of STACK_CHOICES) {
      const pressedOptions = await pressGeneratedOptions({
        answers: answersSoFar(),
        buttons: question({ label: choices[choice.id].label, page }).getByRole("radio"),
        choiceId: choice.id,
        flagOf: (id) => stackArguments(stackZodSchemas.flags.out.parse({ [choice.id]: id })).join(" "),
        options: choice.options,
        page,
        point,
        state: "aria-checked",
      })
      const [answered] = pressedOptions.toReversed()
      assert.ok(answered, `No option of ${choice.id} is generated`)
      pressed[choice.id] = answered
    }
  })
}

test("pressing an option the templates do not generate yet changes nothing, and every reader hears it is disabled and why", async ({
  landingPage,
  page,
}) => {
  await landingPage.goto()
  const framework = question({ label: choices.framework.label, page })
  const tanstack = answer({ label: choices.framework.label, option: choices.framework.options.tanstack, page })
  const next = answer({ label: choices.framework.label, option: choices.framework.options.next, page })
  const builder = extras(page).getByRole("button", { exact: true, name: choices.extras.options["page-builder"] })
  await expect(command(page)).toContainText("--library react")
  await expect(command(page)).toContainText("--billing polar")
  const before = (await command(page).textContent()) ?? ""
  const boxes = await optionBoxes(page)

  await test.step("press options that are coming, each of which says so", async () => {
    const angular = answer({ label: choices.library.label, option: choices.library.options.angular, page })
    const vercel = answer({ label: choices.deployment.label, option: choices.deployment.options.vercel, page })
    for (const option of [angular, next, vercel, builder]) {
      await press({ option, page })
      await expect(option).toBeDisabled()
      await expect(option).toHaveAccessibleDescription(coming)
    }

    const analog = answer({ label: choices.framework.label, option: choices.framework.options.analog, page })
    await press({ option: analog, page })
    await expect(analog).toBeDisabled()
    await expect(analog).toHaveAccessibleDescription(`${coming} ${choices.framework.note}`)
  })

  await test.step("the answers, the command and the place of every option are as before", async () => {
    await expect(question({ label: choices.library.label, page })).toMatchAriaSnapshot(`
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
    await expect(command(page)).toHaveText(before)
    expect(await optionBoxes(page)).toStrictEqual(boxes)
    await expect(configurator(page).getByText(coming, { exact: true })).toBeVisible()
  })

  await test.step("the arrow keys and Space do not reach a disabled option either", async () => {
    await tanstack.focus()
    await page.keyboard.press("ArrowRight")
    await page.keyboard.press("Space")
    await expect(tanstack).toBeFocused()
    await expect(next).not.toBeChecked()
    await expect(command(page)).toHaveText(before)
  })
})

test("an answer the templates do not generate with the chosen answers yet stays in place, disabled, and names the answer it waits for", async ({
  landingPage,
  page,
}) => {
  await landingPage.goto()
  const self = question({ label: choices.deployment.label, page }).getByRole("radio", {
    exact: true,
    name: choices.deployment.options.self,
  })
  const prisma = question({ label: choices.orm.label, page }).getByRole("radio", { exact: true, name: choices.orm.options.prisma })
  const t = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: { cli: landing.cli, stack: choices } })
  const prismaWithSelf = t("cli.arriving", {
    answers: t("stack.phrases.name", { label: choices[CHOICE.DEPLOYMENT].options[DEPLOYMENT.SELF], option: DEPLOYMENT.SELF }),
    option: t("stack.phrases.name", { label: choices[CHOICE.ORM].options[ORM.PRISMA], option: ORM.PRISMA }),
  })
  await expect(configurator(page).getByText(prismaWithSelf, { exact: true })).toBeVisible()
  await expect(prisma).toBeEnabled()
  const boxes = await optionBoxes(page)

  await press({ option: self, page })
  await expect(command(page)).toContainText("--deploy self")
  await expect(prisma).toBeDisabled()
  await expect(prisma).toHaveAccessibleDescription(prismaWithSelf)
  expect(await optionBoxes(page)).toStrictEqual(boxes)
  const before = await command(page).textContent()

  await press({ option: prisma, page })
  await expect(prisma).not.toBeChecked()
  await expect(command(page)).toHaveText(before ?? "")
})

test("the arrow keys move within a question, Space and Enter answer it, and Tab moves to the next question", async ({
  landingPage,
  page,
}) => {
  await landingPage.goto()
  const betterAuth = question({ label: choices.auth.label, page }).getByRole("radio", {
    exact: true,
    name: choices.auth.options["better-auth"],
  })
  const noAuth = question({ label: choices.auth.label, page }).getByRole("radio", { exact: true, name: choices.auth.options.none })
  const resend = question({ label: choices.email.label, page }).getByRole("radio", { exact: true, name: choices.email.options.resend })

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
  const bun = question({ label: choices.runtime.label, page }).getByRole("radio", { exact: true, name: choices.runtime.options.bun })
  const deno = question({ label: choices.runtime.label, page }).getByRole("radio", { exact: true, name: choices.runtime.options.deno })

  await expect(bun).toBeDisabled()
  await expect(bun).toHaveAccessibleDescription(`${coming} ${choices.runtime.note}`)
  await expect(deno).toBeDisabled()
  await expect(deno).toHaveAccessibleDescription(`${coming} ${choices.runtime.note}`)
  await expect(configurator(page).getByText(choices.runtime.note, { exact: true })).toBeVisible()
  await expect(configurator(page).getByText(coming, { exact: true })).toBeVisible()
})

const expectFirstPressAnswered = async (page: Page): Promise<void> => {
  await page.goto("/", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  const noAuth = question({ label: choices.auth.label, page }).getByRole("radio", { exact: true, name: choices.auth.options.none })
  await waitForHydration(configurator(page).locator("dl").first())

  await press({ option: noAuth, page })
  await expect(noAuth).toHaveAttribute("aria-checked", "true")
  await expect(command(page)).toContainText("--no-auth")
}

test("an option answers the first press right after the landing page hydrates", async ({ page }) => {
  await expectFirstPressAnswered(page)
})

test(
  "an option answers the first press right after the landing page hydrates on a slow processor",
  { tag: CHROMIUM_TAG },
  async ({ page }) => {
    await slowDownCpu(page)
    await expectFirstPressAnswered(page)
  },
)

test("the command, the output and the clipboard follow every answer", async ({ landingPage, page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (value: string) => {
          document.documentElement.dataset["copiedCommand"] = value
        },
      },
    })
  })
  await landingPage.goto()
  const cli = configurator(page)
  await expect(command(page)).toContainText("--provider d1")
  await expect(answer({ label: choices.provider.label, option: choices.provider.options.d1, page })).toBeChecked()

  await test.step("choose npm and no sign-in, and the command follows", async () => {
    await cli.getByRole("radio", { exact: true, name: "npm" }).click()
    await expect(command(page)).toContainText(CLI.RELEASE.EXEC)
    await expect(command(page)).toContainText("--billing polar")
    await expect(command(page)).not.toContainText("--api")
    await answer({ label: choices.auth.label, option: choices.auth.options.none, page }).click()
    await expect(command(page)).toContainText("--no-auth")
    await expect(command(page)).not.toContainText("--auth better-auth")
  })

  await test.step("copy the command with those answers", async () => {
    await cli.getByRole("button", { exact: true, name: landing.cli.copy }).click()
    await expect(cli.getByRole("button", { exact: true, name: landing.cli.copied })).toBeVisible()
    const copied = await page.locator("html").getAttribute("data-copied-command")
    for (const written of [CLI.RELEASE.EXEC, "--provider d1", "--no-auth", "--no-billing"]) {
      expect(copied).toContain(written)
    }

    for (const leftOut of ["--with", "--api"]) {
      expect(copied).not.toContain(leftOut)
    }

    await expect(cli.getByRole("button", { exact: true, name: landing.cli.copy })).toBeVisible()
  })
})

for (const colorScheme of COLOR_SCHEMES) {
  test(`the configurator with disabled options meets WCAG 2.2 AA in the ${colorScheme} theme`, async ({ landingPage, page }) => {
    await page.emulateMedia({ colorScheme })
    await landingPage.goto()
    await question({ label: choices.auth.label, page }).getByRole("radio", { exact: true, name: choices.auth.options.none }).click()

    expect(await accessibilityViolations(page)).toStrictEqual([])
  })
}

for (const phone of PHONES) {
  test.describe(`the configurator on a ${phone.width} px phone`, () => {
    test.use({ viewport: phone })

    test("lays the UI library options out on one row, and the frameworks of each library on one row", async ({ landingPage, page }) => {
      await landingPage.goto()
      const libraries = question({ label: choices.library.label, page }).getByRole("radio")
      const groups = question({ label: choices.framework.label, page }).getByRole("group")

      await expect(libraries).toHaveCount(Object.keys(choices.library.options).length)
      expect(await rowsOf(libraries)).toBe(1)
      await expect(groups).toHaveCount(Object.keys(choices.library.options).length)
      for (const group of await groups.all()) {
        expect(await rowsOf(group.getByRole("radio"))).toBe(1)
      }
    })
  })
}
