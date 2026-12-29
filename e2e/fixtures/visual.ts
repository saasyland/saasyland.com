import type { Locator, Page } from "@playwright/test"
import { globSync, readFileSync } from "node:fs"

import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { VISUAL_COUNTS, VISUAL_COUNT_PLACEHOLDER } from "~/e2e/data/visual"
import type { E2e } from "~/e2e/e2e.types"
import { boxOf } from "~/e2e/fixtures/box"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { expect } from "~/e2e/fixtures/test"
import { BasePage } from "~/e2e/pages/base-page"

const loadEveryImage = async (page: Page): Promise<void> => {
  await page.evaluate(async () => {
    const images = [...document.images]
    for (const image of images) {
      image.loading = "eager"
    }

    await Promise.all(images.map((image) => image.decode()))

    // Why each image keeps one file: /docs/testing/browser-tests#visual-tests
    for (const image of images) {
      image.src = image.currentSrc
    }

    for (const element of document.querySelectorAll("[srcset]")) {
      element.removeAttribute("srcset")
    }

    await Promise.all(images.map((image) => image.decode()))
    await document.fonts.ready
  })
}

export const openForScreenshots = async ({
  page,
  visit: { locale, path, viewport },
}: {
  readonly page: Page
  readonly visit: {
    readonly locale: E2e["visualLocale"]
    readonly path: string
    readonly viewport: E2e["visualViewport"]
  }
}): Promise<void> => {
  const app = new BasePage(page)
  await page.setViewportSize(viewport)
  await app.open(localizePathname({ locale, pathname: path }))
  await waitForHydration(page.getByRole("main"))
  await loadEveryImage(page)
}

const ARGUMENT = /\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}/gu
const ARGUMENT_PARTS = /^\{\s*(?<name>\w+)\s*(?:,\s*(?<kind>\w+)\s*(?:,(?<rest>[\s\S]*))?)?\}$/u
const BRANCH = /\{(?<text>[^{}]*)\}/gu
const TAG = /<\/?[\w-]+>/gu
const WHITESPACE = /\s+/gu
const REGEXP_SYNTAX = /[$()*+.?[\\\]^{|}]/gu
const COUNTED_ARGUMENT = new RegExp(String.raw`\{(?:${VISUAL_COUNTS.join("|")})\s*,`, "u")
const NUMBER_PATTERN = String.raw`\d[\d.,\s]*`
const ANY_PATTERN = String.raw`[\s\S]*?`
const NUMBER_KINDS: ReadonlySet<string> = new Set(["number"])
const BRANCH_KINDS: ReadonlySet<string> = new Set(["plural", "select", "selectordinal"])

const literalPattern = (text: string): string =>
  text
    .split(TAG)
    .join("")
    .replaceAll(REGEXP_SYNTAX, String.raw`\$&`)
    .replaceAll(WHITESPACE, String.raw`\s+`)

const argumentPattern = (argument: string): string => {
  const { kind = "", rest = "" } = ARGUMENT_PARTS.exec(argument)?.groups ?? {}
  if (NUMBER_KINDS.has(kind)) {
    return NUMBER_PATTERN
  }

  if (BRANCH_KINDS.has(kind)) {
    const branches = [...rest.matchAll(BRANCH)].map(({ groups }) => literalPattern(groups?.["text"] ?? "").replaceAll("#", NUMBER_PATTERN))

    return `(?:${branches.join("|")})`
  }

  return ANY_PATTERN
}

const messagePattern = (message: string): string => {
  const literals = message.split(ARGUMENT).map((literal) => literalPattern(literal))
  const argumentPatterns = [...message.matchAll(ARGUMENT)].map(([argument]) => argumentPattern(argument))
  const pattern = literals.flatMap((literal, index) => [literal, argumentPatterns[index] ?? ""]).join("")

  return String.raw`^\s*${pattern}\s*$`
}

const BARE_NUMBER = messagePattern("{count, number}")

const messagesOf = (value: unknown): string[] => {
  if (typeof value === "string") {
    return [value]
  }

  if (value instanceof Object) {
    return Object.values(value).flatMap((child) => messagesOf(child))
  }

  return []
}

const countedPatterns = (locale: E2e["visualLocale"]): string[] =>
  globSync(`messages/${locale}/pages.landing*.json`)
    .map((file): unknown => JSON.parse(readFileSync(file, "utf8")))
    .flatMap((messages) => messagesOf(messages))
    .filter((message) => COUNTED_ARGUMENT.test(message))
    .map((message) => messagePattern(message))
    .filter((pattern) => pattern !== BARE_NUMBER)

export const sectionWith = ({ content, page }: { readonly content: Locator; readonly page: Page }): Locator =>
  page.locator("section").filter({ has: content })

export const fixCounts = async ({
  elements = [],
  locale,
  page,
}: {
  readonly elements?: readonly Locator[]
  readonly locale: E2e["visualLocale"]
  readonly page: Page
}): Promise<void> => {
  await page.evaluate(
    ({ patterns, placeholder }) => {
      const expressions = patterns.map((pattern) => new RegExp(pattern, "u"))
      const replaceCounts = (): void => {
        const counted = [...document.body.querySelectorAll("*")].filter((element) =>
          expressions.some((expression) => expression.test(element.textContent)),
        )
        for (const element of counted.filter((candidate) => !counted.some((other) => other !== candidate && candidate.contains(other)))) {
          element.textContent = placeholder
        }
      }
      replaceCounts()
      new MutationObserver(replaceCounts).observe(document.body, { characterData: true, childList: true, subtree: true })
    },
    { patterns: countedPatterns(locale), placeholder: VISUAL_COUNT_PLACEHOLDER },
  )
  await Promise.all(
    elements.map((element) =>
      element.evaluate((node, placeholder) => {
        node.textContent = placeholder
      }, VISUAL_COUNT_PLACEHOLDER),
    ),
  )
}

const placeOnWholePixel = (region: Locator): Promise<number> =>
  region.evaluate((element) => {
    const pageTop = (): number => element.getBoundingClientRect().top + window.scrollY
    const fraction = pageTop() - Math.floor(pageTop())
    element.style.marginTop = `${Number.parseFloat(getComputedStyle(element).marginTop) - fraction}px`

    return pageTop()
  })

export const expectRegion = async ({
  mask = [],
  name,
  page,
  region,
}: {
  readonly mask?: readonly Locator[]
  readonly name: string
  readonly page: Page
  readonly region: Locator
}): Promise<void> => {
  await expect(region).toBeVisible()
  const top = await placeOnWholePixel(region)
  expect(Number.isInteger(top), `${name} starts at ${top} px, and its margin cannot move it onto a whole pixel`).toBe(true)

  await expect.soft(page).toHaveScreenshot(name, { clip: await boxOf(region), fullPage: true, mask: [...mask] })
}

export const expectScreen = async ({
  name,
  page,
  stylePath = [],
}: {
  readonly name: string
  readonly page: Page
  readonly stylePath?: readonly string[]
}): Promise<void> => {
  await expect.soft(page).toHaveScreenshot(name, { stylePath: [...stylePath] })
}
