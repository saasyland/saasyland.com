import type { Locator, Page } from "@playwright/test"
import { uiTranslations } from "fumadocs-ui/i18n"
import { readFileSync } from "node:fs"
import { setTimeout as delay } from "node:timers/promises"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import { readJson } from "~/src/lib/programs/read-json"
import { loadLocaleMessages } from "~/src/lib/translations/i18n-messages"
import { messageEntries } from "~/src/lib/translations/message-entries"

import { TEST_COURSE, TEST_QUALITY_CHAPTER } from "~/e2e/data/courses"
import { DESKTOP_VIEWPORT, LAPTOP_VIEWPORT, PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { boxOf } from "~/e2e/fixtures/box"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { pageRecord } from "~/e2e/fixtures/page-record"
import { expect, test } from "~/e2e/fixtures/test"
import { BasePage, tabToLinksKey } from "~/e2e/pages/base-page"
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const LOCALES = [I18N.SUPPORTED_LOCALE.PL_PL, I18N.SUPPORTED_LOCALE.DE_DE] as const satisfies readonly I18n["locale"][]
const VIEWPORTS = [DESKTOP_VIEWPORT, PHONE_VIEWPORT] as const
const WIDE_VIEWPORTS = [
  LAPTOP_VIEWPORT,
  DESKTOP_VIEWPORT,
  { height: 900, width: 1583 },
  { height: 1000, width: 1870 },
  { height: 1080, width: 1920 },
  { height: 1440, width: 2560 },
] as const
const PIXEL_TOLERANCE = 1
const SKIP_LINK_PADDING = "8px 12px"
const SITE_WIDTH = "--container-site"
const DOCS_FRAME = "#nd-docs-layout"
const DOCS_ARTICLE = "#nd-page"
const READING_MEASURE = { MAX: 80, MIN: 60 } as const
const MEASURE_SAMPLE = 100
const DOCS_SIDEBAR = "#nd-sidebar"
const DOCS_TABLE_OF_CONTENTS = "#nd-toc"
const DOCS_PAGE = `${ROUTES.DOCS.INDEX}/features/authentication`
const BLOG_POST = `${ROUTES.BLOG.INDEX}/better-t-stack-vs-saas-starter-kit`
const TAGGED_POST = "ai-coding-agents-repository-readiness"
const LONG_HEADING_PAGES = [
  { locale: I18N.SUPPORTED_LOCALE.DE_DE, path: `${ROUTES.BLOG.INDEX}/vercel-vs-cloudflare` },
  { locale: I18N.SUPPORTED_LOCALE.JA_JP, path: `${ROUTES.BLOG.INDEX}/ai-coding-agents-repository-readiness` },
  { locale: I18N.SUPPORTED_LOCALE.JA_JP, path: `${ROUTES.DOCS.INDEX}/architecture/providers` },
] as const
const JAPANESE_HEADING_PAGES = [
  `${ROUTES.BLOG.INDEX}/better-auth-vs-clerk-vs-authjs`,
  `${ROUTES.BLOG.INDEX}/ai-coding-agent-guardrails`,
  `${ROUTES.BLOG.INDEX}/ai-coding-agents-repository-readiness`,
  `${ROUTES.DOCS.INDEX}/features/authentication`,
  `${ROUTES.DOCS.INDEX}/architecture/delivery-layer`,
] as const
const JAPANESE_HEADINGS = ":is(.prose, .typeset) > :is(h2, h3)"
const JAPANESE_TITLES = "[data-slot=lesson-title], [data-slot=chapter-title]"
const JAPANESE_LISTS = [ROUTES.HOME, ROUTES.BLOG.INDEX, ROUTES.COURSES.INDEX] as const
const JAPANESE_LIST_TITLES = ":is(h1, h2, h3, h4, h5, h6, [data-slot$=title])"
const WELL_BROKEN = { wordBreaks: [], wrongStarts: [] } as const
const COURSE_BLOCK = "#toolkit article"
const DOCS_MENU = "nd-sidebar-mobile"
const SONNER_HOTKEY = "alt+T"
const STICKY_BARS = 2
const CONTENT_HOLD_MS = 1500
const REMOVED_CONTENT = "__removedContent"
const SERVER_CONTENT = "__serverContent"
const HYDRATING_DOCS_PAGES = [
  { chunk: new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}authentication\.en-US-[\w-]+\.js$`, "u"), path: DOCS_PAGE },
  { chunk: new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}index\.en-US-[\w-]+\.js$`, "u"), path: ROUTES.DOCS.INDEX },
] as const
const SKIP_LINK_PAGES = [
  { contentId: ELEMENT_IDS.DOCS_CONTENT, path: DOCS_PAGE },
  { contentId: ELEMENT_IDS.SITE_CONTENT, path: BLOG_POST },
  { contentId: ELEMENT_IDS.SITE_CONTENT, path: ROUTES.HOME },
] as const

const NOTES = /(?:\([^()]*\))+$/u
const FUMADOCS_ENGLISH = [...new Set(uiTranslations().keys.map((key) => key.replace(NOTES, "")))]
const SNAPSHOT_LINE = /^\s*- (?<role>[a-z]+)(?: "(?<name>[^"]*)")?[^:]*(?:: (?<text>.+))?/u
const NAMED_ROLES = new Set(["button", "combobox", "heading", "navigation", "region", "searchbox", "text", "textbox"])
const TAGS_BLOCK = /^tags:\n(?<block>(?: {2}- .+\n)+)/mu
const TAG_ITEM = /^ {2}- /u
const TITLE_LINE = /^title: "(?<title>.+)"$/mu

const messageFile = ({ locale, namespace }: { readonly locale: I18n["locale"]; readonly namespace: string }): string =>
  `messages/${locale}/${namespace}.json`

const ownMessages = (locale: I18n["locale"]): Set<string> =>
  new Set(messageEntries(loadLocaleMessages({ locale })).map(([, message]) => message))

const fumadocsEnglishIn = ({ name, role }: { readonly name: string; readonly role: string }): string[] =>
  FUMADOCS_ENGLISH.filter((english) => name === english || (role === "button" && name.startsWith(`${english} `)))

const untranslatedFumadocsNames = async ({ locale, page }: { readonly locale: I18n["locale"]; readonly page: Page }): Promise<string[]> => {
  const own = ownMessages(locale)
  const snapshot = await page.locator("body").ariaSnapshot()

  return snapshot
    .split("\n")
    .flatMap((line) => {
      const { name = "", role = "", text = "" } = SNAPSHOT_LINE.exec(line)?.groups ?? {}
      if (NAMED_ROLES.has(role)) {
        return [name, text].filter(Boolean).map((value) => ({ name: value.trim(), role }))
      }

      return []
    })
    .filter((entry) => fumadocsEnglishIn(entry).some((english) => !own.has(english)))
    .map(({ name, role }) => `${role} "${name}"`)
}

const postSource = ({ locale, slug }: { readonly locale: I18n["locale"]; readonly slug: string }): string =>
  readFileSync(`content/blog/${slug}.${locale}.mdx`, "utf8")

const titleOf = ({ locale, slug }: { readonly locale: I18n["locale"]; readonly slug: string }): string =>
  TITLE_LINE.exec(postSource({ locale, slug }))?.groups?.["title"] ?? ""

const tagsOf = ({ locale, slug }: { readonly locale: I18n["locale"]; readonly slug: string }): string[] =>
  (TAGS_BLOCK.exec(postSource({ locale, slug }))?.groups?.["block"] ?? "")
    .split("\n")
    .filter((line) => TAG_ITEM.test(line))
    .map((line) => line.replace(TAG_ITEM, "").trim())

const visit = async ({ page, path }: { readonly page: Page; readonly path: string }): Promise<void> => {
  const app = new BasePage(page)
  await app.open(path)
  await waitForHydration(page.getByRole("main"))
}

interface Heading {
  readonly starts: readonly number[]
  readonly text: string
}

const japaneseLines = ({ scope, selector }: { readonly scope: Locator; readonly selector: string }) =>
  scope.evaluate((root, titles) => {
    const LEADING_PARTICLES = new Set(["に", "と", "を", "で"])
    const NEVER_FIRST = /[、。，．・：；？！ー々ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮヵヶ）」』】〉》〕］｝]/u
    const words = new Intl.Segmenter("ja", { granularity: "word" })
    const range = document.createRange()

    const lineStarts = (heading: Element): number[] => {
      const characters: { offset: number; rect: DOMRect }[] = []
      const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT)
      let offset = 0
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const text = node.textContent ?? ""
        for (let index = 0; index < text.length; index += 1) {
          range.setStart(node, index)
          range.setEnd(node, index + 1)

          const [rect] = range.getClientRects()
          if (rect && rect.width > 0) {
            characters.push({ offset: offset + index, rect })
          }
        }

        offset += text.length
      }

      return characters
        .filter(({ rect }, index) => Math.abs(rect.top - (characters[index - 1]?.rect ?? rect).top) > rect.height / 2)
        .map((character) => character.offset)
    }

    const phraseBreaks = (heading: HTMLElement): number[] => {
      const { cssText } = heading.style
      heading.style.overflowWrap = "normal"
      const starts = lineStarts(heading)
      heading.style.cssText = cssText

      return starts
    }

    const breaksOf = (heading: HTMLElement): number[] => {
      const phrases = phraseBreaks(heading)

      return lineStarts(heading).filter((start) => phrases.includes(start))
    }

    const wrongStarts = ({ starts, text }: Heading): string[] =>
      starts.filter((start) => NEVER_FIRST.test(text.charAt(start))).map((start) => `${text}: ${text.charAt(start)} starts a line`)

    const wordBreaks = ({ starts, text }: Heading): string[] =>
      [...words.segment(text)]
        .filter(({ isWordLike }) => isWordLike === true)
        .flatMap(({ index, segment }) =>
          starts
            .filter((start) => start > index && start < index + segment.length)
            .filter((start) => !LEADING_PARTICLES.has(segment.slice(0, start - index)))
            .map((start) => `${text}: ${segment.slice(0, start - index)}|${segment.slice(start - index)}`),
        )

    const headings = [...root.querySelectorAll<HTMLElement>(titles)].map((heading) => ({
      starts: breaksOf(heading),
      text: heading.textContent,
    }))

    return {
      wordBreaks: CSS.supports("word-break", "auto-phrase") ? headings.flatMap((heading) => wordBreaks(heading)) : [],
      wrongStarts: headings.flatMap((heading) => wrongStarts(heading)),
    }
  }, selector)

const edgesOf = (locator: Locator): Promise<{ bottom: number; left: number; right: number; top: number }> =>
  locator.evaluate((element) => {
    const { bottom, left, right, top } = element.getBoundingClientRect()

    return { bottom, left, right, top }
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

const measureOf = (page: Page): Promise<number> =>
  page
    .locator(`${DOCS_ARTICLE} p`)
    .nth(1)
    .evaluate((paragraph, sample) => {
      const zeros = document.createElement("span")
      zeros.style.font = getComputedStyle(paragraph).font
      zeros.style.position = "absolute"
      zeros.textContent = "0".repeat(sample)
      document.body.append(zeros)
      const characterWidth = zeros.getBoundingClientRect().width / sample
      zeros.remove()

      return paragraph.getBoundingClientRect().width / characterWidth
    }, MEASURE_SAMPLE)

const stickyBars = (page: Page): Promise<{ count: number; covered: number }> =>
  page.evaluate(() => {
    const bars = [...document.querySelectorAll<HTMLElement>("body *")]
      .filter((element) => {
        const style = getComputedStyle(element)
        const box = element.getBoundingClientRect()
        const isPinned = ["fixed", "sticky"].includes(style.position)
        const isShown = style.display !== "none" && style.visibility !== "hidden"
        const isTopBar = box.height > 0 && box.width > window.innerWidth / 2 && box.top < window.innerHeight / 4 && box.bottom > 0

        return isPinned && isShown && isTopBar
      })
      .map((element) => element.getBoundingClientRect())
      .toSorted((first, second) => first.top - second.top)
    let covered = 0
    let count = 0
    for (const bar of bars) {
      if (bar.top <= covered + 1 && bar.bottom > covered) {
        covered = bar.bottom
        count += 1
      }
    }

    return { count, covered }
  })

for (const locale of LOCALES) {
  test.describe(`${locale} docs and blog`, () => {
    for (const viewport of VIEWPORTS) {
      test(`name every Fumadocs control and the notifications in ${locale} at ${viewport.width} px`, async ({ page }) => {
        await page.setViewportSize(viewport)
        for (const path of [DOCS_PAGE, BLOG_POST]) {
          await visit({ page, path: localizePathname({ locale, pathname: path }) })
          await expect(page.getByRole("main")).toBeVisible()
          expect(await untranslatedFumadocsNames({ locale, page }), path).toStrictEqual([])
        }

        const { label } = readJson({
          path: messageFile({ locale, namespace: NAMESPACES.COMPONENTS.SHADCN.SONNER }),
          schema: e2eZodSchemas.sonnerMessages,
        })
        await expect(page.getByRole("region", { name: `${label} ${SONNER_HOTKEY}` })).toHaveCount(1)
      })
    }

    test(`give ${locale} docs, blog and landing pages one skip link, first in the tab order, that moves focus to the content`, async ({
      browserName,
      page,
    }) => {
      const { skipToContent } = readJson({
        path: messageFile({ locale, namespace: NAMESPACES.COMPONENTS.CUSTOM.NAVIGATION }),
        schema: e2eZodSchemas.siteNavigationMessages,
      })
      for (const { contentId, path } of SKIP_LINK_PAGES) {
        await visit({ page, path: localizePathname({ locale, pathname: path }) })
        const missing = await page
          .locator('a[href^="#"]')
          .evaluateAll((links) =>
            links
              .map((link) => decodeURIComponent(link.getAttribute("href") ?? ""))
              .filter((href) => href.length > 1 && !document.querySelector(`#${CSS.escape(href.slice(1))}`)),
          )
        expect(missing, path).toStrictEqual([])
        const skipLink = page.getByRole("link", { exact: true, name: skipToContent })
        await expect(skipLink, path).toHaveCount(1)
        await expect(skipLink, path).toHaveAttribute("href", `#${contentId}`)
        await expect(page.getByRole("link").and(page.locator(`a[href="#${contentId}"]`)), path).toHaveCount(1)

        await page.keyboard.press(tabToLinksKey(browserName))
        await expect(skipLink, path).toBeFocused()
        const box = await boxOf(skipLink)
        expect(box.width, path).toBeGreaterThan(PIXEL_TOLERANCE)
        expect(box.height, path).toBeGreaterThan(PIXEL_TOLERANCE)
        await expect(skipLink, path).toHaveCSS("padding", SKIP_LINK_PADDING)

        await page.keyboard.press("Enter")
        await expect(page, path).toHaveURL(new RegExp(`#${contentId}$`, "u"))
        await page.keyboard.press(tabToLinksKey(browserName))
        expect(await page.evaluate((id) => Boolean(document.activeElement?.closest(`#${id}`)), contentId), path).toBe(true)
      }
    })

    test(`show ${locale} blog tags in the page's language`, async ({ page }) => {
      const { tags } = readJson({ path: messageFile({ locale, namespace: NAMESPACES.PAGES.BLOG }), schema: e2eZodSchemas.blogMessages })
      const labels = tagsOf({ locale, slug: TAGGED_POST }).map((tag) => tags[tag])
      expect(labels.length).toBeGreaterThan(0)
      const search = new URLSearchParams({ q: titleOf({ locale, slug: TAGGED_POST }) })
      await visit({ page, path: `${localizePathname({ locale, pathname: ROUTES.BLOG.INDEX })}?${search.toString()}` })
      await expect(page.getByText(labels.join(" · "), { exact: true }).first()).toBeVisible()
    })
  })
}

test.describe("a docs page while it hydrates", () => {
  for (const viewport of VIEWPORTS) {
    for (const { chunk, path } of HYDRATING_DOCS_PAGES) {
      test(`keeps the server's main element and article on ${path} at ${viewport.width} px while its content arrives late`, async ({
        page,
      }) => {
        await page.setViewportSize(viewport)
        await page.route(chunk, async (route) => {
          await delay(CONTENT_HOLD_MS)
          await route.continue()
        })
        await page.addInitScript(
          ({ content, removed, server }) => {
            const removals: string[] = []
            Reflect.set(globalThis, removed, removals)
            new MutationObserver((records) => {
              for (const { removedNodes } of records) {
                for (const node of removedNodes) {
                  if (node instanceof Element && (node.matches(content) || node.querySelector(content))) {
                    removals.push(node.outerHTML.slice(0, 120))
                  }
                }
              }
            }).observe(document, { childList: true, subtree: true })
            document.addEventListener("DOMContentLoaded", () => {
              Reflect.set(globalThis, server, document.querySelector("main"))
            })
          },
          { content: `main, ${DOCS_ARTICLE}`, removed: REMOVED_CONTENT, server: SERVER_CONTENT },
        )

        await visit({ page, path })
        await waitForHydration(page.locator(DOCS_ARTICLE))

        expect(await pageRecord({ key: REMOVED_CONTENT, page, schema: e2eZodSchemas.texts })).toStrictEqual([])
        expect(await page.evaluate((server) => Reflect.get(globalThis, server) === document.querySelector("main"), SERVER_CONTENT)).toBe(
          true,
        )
      })
    }
  }
})

test.describe("docs on a wide screen", () => {
  for (const viewport of WIDE_VIEWPORTS) {
    test(`give the docs the site's frame, line the sidebar and the table of contents up with the header, and fill the space between them with a readable article at ${viewport.width} px`, async ({
      page,
    }) => {
      const { sidebar } = readJson({
        path: messageFile({ locale: I18N.DEFAULT_LOCALE, namespace: NAMESPACES.FUMADOCS }),
        schema: e2eZodSchemas.fumadocsMessages,
      })
      const { getStarted } = readJson({
        path: messageFile({ locale: I18N.DEFAULT_LOCALE, namespace: NAMESPACES.COMPONENTS.CUSTOM.NAVIGATION }),
        schema: e2eZodSchemas.siteNavigationMessages,
      })
      await page.setViewportSize(viewport)
      await visit({ page, path: DOCS_PAGE })
      const banner = page.getByRole("banner")
      const logo = await edgesOf(banner.getByRole("link", { exact: true, name: APP_NAME }))
      const callToAction = await edgesOf(banner.getByRole("link", { exact: true, name: getStarted }))
      const header = await edgesOf(banner)

      await test.step("the docs share the header's frame, and the article has a readable measure", async () => {
        const navigation = await edgesOf(banner.getByRole("navigation"))
        const frame = await edgesOf(page.locator(DOCS_FRAME))
        const siteWidth = await tokenWidth({ page, token: SITE_WIDTH })
        const measure = await measureOf(page)
        expect(Math.abs(frame.left - navigation.left)).toBeLessThanOrEqual(PIXEL_TOLERANCE)
        expect(Math.abs(frame.right - navigation.right)).toBeLessThanOrEqual(PIXEL_TOLERANCE)
        expect(Math.abs(navigation.right - navigation.left - Math.min(siteWidth, header.right - header.left))).toBeLessThanOrEqual(
          PIXEL_TOLERANCE,
        )
        expect(measure).toBeGreaterThanOrEqual(READING_MEASURE.MIN)
        expect(measure).toBeLessThanOrEqual(READING_MEASURE.MAX)
      })

      const expectLinedUp = async (moment: string): Promise<void> => {
        const docsSidebar = await edgesOf(page.locator(DOCS_SIDEBAR))
        const tableOfContents = await edgesOf(page.locator(DOCS_TABLE_OF_CONTENTS))
        const article = await edgesOf(page.locator(DOCS_ARTICLE))
        await expect(page.locator(DOCS_SIDEBAR), moment).toBeInViewport()
        expect(Math.abs(docsSidebar.left - logo.left), moment).toBeLessThanOrEqual(PIXEL_TOLERANCE)
        expect(Math.abs(tableOfContents.right - callToAction.right), moment).toBeLessThanOrEqual(PIXEL_TOLERANCE)
        expect(Math.abs(docsSidebar.top - header.bottom), moment).toBeLessThanOrEqual(PIXEL_TOLERANCE)
        expect(Math.abs(article.left - docsSidebar.right), moment).toBeLessThanOrEqual(PIXEL_TOLERANCE)
        expect(Math.abs(tableOfContents.left - article.right), moment).toBeLessThanOrEqual(PIXEL_TOLERANCE)
      }

      await expectLinedUp("at the top of the page")
      await page.evaluate(() => {
        window.scrollTo({ behavior: "instant", top: window.innerHeight / 2 })
      })
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
      await expectLinedUp("after scrolling")
      await expect(page.locator(DOCS_SIDEBAR).getByRole("button", { exact: true, name: sidebar.collapse })).toHaveCount(0)
    })
  }
})

test.describe("docs on a phone", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
  })

  test("keep the site header and one docs bar on screen, with one button for the docs navigation", async ({ page }) => {
    const { sidebar } = readJson({
      path: messageFile({ locale: I18N.DEFAULT_LOCALE, namespace: NAMESPACES.FUMADOCS }),
      schema: e2eZodSchemas.fumadocsMessages,
    })
    const { header } = readJson({
      path: messageFile({ locale: I18N.DEFAULT_LOCALE, namespace: NAMESPACES.NAVIGATION.CONTENT }),
      schema: e2eZodSchemas.contentNavigationMessages,
    })
    await visit({ page, path: DOCS_PAGE })
    await page.locator(`#${ELEMENT_IDS.DOCS_CONTENT} h2`).nth(1).scrollIntoViewIfNeeded()
    const banner = await boxOf(page.getByRole("banner"))
    const docsBar = await boxOf(page.getByRole("navigation", { exact: true, name: header.docs }).locator("header"))
    const { count, covered } = await stickyBars(page)
    expect(count).toBe(STICKY_BARS)
    expect(covered).toBeLessThanOrEqual(banner.height + docsBar.height)
    await expect(page.locator(`[aria-controls="${DOCS_MENU}"]:visible`)).toHaveCount(1)
    await page.getByRole("button", { exact: true, name: sidebar.open }).click()
    await expect(page.locator(`#${DOCS_MENU}`)).toBeVisible()
  })

  test("build the docs menu only while it is open", async ({ page }) => {
    const { sidebar } = readJson({
      path: messageFile({ locale: I18N.DEFAULT_LOCALE, namespace: NAMESPACES.FUMADOCS }),
      schema: e2eZodSchemas.fumadocsMessages,
    })
    await visit({ page, path: DOCS_PAGE })
    await expect(page.locator(DOCS_SIDEBAR)).toHaveCount(0)
    await expect(page.locator(`#${DOCS_MENU}`)).toHaveCount(0)
    await page.getByRole("button", { exact: true, name: sidebar.open }).click()
    await expect(page.locator(`#${DOCS_MENU}`)).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.locator(`#${DOCS_MENU}`)).toHaveCount(0)
    await expect(page.getByRole("button", { exact: true, name: sidebar.open })).toBeVisible()
  })

  test("end every docs page with the site footer", async ({ page }) => {
    await visit({ page, path: DOCS_PAGE })
    await expect(page.getByRole("contentinfo")).toHaveCount(1)
    await page.getByRole("contentinfo").scrollIntoViewIfNeeded()
    await expect(page.getByRole("contentinfo")).toBeVisible()
  })

  test("break no Japanese heading of a post or docs page inside a word", async ({ page }) => {
    for (const path of JAPANESE_HEADING_PAGES) {
      const pathname = localizePathname({ locale: I18N.SUPPORTED_LOCALE.JA_JP, pathname: path })
      await new BasePage(page).open(pathname)
      await page.evaluate(async () => {
        await document.fonts.ready
      })

      const main = page.getByRole("main")
      await expect(main.locator(JAPANESE_HEADINGS), pathname).not.toHaveCount(0)
      expect(await japaneseLines({ scope: main, selector: JAPANESE_HEADINGS }), pathname).toStrictEqual(WELL_BROKEN)
    }
  })

  test("keep a docs page or post inside the screen when a heading holds a German word or a Japanese phrase wider than the column", async ({
    page,
  }) => {
    for (const { locale, path } of LONG_HEADING_PAGES) {
      const pathname = localizePathname({ locale, pathname: path })
      await new BasePage(page).open(pathname)
      await page.evaluate(async () => {
        await document.fonts.ready
      })

      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
        pathname,
      ).toBeLessThanOrEqual(0)
    }
  })
})

test.describe("titles on a phone", () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
  })

  test("start no line of a Japanese title with a character that never comes first", async ({ page }) => {
    for (const path of JAPANESE_LISTS) {
      const pathname = localizePathname({ locale: I18N.SUPPORTED_LOCALE.JA_JP, pathname: path })
      await new BasePage(page).open(pathname)
      await page.evaluate(async () => {
        await document.fonts.ready
      })
      const main = page.getByRole("main")
      await expect(main.locator(JAPANESE_LIST_TITLES), pathname).not.toHaveCount(0)
      const { wrongStarts } = await japaneseLines({ scope: main, selector: JAPANESE_LIST_TITLES })

      expect(wrongStarts, pathname).toStrictEqual([])
    }
  })

  test("break no Japanese lesson or chapter title of the landing page's course block or a course page inside a word", async ({ page }) => {
    const fontsReady = (): Promise<void> =>
      page.evaluate(async () => {
        await document.fonts.ready
      })

    await visit({ page, path: localizePathname({ locale: I18N.SUPPORTED_LOCALE.JA_JP, pathname: ROUTES.HOME }) })
    await page.locator(COURSE_BLOCK).nth(1).scrollIntoViewIfNeeded()
    const tile = page
      .locator(COURSE_BLOCK)
      .getByRole("listitem")
      .filter({ has: page.getByRole("link", { exact: true, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.JA_JP] }) })
    await expect(tile.locator(JAPANESE_TITLES).first()).toBeVisible()
    await fontsReady()
    expect(await japaneseLines({ scope: tile, selector: JAPANESE_TITLES }), "the landing page's course block").toStrictEqual(WELL_BROKEN)

    const coursePath = localizePathname({ locale: I18N.SUPPORTED_LOCALE.JA_JP, pathname: `${ROUTES.COURSES.INDEX}/${TEST_COURSE.slug}` })
    await visit({ page, path: coursePath })
    await page.getByRole("button", { name: TEST_QUALITY_CHAPTER.title[I18N.SUPPORTED_LOCALE.JA_JP] }).click()
    await expect(page.getByRole("main").locator(JAPANESE_TITLES).last()).toBeVisible()
    await fontsReady()
    expect(await japaneseLines({ scope: page.getByRole("main"), selector: JAPANESE_TITLES }), coursePath).toStrictEqual(WELL_BROKEN)
  })
})
