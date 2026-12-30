import { AxeBuilder } from "@axe-core/playwright"
import { type Page, expect } from "@playwright/test"

import { THEME } from "~/src/modules/_core/constants/theme"

import { waitForAnimations } from "~/e2e/fixtures/animations"

const WCAG_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]

export const COLOR_SCHEMES = [THEME.NAME.LIGHT, THEME.NAME.DARK] as const

const WAITING_FOR_VIEWPORT = "[data-reveal=hidden]"

const revealWholePage = async (page: Page): Promise<void> => {
  await page.evaluate(async (waiting) => {
    const nextFrame = async (): Promise<void> => {
      const frame = Promise.withResolvers<void>()
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          frame.resolve()
        })
      })
      await frame.promise
    }
    const visited = new Set<Element>()
    const visitWaiting = async (): Promise<void> => {
      const element = [...document.querySelectorAll(waiting)].find((candidate) => !visited.has(candidate))
      if (element) {
        visited.add(element)
        element.scrollIntoView({ behavior: "instant", block: "center" })
        await nextFrame()
        await visitWaiting()
      }
    }
    await nextFrame()
    await visitWaiting()
    window.scrollTo({ behavior: "instant", top: document.documentElement.scrollHeight })
    await nextFrame()
  }, WAITING_FOR_VIEWPORT)
}

export const accessibilityViolations = async (page: Page): Promise<string[]> => {
  await revealWholePage(page)
  await waitForAnimations(page)
  const { violations } = await new AxeBuilder({ page }).withTags(WCAG_TAGS).analyze()

  return violations.map(
    ({ help, id, impact, nodes }) => `${id} (${impact ?? "unknown"}): ${help} at ${nodes.map(({ target }) => target.join(" ")).join(", ")}`,
  )
}

export const expectAccessibleInEveryColorScheme = async (page: Page): Promise<void> => {
  for (const colorScheme of COLOR_SCHEMES) {
    await page.emulateMedia({ colorScheme })
    expect(await accessibilityViolations(page), colorScheme).toStrictEqual([])
  }
}
