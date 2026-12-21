import type { Locator, Page } from "@playwright/test"
import * as zod from "zod"

import { PRESS_STYLE } from "~/src/integrations/react-aria/react-aria.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { DOCS_CONTENT_ID, SITE_HEADER_ID, SITE_MENU_BUTTON_ID, SITE_MENU_ID } from "~/src/modules/_core/constants/element-ids"
import { ENTRY_PRELOAD_PRIORITY, IDLE_FALLBACK_DELAY_MS, MODULE_PRELOAD } from "~/src/modules/_core/constants/preload"
import { MILLISECONDS_PER_DAY } from "~/src/modules/_core/constants/time"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { codeUnitOrder } from "~/src/lib/sort-order"

import { TEST_COURSE, TEST_PREVIEW_LESSON, testLessonPath } from "~/e2e/data/courses"
import { DESKTOP_VIEWPORT, LAPTOP_VIEWPORT, PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { CLIENT_SCRIPT } from "~/e2e/fixtures/client-scripts"
import { paintFrames } from "~/e2e/fixtures/frames"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import type { LayoutShift } from "~/e2e/fixtures/layout-shift"
import { holdServerFunctions, serverFunctionRequests } from "~/e2e/fixtures/server-functions"
import { expect, test } from "~/e2e/fixtures/test"
import { BasePage, isPreloaded, turnOnDataSaver } from "~/e2e/pages/base-page"
import authNavigation from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import contentNavigation from "~/messages/en-US/navigation.content.json" with { type: "json" }
import coreNavigation from "~/messages/en-US/navigation.core.json" with { type: "json" }
import coursesNavigation from "~/messages/en-US/navigation.courses.json" with { type: "json" }
import signIn from "~/messages/en-US/pages.auth.sign-in.json" with { type: "json" }
import blog from "~/messages/en-US/pages.blog.json" with { type: "json" }
import courses from "~/messages/en-US/pages.courses.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const MODULE_PRELOAD_TAG = new RegExp(`<link\\b[^>]*\\brel="${MODULE_PRELOAD}"[^>]*>`, "gu")
const ENTRY_SCRIPT = /<script\b(?=[^>]*\btype="module")(?=[^>]*\bsrc="(?<entry>[^"]+)")[^>]*>/u
const SONNER_TOASTER = "[data-sonner-toaster]"
const WIDEST_VIEWPORT = { height: 1440, width: 2560 }
const HEADER_VIEWPORTS = [
  PHONE_VIEWPORT,
  LAPTOP_VIEWPORT,
  DESKTOP_VIEWPORT,
  { height: 1000, width: 1870 },
  { height: 1080, width: 1920 },
  WIDEST_VIEWPORT,
]
const HEADER_LINE_WIDTH = "1px"
const TRANSPARENT = "rgba(0, 0, 0, 0)"
const MINIMUM_TARGET = 24
const HEADER_MARK = "__sameHeader"
const HEADER_FRAMES = "__headerFrames"
const SITE_WIDTH = "--container-site"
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
const SIDEBAR_ICONS = "#nd-sidebar :is(a, button) svg"
const TEXT_NODE = />[^<>]+</gu
const TABLE_OF_CONTENTS_ID = "nd-toc"
const RENDER_BLOCKING_EXPECT = 'link[rel="expect"][blocking="render"]'
const PIXEL_TOLERANCE = 1
const PAGE_CORNER = { x: 1, y: 1 }
const NEAR_PAGE_CORNER = { x: 2, y: 2 }
const PRELOAD_POLL_MS = 2000
const FRAME_VIEWPORTS = [DESKTOP_VIEWPORT, { height: 1080, width: 1920 }, WIDEST_VIEWPORT]
const POLISH = "pl-PL"

const DOCS_PAGE = `${ROUTES.DOCS.INDEX}/conventions/components`
const LONG_DOCS_PAGE = `${ROUTES.DOCS.INDEX}/features/courses`

const PUBLIC_PAGES = [
  ROUTES.HOME,
  ROUTES.BLOG.INDEX,
  `${ROUTES.BLOG.INDEX}/ai-coding-agents-repository-readiness`,
  ROUTES.COURSES,
  testLessonPath(TEST_PREVIEW_LESSON.slug),
  ROUTES.DOCS.INDEX,
  DOCS_PAGE,
  ROUTES.LICENCE,
  "/this-page-does-not-exist",
]

const HEADER_PAGES = [ROUTES.HOME, ROUTES.BLOG.INDEX, ROUTES.DOCS.INDEX]
const FRAMED_PAGES = [ROUTES.HOME, ROUTES.BLOG.INDEX, ROUTES.COURSES, ROUTES.DOCS.INDEX, LONG_DOCS_PAGE]

const POLISH_PAGES = HEADER_PAGES.map((pathname) => localizePathname({ locale: POLISH, pathname }))

const HEADER_LABELS = ["SaaSy Land", "Features", "Pricing", "Docs", "Blog", "Courses", "Sign in", "Start building"]

const CURRENT_ENTRIES = [
  { current: [], path: ROUTES.HOME },
  { current: ["Blog"], path: `${ROUTES.BLOG.INDEX}/ai-coding-agents-repository-readiness` },
  { current: ["Courses"], path: ROUTES.COURSES },
  { current: ["Docs"], path: DOCS_PAGE },
  { current: [], path: ROUTES.LICENCE },
]

const headerFrameSchema = zod.object({
  docs: zod.boolean(),
  header: zod.array(zod.number()),
  navigation: zod.array(zod.number()),
  path: zod.string(),
})

type HeaderFrame = zod.infer<typeof headerFrameSchema>

interface Box {
  bottom: number
  left: number
  right: number
  top: number
}

const boxOf = (element: Element): Box => {
  const { bottom, left, right, top } = element.getBoundingClientRect()

  return { bottom, left, right, top }
}

const openServed = async ({
  page,
  path,
  served,
}: {
  readonly page: Page
  readonly path: string
  readonly served: (html: string) => string
}): Promise<void> => {
  await page.unrouteAll()
  await page.route(`**${path}`, async (route) => {
    const response = await route.fetch()
    const body = served(await response.text())
    await route.fulfill({ body, headers: { ...response.headers(), "content-length": String(Buffer.byteLength(body)) }, response })
  })
  await page.route(CLIENT_SCRIPT, (route) => route.abort())
  await page.goto(path, { waitUntil: "load" })
}

const articleBox = async ({
  page,
  path,
  served,
}: {
  readonly page: Page
  readonly path: string
  readonly served: (html: string) => string
}): ReturnType<Locator["boundingBox"]> => {
  await openServed({ page, path, served })

  return page.locator(`#${DOCS_CONTENT_ID}`).boundingBox()
}

const sidebarColumn = async ({
  page,
  path,
  served,
}: {
  readonly page: Page
  readonly path: string
  readonly served: (html: string) => string
}): Promise<string | undefined> => {
  await openServed({ page, path, served })

  return page
    .locator(DOCS_FRAME)
    .evaluate((frame, track) => getComputedStyle(frame).gridTemplateColumns.split(" ").at(track), SIDEBAR_TRACK)
}

const throughFirstSidebarControl = (html: string): string => {
  const trigger = html.indexOf(SELECT_TRIGGER, html.indexOf(SIDEBAR_OPENING))

  return html.slice(0, html.indexOf(BUTTON_END, trigger) + BUTTON_END.length)
}

const sidebarControls = async ({
  page,
  path,
  served,
}: {
  readonly page: Page
  readonly path: string
  readonly served: (html: string) => string
}) => {
  await openServed({ page, path, served })
  const controls = page.locator(SIDEBAR_CONTROLS)

  return { count: await controls.count(), first: await controls.first().boundingBox() }
}

const withoutSidebarText = (html: string): string => {
  const start = html.indexOf(SIDEBAR_OPENING)
  const end = html.indexOf(SIDEBAR_END, start)

  return `${html.slice(0, start)}${html.slice(start, end).replaceAll(TEXT_NODE, "><")}${html.slice(end)}`
}

const sidebarIconOffsets = async ({
  page,
  path,
  served,
}: {
  readonly page: Page
  readonly path: string
  readonly served: (html: string) => string
}): Promise<number[]> => {
  await openServed({ page, path, served })

  return page
    .locator(SIDEBAR_ICONS)
    .evaluateAll((icons) =>
      icons.map((icon) => icon.getBoundingClientRect().top - (icon.closest("a, button")?.getBoundingClientRect().top ?? Number.NaN)),
    )
}

const linksOf = (scope: Locator): Promise<string[][]> =>
  scope
    .getByRole("link")
    .evaluateAll((links: HTMLElement[]) => links.map((link) => [link.innerText.trim(), link.getAttribute("href") ?? ""]))

const menuButton = (page: Page): Locator => page.getByRole("button", { exact: true, name: "Open menu" })

const menu = (page: Page): Locator => page.getByRole("dialog", { exact: true, name: "Menu" })

const isInMenu = (page: Page): Promise<boolean> => menu(page).evaluate((element) => element.contains(document.activeElement))

const LOCKED_SCROLL = "hidden"

const pageScroll = (page: Page): Promise<string> => page.evaluate(() => getComputedStyle(document.documentElement).overflowY)

const inertElements = (page: Page): Promise<number> => page.locator("[inert]").count()

const exposedRoles = async (page: Page): Promise<string[]> => {
  const session = await page.context().newCDPSession(page)
  const { nodes } = await session.send("Accessibility.getFullAXTree")
  await session.detach()

  return nodes.filter(({ ignored }) => !ignored).map(({ role }) => String(role?.value))
}

const MENU_MOTION_PROPERTIES = ["bottom", "height", "left", "opacity", "right", "top", "transform", "translate", "width"]

const transitionsOnOpen = (page: Page): Promise<string[]> =>
  page.evaluate(
    ({ button, panel, properties }) => {
      document.querySelector<HTMLElement>(`#${button}`)?.click()

      return (document.querySelector(`#${panel}`)?.getAnimations({ subtree: true }) ?? [])
        .flatMap((animation) => (animation instanceof CSSTransition ? [animation.transitionProperty] : ["animation"]))
        .filter((property) => property === "animation" || properties.includes(property))
    },
    { button: SITE_MENU_BUTTON_ID, panel: SITE_MENU_ID, properties: MENU_MOTION_PROPERTIES },
  )

const headerPlacement = async (page: Page): Promise<{ header: Box; logo: Box; navigation: Box }> => {
  const header = page.getByRole("banner")

  return {
    header: await header.evaluate(boxOf),
    logo: await header.getByRole("link", { exact: true, name: "SaaSy Land" }).evaluate(boxOf),
    navigation: await header.getByRole("navigation").evaluate(boxOf),
  }
}

const columnOf = (locator: Locator): Promise<{ left: number; right: number }> =>
  locator.evaluate((element) => {
    const { left, right } = element.getBoundingClientRect()

    return { left, right }
  })

const tokenWidth = ({ page, token }: { readonly page: Page; readonly token: string }): Promise<number> =>
  page.evaluate((name) => {
    const probe = document.createElement("div")
    probe.style.width = `var(${name})`
    document.body.append(probe)
    const { width } = probe.getBoundingClientRect()
    probe.remove()

    return width
  }, token)

const headerLine = (page: Page): Promise<{ color: string; width: string }> =>
  page.getByRole("banner").evaluate((header) => {
    const { borderBottomColor, borderBottomWidth } = getComputedStyle(header)

    return { color: borderBottomColor, width: borderBottomWidth }
  })

const headerLinks = async (page: Page): Promise<string[][]> => {
  await expect(page.getByRole("banner")).toHaveCount(1)

  return page
    .getByRole("banner")
    .getByRole("link")
    .evaluateAll((links: HTMLElement[]) => links.map((link) => [link.innerText.trim(), link.getAttribute("href") ?? ""]))
}

test.describe("server rendering and client navigation", () => {
  test(`${ROUTES.HOME} renders its heading before JavaScript runs`, async ({ pageWithoutJavaScript }) => {
    await pageWithoutJavaScript.goto(ROUTES.HOME)
    await expect(pageWithoutJavaScript.getByRole("heading", { level: 1 })).toBeVisible()
  })
})

test.describe("a page that is still loading", () => {
  test("keeps the position a visitor scrolled to before it hydrated", async ({ appPage, page }) => {
    const scripts = Promise.withResolvers<void>()
    await page.route(CLIENT_SCRIPT, async (route) => {
      await scripts.promise
      await route.continue()
    })
    await page.goto(ROUTES.HOME, { waitUntil: "commit" })
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await page.evaluate(() => {
      document.body.style.minHeight = `${window.innerHeight * 4}px`
      window.scrollTo({ behavior: "instant", top: window.innerHeight * 3 })
    })
    const scrolled = await page.evaluate(() => window.scrollY)
    expect(scrolled).toBeGreaterThan(0)

    scripts.resolve()
    await appPage.waitForAppReady()

    expect(await page.evaluate(() => window.scrollY)).toBe(scrolled)
  })
})

test.describe("one site header", () => {
  test("keeps the same header element through client navigations from the landing page to the docs and back", async ({ page }) => {
    await new BasePage(page).open(ROUTES.HOME)
    const header = page.getByRole("banner")
    await waitForHydration(header)
    await header.evaluate((element, mark) => Reflect.set(element, mark, true), HEADER_MARK)
    const isSameHeader = (): Promise<boolean> => header.evaluate((element, mark) => Reflect.get(element, mark) === true, HEADER_MARK)

    await header.getByRole("link", { exact: true, name: "Docs" }).click()
    await expect(page).toHaveURL(ROUTES.DOCS.INDEX)
    await expect(page.locator(`#${DOCS_CONTENT_ID}`)).toBeVisible()
    expect(await isSameHeader(), ROUTES.DOCS.INDEX).toBe(true)

    await header.getByRole("link", { exact: true, name: "SaaSy Land" }).click()
    await expect(page).toHaveURL(ROUTES.HOME)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    expect(await isSameHeader(), ROUTES.HOME).toBe(true)
  })

  test("lists the same links in the same order on every public page", async ({ page }) => {
    const headers = new Map<string, string[][]>()
    for (const path of PUBLIC_PAGES) {
      await new BasePage(page).open(path)
      headers.set(path, await headerLinks(page))
    }

    const [landing] = headers.values()
    expect(landing?.map(([label]) => label)).toStrictEqual(HEADER_LABELS)
    for (const [path, links] of headers) {
      expect(links, path).toStrictEqual(landing)
    }
  })

  for (const viewport of HEADER_VIEWPORTS) {
    test(`stays in one place with its bottom line on the landing page, the blog and the docs, at the top of the page and after scrolling, ${String(viewport.width)} px wide`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport)
      const placements = new Map<string, Awaited<ReturnType<typeof headerPlacement>>>()
      for (const path of HEADER_PAGES) {
        await new BasePage(page).open(path)
        const top = { line: await headerLine(page), placement: await headerPlacement(page) }
        await page.evaluate(() => {
          window.scrollTo({ behavior: "instant", top: window.innerHeight })
        })
        expect(await page.evaluate(() => window.scrollY), path).toBeGreaterThan(0)

        expect(top.line.width, path).toBe(HEADER_LINE_WIDTH)
        expect(top.line.color, path).not.toBe(TRANSPARENT)
        expect({ line: await headerLine(page), placement: await headerPlacement(page) }, path).toStrictEqual(top)
        placements.set(path, top.placement)
      }

      const landing = placements.get(ROUTES.HOME)
      for (const [path, placement] of placements) {
        expect(placement, path).toStrictEqual(landing)
      }
    })
  }

  for (const viewport of FRAME_VIEWPORTS) {
    test(`puts the header and the footer in the site's frame, at the same width and place, on the landing page, the blog, the courses, the docs and a long docs page, ${String(viewport.width)} px wide`, async ({
      page,
    }) => {
      await page.setViewportSize(viewport)
      const frames = new Map<string, { footer: { left: number; right: number }; header: { left: number; right: number } }>()
      for (const path of FRAMED_PAGES) {
        await new BasePage(page).open(path)
        frames.set(path, {
          footer: await columnOf(page.getByRole("contentinfo").locator(":scope > div")),
          header: await columnOf(page.getByRole("banner").getByRole("navigation")),
        })
      }

      const siteWidth = await tokenWidth({ page, token: SITE_WIDTH })
      const pageWidth = await page.evaluate(() => document.documentElement.clientWidth)
      const landing = frames.get(ROUTES.HOME)
      for (const [path, frame] of frames) {
        expect(frame, path).toStrictEqual(landing)
      }

      expect(landing?.footer).toStrictEqual(landing?.header)
      expect(Math.abs((landing?.header.right ?? 0) - (landing?.header.left ?? 0) - Math.min(siteWidth, pageWidth))).toBeLessThanOrEqual(
        PIXEL_TOLERANCE,
      )
    })
  }

  test("keeps the header in one place in every frame of the client navigations from the landing page to the docs and on to the blog", async ({
    page,
  }) => {
    for (const viewport of FRAME_VIEWPORTS) {
      await page.setViewportSize(viewport)
      await new BasePage(page).open(ROUTES.HOME)
      const header = page.getByRole("banner")
      await waitForHydration(header)
      await page.evaluate(
        ({ docsSelector, key }) => {
          const frames: HeaderFrame[] = []
          Reflect.set(globalThis, key, frames)
          const edges = (element: Element | null): number[] => {
            const box = element?.getBoundingClientRect()

            return box ? [box.left, box.top, box.right, box.bottom] : []
          }
          const record = (): void => {
            const banner = document.querySelector("header")
            frames.push({
              docs: Boolean(document.querySelector(docsSelector)),
              header: edges(banner),
              navigation: edges(banner?.querySelector("nav") ?? null),
              path: globalThis.location.pathname,
            })
            requestAnimationFrame(record)
          }
          requestAnimationFrame(record)
        },
        { docsSelector: DOCS_FRAME, key: HEADER_FRAMES },
      )

      await header.getByRole("link", { exact: true, name: contentNavigation.header.docs }).click()
      await expect(page).toHaveURL(ROUTES.DOCS.INDEX)
      await expect(page.locator(`#${DOCS_CONTENT_ID}`)).toBeVisible()
      await header.getByRole("link", { exact: true, name: contentNavigation.header.blog }).click()
      await expect(page).toHaveURL(ROUTES.BLOG.INDEX)
      await expect(page.getByRole("heading", { level: 1, name: blog.index.title })).toBeVisible()

      await paintFrames({ count: 2, page })
      const frames = zod.array(headerFrameSchema).parse(await page.evaluate((key): unknown => Reflect.get(globalThis, key), HEADER_FRAMES))
      const [first] = frames
      const placeOf = (frame?: HeaderFrame): string => JSON.stringify([frame?.header, frame?.navigation])
      const at = `${String(viewport.width)} px`
      expect(
        frames.some(({ docs }) => docs),
        at,
      ).toBe(true)
      expect(frames.at(-1)?.path, at).toBe(ROUTES.BLOG.INDEX)
      expect(first?.navigation, at).toHaveLength(4)
      expect(
        frames.filter((frame) => placeOf(frame) !== placeOf(first)),
        at,
      ).toStrictEqual([])
    }
  })

  test("keeps the same links, localized, on the Polish landing page, blog and docs", async ({ page }) => {
    await new BasePage(page).open(ROUTES.HOME)
    const english = await headerLinks(page)
    const polish = english.map(([, href = ""]) => {
      const [pathname = "", ...hash] = href.split("#")

      return [localizePathname({ locale: POLISH, pathname }), ...hash].join("#")
    })

    for (const path of POLISH_PAGES) {
      await new BasePage(page).open(path)
      const links = await headerLinks(page)
      expect(
        links.map(([, href]) => href),
        path,
      ).toStrictEqual(polish)
    }
  })

  test("opens the same menu, with every header link, on a phone on every public page, and the docs keep their own sidebar", async ({
    page,
  }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    const menus = new Map<string, string[][]>()
    for (const path of PUBLIC_PAGES) {
      await new BasePage(page).open(path)
      await expect(page.getByRole("banner")).toHaveCount(1)
      await menuButton(page).click()
      await expect(menu(page)).toBeVisible()
      menus.set(path, await linksOf(menu(page)))
    }

    const [landing] = menus.values()
    expect(landing?.map(([label]) => label)).toStrictEqual(HEADER_LABELS)
    for (const [path, links] of menus) {
      expect(links, path).toStrictEqual(landing)
    }

    await new BasePage(page).open(DOCS_PAGE)
    const sidebarButton = page
      .getByRole("navigation", { exact: true, name: "Docs" })
      .getByRole("button", { exact: true, name: "Open docs menu" })
    const header = await page.getByRole("banner").boundingBox()
    const box = await sidebarButton.boundingBox()
    expect(box?.y).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0))
    await sidebarButton.click()
    await expect(page.locator("#nd-sidebar-mobile")).toBeVisible()
    await expect(page.locator("#nd-sidebar-mobile").getByRole("link", { exact: true, name: "Components and styling" })).toBeVisible()
  })

  for (const { current, path } of CURRENT_ENTRIES) {
    test(`marks ${current.length > 0 ? current.join(", ") : "no entry"} as the current section on ${path}`, async ({ page }) => {
      await new BasePage(page).open(path)

      const marked = await page
        .getByRole("banner")
        .getByRole("link")
        .evaluateAll((links: HTMLElement[]) =>
          links.filter((link) => link.getAttribute("aria-current") === "page").map((link) => link.innerText.trim()),
        )
      expect(marked.filter((label) => label !== "SaaSy Land")).toStrictEqual(current)
    })
  }

  test("marks Pricing on the pricing section, and never the Start building call to action that leads there", async ({ page }) => {
    await new BasePage(page).open(`${ROUTES.HOME}#${MARKETING_SECTION_IDS.PRICING}`)
    const header = page.getByRole("banner")

    await expect(header.getByRole("link", { exact: true, name: "Pricing" })).toHaveAttribute("aria-current", "page")
    await expect(header.getByRole("link", { exact: true, name: "Start building" })).not.toHaveAttribute("aria-current")
  })

  test("gives the logo a tap target of at least 24 by 24 pixels", async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await new BasePage(page).open(ROUTES.LICENCE)
    const logo = await page.getByRole("banner").getByRole("link", { exact: true, name: "SaaSy Land" }).boundingBox()

    expect(logo?.width).toBeGreaterThanOrEqual(MINIMUM_TARGET)
    expect(logo?.height).toBeGreaterThanOrEqual(MINIMUM_TARGET)
  })

  test("holds the first frame of the landing page, the blog and the docs until their header is parsed, and never holds the sign-in page, which has no such header", async ({
    page,
  }) => {
    for (const path of HEADER_PAGES) {
      await new BasePage(page).open(path)

      await expect(page.locator(RENDER_BLOCKING_EXPECT), path).toHaveAttribute("href", `#${SITE_HEADER_ID}`)
      await expect(page.getByRole("banner"), path).toHaveAttribute("id", SITE_HEADER_ID)
    }

    await new BasePage(page).open(ROUTES.AUTH.SIGN_IN)

    await expect(page.locator(RENDER_BLOCKING_EXPECT)).toHaveCount(0)
  })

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
        for (const { sources } of list.getEntries().filter((entry): entry is LayoutShift => entry.entryType === "layout-shift")) {
          for (const { node } of sources) {
            const element = node instanceof Element ? node : node?.parentElement
            if (element?.closest(watched)) {
              shifted.push(element.outerHTML.slice(0, 120))
            }
          }
        }
      }).observe({ buffered: true, type: "layout-shift" })
    }, `header, #${DOCS_CONTENT_ID}`)

    await new BasePage(page).open(DOCS_PAGE)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    const heading = await page.getByRole("heading", { level: 1 }).boundingBox()
    const header = await page.getByRole("banner").boundingBox()
    const moved = await page.evaluate((): unknown => Reflect.get(globalThis, "__shifted"))

    expect(problems).toEqual([])
    expect(moved).toEqual([])
    expect(heading?.y).toBeGreaterThanOrEqual((header?.y ?? 0) + (header?.height ?? 0))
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

      expect(beforeTableOfContents, `at ${String(viewport.width)} px`).toEqual(whole)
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

      expect(beforeSidebar, `at ${String(viewport.width)} px`).toBe(`${String(await tokenWidth({ page, token: SIDEBAR_WIDTH }))}px`)
    }
  })

  test("the docs sidebar's footer keeps its first control in place while the second, which follows it in the document, is still on its way", async ({
    page,
  }) => {
    for (const viewport of FRAME_VIEWPORTS) {
      await page.setViewportSize(viewport)
      const whole = await sidebarControls({ page, path: DOCS_PAGE, served: (html) => html })
      const beforeSecondControl = await sidebarControls({ page, path: DOCS_PAGE, served: throughFirstSidebarControl })
      const label = `at ${String(viewport.width)} px`

      expect(whole.count, label).toBe(SIDEBAR_FOOTER_CONTROLS)
      expect(beforeSecondControl.count, label).toBe(SIDEBAR_FOOTER_CONTROLS - 1)
      expect(beforeSecondControl.first, label).toEqual(whole.first)
    }
  })

  test("the docs sidebar's icons keep their place in the row while the text, which follows them in the document, is still on its way", async ({
    page,
  }) => {
    for (const path of [DOCS_PAGE, `/de-DE${DOCS_PAGE}`]) {
      const whole = await sidebarIconOffsets({ page, path, served: (html) => html })
      const beforeText = await sidebarIconOffsets({ page, path, served: withoutSidebarText })

      expect(whole.length, path).toBeGreaterThan(0)
      expect(beforeText, path).toEqual(whole)
    }
  })
})

test.describe("the phone menu", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await new BasePage(page).open(ROUTES.HOME)
  })

  test("is a modal: focus moves to its close button, Tab stays inside, and assistive technology reaches only the menu, with nothing made inert", async ({
    browserName,
    page,
  }) => {
    await menuButton(page).focus()
    await page.keyboard.press("Enter")

    await expect(menu(page)).toBeVisible()
    await expect(menu(page)).toHaveAttribute("aria-modal", "true")
    await expect(menu(page).getByRole("button", { exact: true, name: "Close menu" })).toBeFocused()
    expect(await inertElements(page)).toBe(0)
    if (browserName === "chromium") {
      const roles = await exposedRoles(page)
      expect(roles).toContain("dialog")
      expect(roles).not.toContain("main")
      expect(roles).not.toContain("banner")
    }

    const focusable = await menu(page).locator("a[href], button").count()
    for (let step = 1; step <= focusable + 1; step += 1) {
      await page.keyboard.press("Tab")
      expect(await isInMenu(page), `Tab ${String(step)} stays in the menu`).toBe(true)
    }

    for (let step = 1; step <= focusable + 1; step += 1) {
      await page.keyboard.press("Shift+Tab")
      expect(await isInMenu(page), `Shift+Tab ${String(step)} stays in the menu`).toBe(true)
    }
  })

  test("returns focus to the menu button after Escape and after its close button, and gives the page back to assistive technology", async ({
    browserName,
    page,
  }) => {
    await menuButton(page).click()
    await expect(menu(page)).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(menu(page)).toBeHidden()
    await expect(menuButton(page)).toBeFocused()

    await menuButton(page).click()
    await menu(page).getByRole("button", { exact: true, name: "Close menu" }).click()
    await expect(menu(page)).toBeHidden()
    await expect(menuButton(page)).toBeFocused()
    if (browserName === "chromium") {
      expect(await exposedRoles(page)).toEqual(expect.arrayContaining(["banner", "main"]))
    }
  })

  test("slides its links in with opacity and translate alone, and not at all for reduced motion", async ({ page }) => {
    const transitions = await transitionsOnOpen(page)
    expect(transitions.toSorted(codeUnitOrder)).toEqual(["opacity", "translate"])
    await expect(menu(page)).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(menu(page)).toBeHidden()

    await page.emulateMedia({ reducedMotion: "reduce" })
    expect(await transitionsOnOpen(page)).toEqual([])
    await expect(menu(page)).toBeVisible()
  })

  test("leads to the pricing section from its Start building call to action", async ({ page }) => {
    await menuButton(page).click()
    await menu(page).getByRole("link", { exact: true, name: "Start building" }).click()

    await expect(menu(page)).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`#${MARKETING_SECTION_IDS.PRICING}$`, "u"))
    await expect(page.locator(`#${MARKETING_SECTION_IDS.PRICING}`)).toBeInViewport()
  })
})

test.describe("the phone menu before the page's scripts have run", () => {
  test("opens on the first press with its links, focus on its close button and the page locked in place, and closes again", async ({
    pageWithoutJavaScript,
  }) => {
    await pageWithoutJavaScript.setViewportSize(PHONE_VIEWPORT)
    await pageWithoutJavaScript.goto(ROUTES.HOME)

    await menuButton(pageWithoutJavaScript).click()
    await expect(menu(pageWithoutJavaScript)).toBeVisible()
    await expect(menu(pageWithoutJavaScript).getByRole("button", { exact: true, name: "Close menu" })).toBeFocused()
    expect(await pageScroll(pageWithoutJavaScript)).toBe(LOCKED_SCROLL)
    await expect(menu(pageWithoutJavaScript).getByRole("link", { exact: true, name: contentNavigation.header.docs })).toHaveAttribute(
      "href",
      ROUTES.DOCS.INDEX,
    )

    await menu(pageWithoutJavaScript).getByRole("button", { exact: true, name: "Close menu" }).click()
    await expect(menu(pageWithoutJavaScript)).toBeHidden()
    expect(await pageScroll(pageWithoutJavaScript)).not.toBe(LOCKED_SCROLL)
  })
})

const PRELOADED_DESTINATIONS = [
  {
    from: ROUTES.HOME,
    link: contentNavigation.header.docs,
    shown: (page: Page) => page.locator(`#${DOCS_CONTENT_ID} h1`),
    to: ROUTES.DOCS.INDEX,
  },
  {
    from: ROUTES.HOME,
    link: contentNavigation.header.blog,
    shown: (page: Page) => page.getByRole("heading", { level: 1, name: blog.index.title }),
    to: ROUTES.BLOG.INDEX,
  },
  {
    from: ROUTES.HOME,
    link: coursesNavigation.header.courses,
    shown: (page: Page) => page.getByRole("heading", { level: 1, name: courses.catalogue.title }),
    to: ROUTES.COURSES,
  },
  {
    from: ROUTES.HOME,
    link: authNavigation.header.signIn,
    shown: (page: Page) => page.getByRole("heading", { level: 1, name: signIn.form.title }),
    to: ROUTES.AUTH.SIGN_IN,
  },
  {
    from: ROUTES.DOCS.INDEX,
    link: coreNavigation.header.pricing,
    shown: (page: Page) => page.locator(`#${MARKETING_SECTION_IDS.PRICING}`),
    to: ROUTES.HOME,
  },
]

const HEADER_DESTINATIONS = [...new Set(PRELOADED_DESTINATIONS.map(({ to }) => to))]

const headerPagesAwayFrom = (path: string): string[] => HEADER_DESTINATIONS.filter((to) => to !== path)

const headerPreloads = (page: Page): Promise<boolean[]> => Promise.all(HEADER_DESTINATIONS.map((to) => isPreloaded({ page, to })))

const hydrateHeader = async (page: Page): Promise<void> => {
  await waitForHydration(page.getByRole("banner"))
}

const movePointer = async (page: Page): Promise<void> => {
  await page.mouse.move(NEAR_PAGE_CORNER.x, NEAR_PAGE_CORNER.y)
  await page.mouse.move(PAGE_CORNER.x, PAGE_CORNER.y)
}

const moveUntilPreloaded = async (page: Page): Promise<void> => {
  await hydrateHeader(page)
  await expect(async () => {
    await movePointer(page)
    await expect.poll(() => headerPreloads(page), { timeout: PRELOAD_POLL_MS }).toEqual(HEADER_DESTINATIONS.map(() => true))
  }).toPass()
}

const waitForHeaderPreloads = async ({ page, path }: { readonly page: Page; readonly path: string }): Promise<void> => {
  await new BasePage(page).open(path)
  await moveUntilPreloaded(page)
}

const waitUntilIdle = async (page: Page): Promise<void> => {
  await page.waitForLoadState("networkidle")
  await page.evaluate(async (fallbackMs) => {
    const idle = Promise.withResolvers<void>()
    const settle = (): void => {
      idle.resolve()
    }
    if ("requestIdleCallback" in globalThis) {
      requestIdleCallback(settle)
    } else {
      setTimeout(settle, fallbackMs)
    }

    await idle.promise
  }, IDLE_FALLBACK_DELAY_MS)
}

const BUILD_AGE_DAYS = 7
const BUILD_AGES = [
  { age: 0, when: "just after the build" },
  { age: BUILD_AGE_DAYS * MILLISECONDS_PER_DAY, when: `${String(BUILD_AGE_DAYS)} days after the build prerendered the page` },
]

test.describe("the header's pages", () => {
  for (const { from, link, shown } of PRELOADED_DESTINATIONS) {
    test(`are loaded once a pointer moves on ${from} and it is idle, so ${link} opens while every server function is held`, async ({
      page,
    }) => {
      await waitForHeaderPreloads({ page, path: from })
      const release = await holdServerFunctions(page)

      await page.getByRole("banner").getByRole("link", { exact: true, name: link }).click()

      await expect(shown(page)).toBeVisible()
      release()
    })
  }

  test("are loaded on a phone too, so Docs opens from the menu while every server function is held", async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await waitForHeaderPreloads({ page, path: ROUTES.HOME })
    const release = await holdServerFunctions(page)

    await menuButton(page).click()
    await menu(page).getByRole("link", { exact: true, name: contentNavigation.header.docs }).click()

    await expect(page.locator(`#${DOCS_CONTENT_ID} h1`)).toBeVisible()
    release()
  })

  for (const { age, when } of BUILD_AGES) {
    test(`are not loaded ahead of a click for a visitor who has turned on data saver, ${when}`, async ({ page }) => {
      const requests = serverFunctionRequests(page)
      await page.addInitScript(turnOnDataSaver)
      await page.clock.setSystemTime(Date.now() + age)

      await new BasePage(page).open(ROUTES.HOME)
      await hydrateHeader(page)
      await movePointer(page)
      await waitUntilIdle(page)

      expect(requests).toEqual([])
    })
  }
})

test.describe("script hints", () => {
  for (const path of [...PUBLIC_PAGES, ROUTES.AUTH.SIGN_IN]) {
    test(`${path} hints its entry script alone, at low priority`, async ({ request }) => {
      const response = await request.get(path)
      const html = await response.text()
      const entry = ENTRY_SCRIPT.exec(html)?.groups?.["entry"]
      const hints = Array.from(html.matchAll(MODULE_PRELOAD_TAG), ([tag]) => tag)

      const [hint] = hints

      expect(hints).toHaveLength(1)
      expect(hint).toContain(` href="${String(entry)}"`)
      expect(hint?.toLowerCase()).toContain(`fetchpriority="${ENTRY_PRELOAD_PRIORITY}"`)
    })
  }

  test("neither hydration nor the router's preloads add a hint to the head", async ({ page }) => {
    await new BasePage(page).open(ROUTES.HOME)
    const preloaded = await page.evaluate(async (destinations) => {
      const { __TSR_ROUTER__: router } = globalThis.window
      if (!router) {
        return false
      }

      await Promise.all(destinations.map((to) => router.preloadRoute({ to })))

      return true
    }, HEADER_DESTINATIONS)

    expect(preloaded).toBe(true)
    await expect(page.locator(`link[rel="${MODULE_PRELOAD}"]`)).toHaveCount(1)
  })
})

test.describe("React Aria's press style", () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} arrives in the HTML, so hydration inserts no style, and touch-none still beats it`, async ({ page, request }) => {
      const response = await request.get(path)
      const html = await response.text()

      expect(html).toContain(`<style id="${PRESS_STYLE.id}">${PRESS_STYLE.css}</style>`)

      await new BasePage(page).open(path)

      const pressStyles = await page.evaluate(
        (id) =>
          [...document.querySelectorAll("style")].filter(
            (style) => style.id === id || style.textContent.includes("data-react-aria-pressable"),
          ).length,
        PRESS_STYLE.id,
      )
      const touchActions = await page.evaluate(() => {
        const touchActionOf = (setUp: (element: HTMLDivElement) => void): string => {
          const element = document.createElement("div")
          setUp(element)
          document.body.append(element)
          const { touchAction } = getComputedStyle(element)
          element.remove()

          return touchAction
        }

        return {
          pressRule: touchActionOf((element) => {
            element.style.touchAction = "pan-x pan-y pinch-zoom"
          }),
          pressable: touchActionOf((element) => {
            element.dataset["reactAriaPressable"] = "true"
          }),
          pressableWithTouchNone: touchActionOf((element) => {
            element.dataset["reactAriaPressable"] = "true"
            element.className = "touch-none"
          }),
        }
      })

      expect(pressStyles).toBe(1)
      expect(touchActions).toStrictEqual({
        pressRule: touchActions.pressRule,
        pressable: touchActions.pressRule,
        pressableWithTouchNone: "none",
      })
      expect(touchActions.pressRule).not.toBe("auto")
    })
  }
})

test.describe("a page nothing interacts with", () => {
  test("loads none of the header's pages, also once it is idle, as in a Lighthouse run or a crawler's render, and they load once a pointer moves", async ({
    page,
  }) => {
    const requests = serverFunctionRequests(page)
    const awayFromHome = headerPagesAwayFrom(ROUTES.HOME)
    await new BasePage(page).open(ROUTES.HOME)
    await waitUntilIdle(page)

    expect(requests).toEqual([])
    expect(await Promise.all(awayFromHome.map((to) => isPreloaded({ page, to })))).toEqual(awayFromHome.map(() => false))

    await moveUntilPreloaded(page)
  })
})

test.describe("a link preloaded on hover", () => {
  test("opens its page without another server function call, because the click reads what the preload put in the query cache", async ({
    page,
  }) => {
    const course = `${ROUTES.COURSES}/${TEST_COURSE.slug}`
    await waitForHeaderPreloads({ page, path: ROUTES.COURSES })
    const requests = serverFunctionRequests(page)
    const link = page.getByRole("main").locator(`a[href="${course}"]`).first()

    await link.hover()
    await expect.poll(() => requests.length).toBeGreaterThan(0)
    await expect.poll(() => isPreloaded({ page, to: course })).toBe(true)
    requests.length = 0
    await link.click()

    await expect(page.getByRole("heading", { level: 1, name: TEST_COURSE.title["en-US"] })).toBeVisible()
    await page.waitForLoadState("networkidle")
    expect(requests).toEqual([])
  })
})

test.describe("Sonner's styles", () => {
  for (const path of PUBLIC_PAGES) {
    test(`${path} gets them from its stylesheet and adds no style element for them`, async ({ page }) => {
      await new BasePage(page).open(path)

      const sources = await page.evaluate(
        (selector) => ({
          inline: [...document.querySelectorAll("style")].some(({ textContent }) => textContent.includes(selector)),
          linked: [...document.styleSheets].some(
            (sheet) => sheet.href !== null && [...sheet.cssRules].some((rule) => rule.cssText.includes(selector)),
          ),
        }),
        SONNER_TOASTER,
      )

      expect(sources).toStrictEqual({ inline: false, linked: true })
    })
  }
})
