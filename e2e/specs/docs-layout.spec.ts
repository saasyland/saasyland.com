import type { Page } from "@playwright/test"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { DOCS_PAGE } from "~/e2e/data/content"
import type { E2e } from "~/e2e/e2e.types"
import { boxOf, topOf } from "~/e2e/fixtures/box"
import { CLIENT_SCRIPT } from "~/e2e/fixtures/client-scripts"
import { FRAME_VIEWPORTS, tokenWidth } from "~/e2e/fixtures/site-frame"
import { expect, test } from "~/e2e/fixtures/test"
import { BasePage } from "~/e2e/pages/base-page"

const DOCS_FRAME = "#nd-docs-layout"
const SIDEBAR_WIDTH = "--container-docs-sidebar"
const SIDEBAR_PLACEHOLDER = "data-sidebar-placeholder"
const SIDEBAR_TRACK = 1
const SIDEBAR_OPENING = 'id="nd-sidebar"'
const SELECT_TRIGGER = 'data-slot="select-trigger"'
const BUTTON_END = "</button>"
const SIDEBAR_FOOTER_CONTROLS = 2
const SIDEBAR_CONTROLS = '#nd-sidebar :is([data-slot="select-trigger"], [data-slot="skeleton"])'
const SIDEBAR_END = "</aside>"
const SIDEBAR_ICONS_AND_KEYS = "#nd-sidebar :is(a, button) :is(svg, kbd)"
const SIDEBAR_KEYS = "#nd-sidebar :is(a, button) kbd"
const TEXT_NODE = />[^<>]+</gu
const TABLE_OF_CONTENTS_ID = "nd-toc"

interface ServedPage {
  readonly page: Page
  readonly path: string
  readonly served: (html: string) => string
}

const openServed = async ({ page, path, served }: ServedPage): Promise<void> => {
  await page.unrouteAll()
  await page.route(`**${path}`, async (route) => {
    const response = await route.fetch()
    const body = served(await response.text())
    await route.fulfill({ body, headers: { ...response.headers(), "content-length": String(Buffer.byteLength(body)) }, response })
  })
  await page.route(CLIENT_SCRIPT, (route) => route.abort())
  await page.goto(path, { waitUntil: "load" })
}

const articleBox = async ({ page, path, served }: ServedPage): ReturnType<typeof boxOf> => {
  await openServed({ page, path, served })

  return boxOf(page.locator(`#${ELEMENT_IDS.DOCS_CONTENT}`))
}

const sidebarColumn = async ({ page, path, served }: ServedPage): Promise<string | undefined> => {
  await openServed({ page, path, served })

  return page
    .locator(DOCS_FRAME)
    .evaluate((frame, track) => getComputedStyle(frame).gridTemplateColumns.split(" ").at(track), SIDEBAR_TRACK)
}

const throughFirstSidebarControl = (html: string): string => {
  const trigger = html.indexOf(SELECT_TRIGGER, html.indexOf(SIDEBAR_OPENING))

  return html.slice(0, html.indexOf(BUTTON_END, trigger) + BUTTON_END.length)
}

const sidebarControls = async ({ page, path, served }: ServedPage) => {
  await openServed({ page, path, served })
  const controls = page.locator(SIDEBAR_CONTROLS)

  return { count: await controls.count(), first: await boxOf(controls.first()) }
}

const withoutSidebarText = (html: string): string => {
  const start = html.indexOf(SIDEBAR_OPENING)
  const end = html.indexOf(SIDEBAR_END, start)

  return `${html.slice(0, start)}${html.slice(start, end).replaceAll(TEXT_NODE, "><")}${html.slice(end)}`
}

const sidebarOffsets = async ({ page, path, served }: ServedPage): Promise<number[]> => {
  await openServed({ page, path, served })

  return page
    .locator(SIDEBAR_ICONS_AND_KEYS)
    .evaluateAll((elements) =>
      elements.map(
        (element) => element.getBoundingClientRect().top - (element.closest("a, button")?.getBoundingClientRect().top ?? Number.NaN),
      ),
    )
}

test.describe("the docs layout", () => {
  test("the docs page renders without a hydration error, and nothing in the header or the article moves", async ({ browserName, page }) => {
    test.info().skip(browserName !== "chromium", "Layout shift entries are a Chromium API")
    const problems: string[] = []
    page.on("pageerror", (error) => problems.push(error.message))
    page.on("console", (message) => {
      if (/hydrat/iu.test(message.text())) {
        problems.push(message.text())
      }
    })
    await page.addInitScript((watched) => {
      const shifted: string[] = []
      Reflect.set(globalThis, "__shifted", shifted)
      new PerformanceObserver((list) => {
        for (const { sources } of list.getEntries().filter((entry): entry is E2e["layoutShift"] => entry.entryType === "layout-shift")) {
          for (const { node } of sources) {
            const element = node instanceof Element ? node : node?.parentElement
            if (element?.closest(watched)) {
              shifted.push(element.outerHTML.slice(0, 120))
            }
          }
        }
      }).observe({ buffered: true, type: "layout-shift" })
    }, `header, #${ELEMENT_IDS.DOCS_CONTENT}`)

    await new BasePage(page).open(DOCS_PAGE)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    const headingTop = await topOf(page.getByRole("heading", { level: 1 }))
    const header = await boxOf(page.getByRole("banner"))
    const moved = await page.evaluate((): unknown => Reflect.get(globalThis, "__shifted"))

    expect(problems).toEqual([])
    expect(moved).toEqual([])
    expect(headingTop).toBeGreaterThanOrEqual(header.y + header.height)
  })

  test("the docs article keeps its place and width while the table of contents, which follows it in the document, is still on its way", async ({
    page,
  }) => {
    for (const viewport of FRAME_VIEWPORTS) {
      await page.setViewportSize(viewport)
      const whole = await articleBox({ page, path: DOCS_PAGE, served: (html) => html })
      await expect(page.locator(`#${TABLE_OF_CONTENTS_ID}`)).toBeVisible()
      const beforeTableOfContents = await articleBox({
        page,
        path: DOCS_PAGE,
        served: (html) => html.slice(0, html.lastIndexOf("<nav", html.indexOf(`id="${TABLE_OF_CONTENTS_ID}"`))),
      })

      expect(whole.width).toBeGreaterThan(0)
      expect(beforeTableOfContents, `at ${viewport.width} px`).toEqual(whole)
    }
  })

  test("the docs sidebar's column has its full width before the sidebar, which follows the layout's opening in the document, has arrived", async ({
    page,
  }) => {
    for (const viewport of FRAME_VIEWPORTS) {
      await page.setViewportSize(viewport)
      const beforeSidebar = await sidebarColumn({
        page,
        path: DOCS_PAGE,
        served: (html) => html.slice(0, html.lastIndexOf("<div", html.indexOf(SIDEBAR_PLACEHOLDER))),
      })
      await expect(page.locator(`[${SIDEBAR_PLACEHOLDER}]`)).toHaveCount(0)

      expect(beforeSidebar, `at ${viewport.width} px`).toBe(`${await tokenWidth({ page, token: SIDEBAR_WIDTH })}px`)
    }
  })

  test("the docs sidebar's footer keeps its first control in place while the second, which follows it in the document, is still on its way", async ({
    page,
  }) => {
    for (const viewport of FRAME_VIEWPORTS) {
      await page.setViewportSize(viewport)
      const whole = await sidebarControls({ page, path: DOCS_PAGE, served: (html) => html })
      const beforeSecondControl = await sidebarControls({ page, path: DOCS_PAGE, served: throughFirstSidebarControl })
      const label = `at ${viewport.width} px`

      expect(whole.count, label).toBe(SIDEBAR_FOOTER_CONTROLS)
      expect(beforeSecondControl.count, label).toBe(SIDEBAR_FOOTER_CONTROLS - 1)
      expect(whole.first.width, label).toBeGreaterThan(0)
      expect(beforeSecondControl.first, label).toEqual(whole.first)
    }
  })

  test("the docs sidebar's icons and key hints keep their place in the row while the text, which follows them in the document, is still on its way", async ({
    page,
  }) => {
    for (const path of [DOCS_PAGE, `/de-DE${DOCS_PAGE}`]) {
      const whole = await sidebarOffsets({ page, path, served: (html) => html })
      await expect(page.locator(SIDEBAR_KEYS), path).not.toHaveCount(0)
      const beforeText = await sidebarOffsets({ page, path, served: withoutSidebarText })

      expect(whole.length, path).toBeGreaterThan(0)
      expect(beforeText, path).toEqual(whole)
    }
  })
})
