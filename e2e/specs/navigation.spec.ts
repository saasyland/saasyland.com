import type { Locator, Page } from "@playwright/test"
import type * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { PRELOAD } from "~/src/modules/_core/constants/preload"
import { TIME } from "~/src/modules/_core/constants/time"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import { DOCS_PAGE } from "~/e2e/data/content"
import { TEST_COURSE } from "~/e2e/data/courses"
import { PUBLIC_PAGES } from "~/e2e/data/public-pages"
import { LAPTOP_VIEWPORT, PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { boxOf, topOf } from "~/e2e/fixtures/box"
import { CHROMIUM_TAG, exposedRoles } from "~/e2e/fixtures/chromium"
import { CLIENT_SCRIPT } from "~/e2e/fixtures/client-scripts"
import { paintFrames } from "~/e2e/fixtures/frames"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { pageRecord } from "~/e2e/fixtures/page-record"
import { holdServerFunctions, serverFunctionRequests } from "~/e2e/fixtures/server-functions"
import { FRAME_VIEWPORTS, tokenWidth } from "~/e2e/fixtures/site-frame"
import { expect, test } from "~/e2e/fixtures/test"
import { BasePage, turnOnDataSaver, waitUntilIdle, watchPreloads } from "~/e2e/pages/base-page"
import authNavigation from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import contentNavigation from "~/messages/en-US/navigation.content.json" with { type: "json" }
import coreNavigation from "~/messages/en-US/navigation.core.json" with { type: "json" }
import coursesNavigation from "~/messages/en-US/navigation.courses.json" with { type: "json" }
import signIn from "~/messages/en-US/pages.auth.sign-in.json" with { type: "json" }
import blog from "~/messages/en-US/pages.blog.json" with { type: "json" }
import courses from "~/messages/en-US/pages.courses.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const MODULE_PRELOAD_TAG = new RegExp(`<link\\b[^>]*\\brel="${PRELOAD.MODULE_PRELOAD}"[^>]*>`, "gu")
const ENTRY_SCRIPT = /<script\b(?=[^>]*\btype="module")(?=[^>]*\bsrc="(?<entry>[^"]+)")[^>]*>/u
const HEADER_VIEWPORTS = [PHONE_VIEWPORT, LAPTOP_VIEWPORT, { height: 1000, width: 1870 }, ...FRAME_VIEWPORTS]
const HEADER_LINE_WIDTH = "1px"
const TRANSPARENT = "rgba(0, 0, 0, 0)"
const MINIMUM_TARGET = 24
const HEADER_MARK = "__sameHeader"
const HEADER_FRAMES = "__headerFrames"
const SITE_WIDTH = "--container-site"
const DOCS_FRAME = "#nd-docs-layout"
const RENDER_BLOCKING_EXPECT = 'link[rel="expect"][blocking="render"]'
const PIXEL_TOLERANCE = 1
const PAGE_CORNER = { x: 1, y: 1 }
const NEAR_PAGE_CORNER = { x: 2, y: 2 }
const POLISH = I18N.SUPPORTED_LOCALE.PL_PL

const LONG_DOCS_PAGE = `${ROUTES.DOCS.INDEX}/features/courses`

const HEADER_PAGES = [ROUTES.HOME, ROUTES.BLOG.INDEX, ROUTES.DOCS.INDEX]
const FRAMED_PAGES = [ROUTES.HOME, ROUTES.BLOG.INDEX, ROUTES.COURSES.INDEX, ROUTES.DOCS.INDEX, LONG_DOCS_PAGE]

const POLISH_PAGES = HEADER_PAGES.map((pathname) => localizePathname({ locale: POLISH, pathname }))

const HEADER_LABELS = ["SaaSy Land", "Features", "Pricing", "Docs", "Blog", "Courses", "Sign in", "Start building"]

const CURRENT_ENTRIES = [
  { current: [], path: ROUTES.HOME },
  { current: ["Blog"], path: `${ROUTES.BLOG.INDEX}/ai-coding-agents-repository-readiness` },
  { current: ["Courses"], path: ROUTES.COURSES.INDEX },
  { current: ["Docs"], path: DOCS_PAGE },
  { current: [], path: ROUTES.LICENCE },
]

type HeaderFrame = zod.infer<typeof e2eZodSchemas.headerFrame>

const linksOf = (scope: Locator): Promise<string[][]> =>
  scope
    .getByRole("link")
    .evaluateAll((links: HTMLElement[]) => links.map((link) => [link.innerText.trim(), link.getAttribute("href") ?? ""]))

const menuButton = (page: Page): Locator => page.getByRole("button", { exact: true, name: "Open menu" })

const menu = (page: Page): Locator => page.getByRole("dialog", { exact: true, name: "Menu" })

const isInMenu = (page: Page): Promise<boolean> => menu(page).evaluate((element) => element.contains(document.activeElement))

const LOCKED_SCROLL = "hidden"

const pageScroll = (page: Page): Promise<string> => page.evaluate(() => getComputedStyle(document.documentElement).overflowY)

const MENU_MOTION_PROPERTIES = ["bottom", "height", "left", "opacity", "right", "top", "transform", "translate", "width"]

const transitionsOnOpen = (page: Page): Promise<string[]> =>
  page.evaluate(
    ({ button, panel, properties }) => {
      document.querySelector<HTMLElement>(`#${button}`)?.click()

      return (document.querySelector(`#${panel}`)?.getAnimations({ subtree: true }) ?? [])
        .flatMap((animation) => (animation instanceof CSSTransition ? [animation.transitionProperty] : ["animation"]))
        .filter((property) => property === "animation" || properties.includes(property))
    },
    { button: ELEMENT_IDS.SITE_MENU_BUTTON, panel: ELEMENT_IDS.SITE_MENU, properties: MENU_MOTION_PROPERTIES },
  )

const headerPlacement = async (page: Page) => {
  const header = page.getByRole("banner")

  return {
    header: await boxOf(header),
    logo: await boxOf(header.getByRole("link", { exact: true, name: "SaaSy Land" })),
    navigation: await boxOf(header.getByRole("navigation")),
  }
}

const columnOf = (locator: Locator): Promise<{ left: number; right: number }> =>
  locator.evaluate((element) => {
    const { left, right } = element.getBoundingClientRect()

    return { left, right }
  })

const headerLine = (page: Page): Promise<{ color: string; width: string }> =>
  page.getByRole("banner").evaluate((header) => {
    const { borderBottomColor, borderBottomWidth } = getComputedStyle(header)

    return { color: borderBottomColor, width: borderBottomWidth }
  })

const headerLinks = async (page: Page): Promise<string[][]> => {
  await expect(page.getByRole("banner")).toHaveCount(1)

  return linksOf(page.getByRole("banner"))
}

const recordHeaderFrames = async (page: Page): Promise<void> => {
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
}

const recordedHeaderFrames = async (page: Page): Promise<HeaderFrame[]> => {
  await paintFrames({ count: 2, page })

  return pageRecord({ key: HEADER_FRAMES, page, schema: e2eZodSchemas.headerFrames })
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
    await expect(page.locator(`#${ELEMENT_IDS.DOCS_CONTENT}`)).toBeVisible()
    expect(await isSameHeader(), ROUTES.DOCS.INDEX).toBe(true)

    await header.getByRole("link", { exact: true, name: "SaaSy Land" }).click()
    await expect(page).toHaveURL(ROUTES.HOME)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    expect(await isSameHeader(), ROUTES.HOME).toBe(true)
  })

  test("holds the first frame of the landing page, the blog and the docs until their header is parsed, and never holds the sign-in page, which has no such header", async ({
    page,
  }) => {
    for (const path of HEADER_PAGES) {
      await new BasePage(page).open(path)

      await expect(page.locator(RENDER_BLOCKING_EXPECT), path).toHaveAttribute("href", `#${ELEMENT_IDS.SITE_HEADER}`)
      await expect(page.getByRole("banner"), path).toHaveAttribute("id", ELEMENT_IDS.SITE_HEADER)
    }

    await new BasePage(page).open(ROUTES.AUTH.SIGN_IN)

    await expect(page.locator(RENDER_BLOCKING_EXPECT)).toHaveCount(0)
  })
})

test.describe("the site header's place", () => {
  for (const viewport of HEADER_VIEWPORTS) {
    test(`stays in one place with its bottom line on the landing page, the blog and the docs, at the top of the page and after scrolling, ${viewport.width} px wide`, async ({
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
    test(`puts the header and the footer in the site's frame, at the same width and place, on the landing page, the blog, the courses, the docs and a long docs page, ${viewport.width} px wide`, async ({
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
      await recordHeaderFrames(page)

      await header.getByRole("link", { exact: true, name: contentNavigation.header.docs }).click()
      await expect(page).toHaveURL(ROUTES.DOCS.INDEX)
      await expect(page.locator(`#${ELEMENT_IDS.DOCS_CONTENT}`)).toBeVisible()
      await header.getByRole("link", { exact: true, name: contentNavigation.header.blog }).click()
      await expect(page).toHaveURL(ROUTES.BLOG.INDEX)
      await expect(page.getByRole("heading", { level: 1, name: blog.index.title })).toBeVisible()

      const frames = await recordedHeaderFrames(page)
      const [first] = frames
      const placeOf = (frame?: HeaderFrame) => ({ header: frame?.header, navigation: frame?.navigation })
      const at = `${viewport.width} px`
      expect(
        frames.some(({ docs }) => docs),
        at,
      ).toBe(true)
      expect([...new Set(frames.map(({ path }) => path))], at).toStrictEqual([ROUTES.HOME, ROUTES.DOCS.INDEX, ROUTES.BLOG.INDEX])
      expect(first?.navigation, at).toHaveLength(4)
      expect(
        frames.map((frame) => placeOf(frame)),
        at,
      ).toStrictEqual(frames.map(() => placeOf(first)))
    }
  })
})

test.describe("the site header's links", () => {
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
    const header = await boxOf(page.getByRole("banner"))
    expect(await topOf(sidebarButton)).toBeGreaterThanOrEqual(header.y + header.height)
    await sidebarButton.click()
    await expect(page.locator("#nd-sidebar-mobile")).toBeVisible()
    await expect(page.locator("#nd-sidebar-mobile").getByRole("link", { exact: true, name: "Components and styling" })).toBeVisible()
  })

  for (const { current, path } of CURRENT_ENTRIES) {
    test(`marks ${current.length === 0 ? "no entry" : current.join(", ")} as the current section on ${path}`, async ({ page }) => {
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
    await new BasePage(page).open(`${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`)
    const header = page.getByRole("banner")

    await expect(header.getByRole("link", { exact: true, name: "Pricing" })).toHaveAttribute("aria-current", "page")
    await expect(header.getByRole("link", { exact: true, name: "Start building" })).not.toHaveAttribute("aria-current")
  })

  test("gives the logo a tap target of at least 24 by 24 pixels", async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await new BasePage(page).open(ROUTES.LICENCE)
    const logo = await boxOf(page.getByRole("banner").getByRole("link", { exact: true, name: "SaaSy Land" }))

    expect(logo.width).toBeGreaterThanOrEqual(MINIMUM_TARGET)
    expect(logo.height).toBeGreaterThanOrEqual(MINIMUM_TARGET)
  })
})

test.describe("the phone menu", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await new BasePage(page).open(ROUTES.HOME)
  })

  test("is a modal: focus moves to its close button and Tab stays inside, with nothing made inert", async ({ page }) => {
    await menuButton(page).focus()
    await page.keyboard.press("Enter")

    await expect(menu(page)).toBeVisible()
    await expect(menu(page)).toHaveAttribute("aria-modal", "true")
    await expect(menu(page).getByRole("button", { exact: true, name: "Close menu" })).toBeFocused()
    await expect(page.locator("[inert]")).toHaveCount(0)
    const focusable = await menu(page).locator("a[href], button").count()
    for (let step = 1; step <= focusable + 1; step += 1) {
      await page.keyboard.press("Tab")
      expect(await isInMenu(page), `Tab ${step} stays in the menu`).toBe(true)
    }

    for (let step = 1; step <= focusable + 1; step += 1) {
      await page.keyboard.press("Shift+Tab")
      expect(await isInMenu(page), `Shift+Tab ${step} stays in the menu`).toBe(true)
    }
  })

  test("returns focus to the menu button after Escape and after its close button", async ({ page }) => {
    await menuButton(page).click()
    await expect(menu(page)).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(menu(page)).toBeHidden()
    await expect(menuButton(page)).toBeFocused()

    await menuButton(page).click()
    await menu(page).getByRole("button", { exact: true, name: "Close menu" }).click()
    await expect(menu(page)).toBeHidden()
    await expect(menuButton(page)).toBeFocused()
  })

  test(
    "is all that assistive technology reaches while it is open, and gives the page back once it closes",
    { tag: CHROMIUM_TAG },
    async ({ page }) => {
      await menuButton(page).focus()
      await page.keyboard.press("Enter")
      await expect(menu(page)).toBeVisible()
      const withMenu = await exposedRoles(page)
      expect(withMenu).toContain("dialog")
      expect(withMenu).not.toContain("main")
      expect(withMenu).not.toContain("banner")

      await menu(page).getByRole("button", { exact: true, name: "Close menu" }).click()
      await expect(menu(page)).toBeHidden()
      const withoutMenu = await exposedRoles(page)
      expect(withoutMenu).toContain("banner")
      expect(withoutMenu).toContain("main")
      expect(withoutMenu).not.toContain("dialog")
    },
  )

  test("slides its links in with opacity and translate alone, and not at all for reduced motion", async ({ page }) => {
    const transitions = await transitionsOnOpen(page)
    expect(transitions.toSorted(codeUnitOrder)).toStrictEqual(["opacity", "translate"])
    await expect(menu(page)).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(menu(page)).toBeHidden()

    await page.emulateMedia({ reducedMotion: "reduce" })
    expect(await transitionsOnOpen(page)).toStrictEqual([])
    await expect(menu(page)).toBeVisible()
  })

  test("leads to the pricing section from its Start building call to action", async ({ page }) => {
    await menuButton(page).click()
    await menu(page).getByRole("link", { exact: true, name: "Start building" }).click()

    await expect(menu(page)).toBeHidden()
    await expect(page).toHaveURL(new RegExp(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}$`, "u"))
    await expect(page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`)).toBeInViewport()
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
    shown: (page: Page) => page.locator(`#${ELEMENT_IDS.DOCS_CONTENT} h1`),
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
    to: ROUTES.COURSES.INDEX,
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
    shown: (page: Page) => page.locator(`#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`),
    to: ROUTES.HOME,
  },
]

const HEADER_DESTINATIONS = [...new Set(PRELOADED_DESTINATIONS.map(({ to }) => to))]

const headerPagesAwayFrom = (path: string): string[] => HEADER_DESTINATIONS.filter((to) => to !== path)

const hydrateHeader = async (page: Page): Promise<void> => {
  await waitForHydration(page.getByRole("banner"))
}

const movePointer = async (page: Page): Promise<void> => {
  await page.mouse.move(NEAR_PAGE_CORNER.x, NEAR_PAGE_CORNER.y)
  await page.mouse.move(PAGE_CORNER.x, PAGE_CORNER.y)
}

const moveUntilPreloaded = async ({ page, path }: { readonly page: Page; readonly path: string }): Promise<void> => {
  await hydrateHeader(page)
  const preloads = await watchPreloads(page)
  await expect
    .poll(async () => {
      await movePointer(page)

      return preloads.pagesSinceOpen()
    })
    .toStrictEqual(expect.arrayContaining(headerPagesAwayFrom(path)))
}

const waitForHeaderPreloads = async ({ page, path }: { readonly page: Page; readonly path: string }): Promise<void> => {
  await new BasePage(page).open(path)
  await moveUntilPreloaded({ page, path })
}

const BUILD_AGE_DAYS = 7
const BUILD_AGES = [
  { age: 0, when: "just after the build" },
  { age: BUILD_AGE_DAYS * TIME.MILLISECONDS_PER_DAY, when: `${BUILD_AGE_DAYS} days after the build prerendered the page` },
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

    await expect(page.locator(`#${ELEMENT_IDS.DOCS_CONTENT} h1`)).toBeVisible()
    release()
  })

  for (const { age, when } of BUILD_AGES) {
    test(`are not loaded ahead of a click for a visitor who has turned on data saver, ${when}`, async ({ page }) => {
      const requests = serverFunctionRequests(page)
      await page.addInitScript(turnOnDataSaver)
      await page.clock.setSystemTime(Date.now() + age)

      await new BasePage(page).open(ROUTES.HOME)
      await hydrateHeader(page)
      const preloads = await watchPreloads(page)
      await movePointer(page)
      await waitUntilIdle(page)

      expect(await preloads.started()).toBe(0)
      expect(requests).toStrictEqual([])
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
      expect(hint).toContain(` href="${entry}"`)
      expect(hint?.toLowerCase()).toContain(`fetchpriority="${PRELOAD.ENTRY_PRIORITY}"`)
    })
  }

  test("neither hydration nor the router's preloads add a hint to the head", async ({ page }) => {
    await new BasePage(page).open(ROUTES.HOME)
    const preloaded = await page.evaluate(async (destinations) => {
      const { __TSR_ROUTER__: router } = globalThis.window
      if (router) {
        await Promise.all(destinations.map((to) => router.preloadRoute({ to })))

        return true
      }

      return false
    }, HEADER_DESTINATIONS)

    expect(preloaded).toBe(true)
    await expect(page.locator(`link[rel="${PRELOAD.MODULE_PRELOAD}"]`)).toHaveCount(1)
  })
})

test.describe("a page nothing interacts with", () => {
  test("loads none of the header's pages, also once it is idle, as in a Lighthouse run or a crawler's render, and they load once a pointer moves", async ({
    page,
  }) => {
    const requests = serverFunctionRequests(page)
    await new BasePage(page).open(ROUTES.HOME)
    const preloads = await watchPreloads(page)
    await waitUntilIdle(page)

    expect(await preloads.started()).toBe(0)
    expect(await preloads.pagesSinceOpen()).toStrictEqual([])
    expect(requests).toStrictEqual([])

    await moveUntilPreloaded({ page, path: ROUTES.HOME })
  })
})

test.describe("a link preloaded on hover", () => {
  test("opens its page without another server function call, because the click reads what the preload put in the query cache", async ({
    page,
  }) => {
    const course = `${ROUTES.COURSES.INDEX}/${TEST_COURSE.slug}`
    await waitForHeaderPreloads({ page, path: ROUTES.COURSES.INDEX })
    const requests = serverFunctionRequests(page)
    const preloads = await watchPreloads(page)
    const link = page.getByRole("main").locator(`a[href="${course}"]`).first()

    await link.hover()
    await expect.poll(() => requests.length).toBeGreaterThan(0)
    await expect.poll(preloads.pagesSinceOpen).toContain(course)
    requests.length = 0
    await link.click()

    await expect(page.getByRole("heading", { level: 1, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] })).toBeVisible()
    await new BasePage(page).waitForAppReady()
    expect(requests).toStrictEqual([])
  })
})
