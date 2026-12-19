import type { Locator, Page } from "@playwright/test"
import { globSync, readFileSync } from "node:fs"

import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { VISUAL_COUNTS, VISUAL_COUNT_PLACEHOLDER, type VisualLocale, type VisualViewport } from "~/e2e/data/visual"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage } from "~/e2e/pages/base-page"
import { expect } from "~/e2e/fixtures/test"

interface Visit {
  readonly locale: VisualLocale
  readonly path: string
  readonly viewport: VisualViewport
}

const loadEveryImage = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    const images = [...document.images]
    for (const image of images) {
      image.loading = "eager"
    }
    await Promise.all(images.map(async (image) => image.decode()))
    await document.fonts.ready
  })
}

export const openForScreenshots = async ({ page, visit: { locale, path, viewport } }: { readonly page: Page; readonly visit: Visit }): Promise<void> => {
  const app = new BasePage(page)
  await page.setViewportSize(viewport)
  await page.goto(localizePathname({ locale, pathname: path }), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await app.waitForAppReady()
  await app.waitForHydration(page.getByRole("main"))
  await loadEveryImage(page)
}

const ARGUMENT = /\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/gu
const ARGUMENT_PARTS = /^\{\s*(?<name>\w+)\s*(?:,\s*(?<kind>\w+)\s*(?:,(?<rest>[\s\S]*))?)?\}$/u
const BRANCH = /(?:=\d+|\w+)\s*\{(?<text>[^{}]*)\}/gu
const TAG = /<\/?[\w-]+>/gu
const WHITESPACE = /\s+/gu
const REGEXP_SYNTAX = /[$()*+.?[\\\]^{|}]/gu
const COUNTED_ARGUMENT = new RegExp(`\\{(?:${VISUAL_COUNTS.join("|")})\\s*,`, "u")
const NUMBER_PATTERN = String.raw`\d[\d.,\s]*`
const ANY_PATTERN = String.raw`[\s\S]*?`
const NUMBER_KINDS: ReadonlySet<string> = new Set(["number"])
const BRANCH_KINDS: ReadonlySet<string> = new Set(["plural", "select", "selectordinal"])

const literalPattern = (text: string): string => text.replaceAll(TAG, "").replaceAll(REGEXP_SYNTAX, String.raw`\$&`).replaceAll(WHITESPACE, String.raw`\s+`)

const argumentPattern = (argument: string): string => {
  const { kind = "", rest = "" } = ARGUMENT_PARTS.exec(argument)?.groups ?? {}
  if (NUMBER_KINDS.has(kind)) {
    return NUMBER_PATTERN
  }
  if (!BRANCH_KINDS.has(kind)) {
    return ANY_PATTERN
  }
  const branches = [...rest.matchAll(BRANCH)].map(({ groups }) => literalPattern(groups?.["text"] ?? "").replaceAll("#", NUMBER_PATTERN))

  return `(?:${branches.join("|")})`
}

const messagePattern = (message: string): string => {
  const literals = message.split(ARGUMENT).map((literal) => literalPattern(literal))
  const argumentPatterns = [...message.matchAll(ARGUMENT)].map(([argument]) => argumentPattern(argument))

  return `^\\s*${literals.map((literal, index) => `${literal}${argumentPatterns[index] ?? ""}`).join("")}\\s*$`
}

const BARE_NUMBER = messagePattern("{count, number}")

const messagesOf = (value: unknown): string[] => {
  if (typeof value === "string") {
    return [value]
  }
  if (typeof value === "object" && value !== null) {
    return Object.values(value).flatMap((child) => messagesOf(child))
  }
  return []
}

const countedPatterns = (locale: VisualLocale): string[] =>
  globSync(`messages/${locale}/pages.landing*.json`)
    .map((file): unknown => JSON.parse(readFileSync(file, "utf8")))
    .flatMap((messages) => messagesOf(messages))
    .filter((message) => COUNTED_ARGUMENT.test(message))
    .map((message) => messagePattern(message))
    .filter((pattern) => pattern !== BARE_NUMBER)

export const sectionWith = ({ content, page }: { readonly content: Locator; readonly page: Page }): Locator => page.locator("section").filter({ has: content })

export const fixCounts = async ({ elements = [], locale, page }: { readonly elements?: readonly Locator[]; readonly locale: VisualLocale; readonly page: Page }): Promise<void> => {
  await page.waitForLoadState("networkidle")
  await page.evaluate(
    ({ patterns, placeholder }) => {
      const expressions = patterns.map((pattern) => new RegExp(pattern, "u"))
      const replaceCounts = (): void => {
        const counted = [...document.body.querySelectorAll("*")].filter((element) =>
          expressions.some((expression) => expression.test(element.textContent ?? "")),
        )
        for (const element of counted.filter((element) => !counted.some((other) => other !== element && element.contains(other)))) {
          element.textContent = placeholder
        }
      }
      replaceCounts()
      new MutationObserver(replaceCounts).observe(document.body, { characterData: true, childList: true, subtree: true })
    },
    { patterns: countedPatterns(locale), placeholder: VISUAL_COUNT_PLACEHOLDER },
  )
  for (const element of elements) {
    await element.evaluate((node, placeholder) => {
      node.textContent = placeholder
    }, VISUAL_COUNT_PLACEHOLDER)
  }
}

const placeOnWholePixel = async (region: Locator): Promise<number> =>
  region.evaluate((element) => {
    const pageTop = (): number => element.getBoundingClientRect().top + window.scrollY
    const fraction = pageTop() - Math.floor(pageTop())
    element.style.marginTop = `${String(Number.parseFloat(getComputedStyle(element).marginTop) - fraction)}px`

    return pageTop()
  })

export const expectRegion = async ({ mask = [], name, page, region }: { readonly mask?: readonly Locator[]; readonly name: string; readonly page: Page; readonly region: Locator }): Promise<void> => {
  await expect(region).toBeVisible()
  const top = await placeOnWholePixel(region)
  if (!Number.isInteger(top)) {
    throw new Error(`${name} starts at ${String(top)} px, and its margin cannot move it onto a whole pixel`)
  }
  const clip = await region.boundingBox()
  if (clip === null) {
    throw new Error(`${name} has no box on the page`)
  }
  await expect.soft(page).toHaveScreenshot(name, { clip, fullPage: true, mask: [...mask] })
}

export const expectScreen = async ({ name, page, stylePath = [] }: { readonly name: string; readonly page: Page; readonly stylePath?: readonly string[] }): Promise<void> => {
  await expect.soft(page).toHaveScreenshot(name, { stylePath: [...stylePath] })
}
