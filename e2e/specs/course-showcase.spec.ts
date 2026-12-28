import type { Locator, Page, Route, ViewportSize } from "@playwright/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { COURSE } from "~/src/modules/course/course.constants"

import {
  TEST_ACCOUNT_LESSON,
  TEST_COURSE,
  TEST_LESSONS,
  TEST_LESSON_WITHOUT_VIDEO,
  TEST_PAID_LESSON,
  TEST_PREVIEW_LESSON,
  testLessonPath,
} from "~/e2e/data/courses"
import { LAPTOP_VIEWPORT, PHONE_VIEWPORT, SMALL_PHONE_VIEWPORT, TABLET_VIEWPORT } from "~/e2e/data/viewports"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { BADGE_INK_TOLERANCE_PX, META_ROW_TOLERANCE_PX, TITLE_GAP_TOLERANCE_PX, badgeLayout } from "~/e2e/fixtures/badge-layout"
import { paintFrames } from "~/e2e/fixtures/frames"
import { SERVER_FUNCTIONS } from "~/e2e/fixtures/server-functions"
import { expect, test } from "~/e2e/fixtures/test"
import { tabToLinksKey } from "~/e2e/pages/base-page"
import type { LandingPage } from "~/e2e/pages/landing-page"

const OVERLONG_TITLE_REPEATS = 12
const overlong = (title: string): string => Array.from({ length: OVERLONG_TITLE_REPEATS }, () => title).join(" ")
const OVERLONG_COURSE_TITLE = overlong(TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US])
const OVERLONG_LESSON_TITLE = overlong(TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US])
const LAYOUT_SHIFTS_KEY = "__layoutShifts"
const NO_COURSES = /^No course is published yet/u
const SHOWCASE_FIELD = '"lessonCount"'
const META_GAP_PX = 8
const SUBPIXEL_ROUNDING_PX = 1
const BADGE_VIEWPORTS = [LAPTOP_VIEWPORT, TABLET_VIEWPORT, PHONE_VIEWPORT] as const

const SHOWCASE_TILE_VIEWPORTS = [
  { shownLessons: COURSE.SHOWCASE.PHONE_LESSONS, viewport: SMALL_PHONE_VIEWPORT },
  { shownLessons: COURSE.SHOWCASE.PHONE_LESSONS, viewport: PHONE_VIEWPORT },
  { shownLessons: COURSE.SHOWCASE.LESSONS, viewport: TABLET_VIEWPORT },
  { shownLessons: COURSE.SHOWCASE.LESSONS, viewport: { height: 720, width: 1280 } },
] as const

const PHONE_TILE_VIEWPORTS = [SMALL_PHONE_VIEWPORT, PHONE_VIEWPORT] as const

const MORE_LESSONS = /^\+ (?<count>\d+)\smore lessons?$/u

const COURSE_BLOCK_VIEWPORTS = [
  { maxEmptyLines: 1, name: "desktop", viewport: { height: 720, width: 1280 } },
  { maxEmptyLines: 3, name: "phone", viewport: PHONE_VIEWPORT },
] as const

const respondWithNoCourses = async (request: Route): Promise<void> => {
  const response = await request.fetch()

  const body = await response.text()
  if (body.includes(SHOWCASE_FIELD)) {
    await request.fulfill({ json: { result: [] } })

    return
  }

  await request.fulfill({ response })
}

const openShowcase = async ({
  landingPage,
  page,
  viewport,
}: {
  readonly landingPage: LandingPage
  readonly page: Page
  readonly viewport: ViewportSize
}): Promise<Locator> => {
  await page.setViewportSize(viewport)
  await landingPage.goto()
  const showcase = landingPage.courseShowcase()
  await showcase.scrollIntoViewIfNeeded()
  await expect(showcase.getByRole("link", { exact: true, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] })).toBeVisible()
  await page.evaluate(async () => {
    await document.fonts.ready
  })

  return showcase
}

const COURSE_BLOCK_OUTCOMES = [
  {
    filled: (showcase: Locator) => showcase.getByRole("link", { exact: true, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] }),
    name: "the courses arrive",
    settle: (request: Route) => request.continue(),
  },
  {
    filled: (showcase: Locator) => showcase.getByText(/^The courses could not be loaded/u),
    name: "the courses cannot be loaded",

    settle: (request: Route) =>
      request.fulfill({ body: ERROR_CODES.TOO_MANY_REQUESTS, contentType: "text/plain", status: HTTP.STATUS.TOO_MANY_REQUESTS }),
  },
  {
    filled: (showcase: Locator) => showcase.getByText(NO_COURSES),
    name: "no course is published",
    settle: respondWithNoCourses,
  },
] as const

const measureCourses = (article: Element) => {
  const section = article.children.item(2)

  const content = section?.firstElementChild
  if (section && content) {
    const style = getComputedStyle(section)

    return {
      children: section.childElementCount,
      content: content.getBoundingClientRect().height,
      inner: section.getBoundingClientRect().height - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom),
      line: Number.parseFloat(getComputedStyle(content).lineHeight),
    }
  }

  throw new Error("The course showcase has no section of courses to measure")
}

const tileHeights = (article: Element): number[] => {
  const grid = article.children.item(2)?.firstElementChild?.firstElementChild
  if (grid) {
    return [...grid.children].flatMap((tile) =>
      tile instanceof HTMLElement && tile.offsetHeight > 0 ? [tile.getBoundingClientRect().height] : [],
    )
  }

  throw new Error("The course showcase has no tiles to measure")
}

const recordLayoutShifts = (key: string): void => {
  const shifts: number[] = []
  Reflect.set(globalThis, key, shifts)
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      shifts.push(entry.startTime)
    }
  }).observe({ buffered: true, type: "layout-shift" })
}

const glowOf = (item: Locator): Locator => item.locator(":scope > [aria-hidden]")

test.describe("the courses on the landing page", () => {
  test("course showcase lists real courses with their open and locked lessons", async ({ landingPage, page }) => {
    await landingPage.goto()
    const showcase = landingPage.courseShowcase()
    await showcase.scrollIntoViewIfNeeded()

    await expect(showcase.getByRole("link", { exact: true, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] })).toHaveAttribute(
      "href",
      `/courses/${TEST_COURSE.slug}`,
    )
    const tile = showcase
      .getByRole("listitem")
      .filter({ has: page.getByRole("link", { exact: true, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] }) })
    await expect(tile.getByText(`3 of ${TEST_LESSONS.length} lessons ready`)).toBeVisible()
    await expect(tile.getByRole("link", { name: `${TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US]} Free preview` })).toBeVisible()
    await expect(
      tile.getByRole("link", { name: `${TEST_ACCOUNT_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US]} Locked: free with an account` }),
    ).toContainText("Free with an account")
    await expect(
      tile.getByRole("link", { name: `${TEST_PAID_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US]} Locked: included with Complete` }),
    ).toBeVisible()
    await expect(
      tile.getByRole("link", { name: new RegExp(`^${TEST_LESSON_WITHOUT_VIDEO.title[I18N.SUPPORTED_LOCALE.EN_US]}`, "u") }),
    ).toHaveAttribute("href", testLessonPath(TEST_LESSON_WITHOUT_VIDEO.slug))
    await expect(
      tile.getByRole("listitem").filter({ hasText: TEST_LESSON_WITHOUT_VIDEO.title[I18N.SUPPORTED_LOCALE.EN_US] }),
    ).toContainText("Coming soon")
    await expect(tile.locator("[data-slot=lesson-number]")).toHaveText(["01", "02", "03", "04", "05", "06"])
    await expect(tile.getByRole("link", { name: /more lessons?$/u })).toHaveCount(0)
    await expect(showcase.getByRole("link", { name: "Browse all courses" })).toHaveAttribute("href", "/courses")

    await tile.getByRole("link", { name: new RegExp(`^${TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US]}`, "u") }).click()
    await expect(page).toHaveURL(testLessonPath(TEST_PREVIEW_LESSON.slug))
    await expect(page.getByRole("heading", { level: 1, name: TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US] })).toBeVisible()
  })

  test("the course showcase lights its tile under the pointer or the keyboard, and the background of any lesson under the pointer, as the course page does", async ({
    browserName,
    landingPage,
    page,
  }) => {
    await landingPage.goto()
    const showcase = landingPage.courseShowcase()
    await showcase.scrollIntoViewIfNeeded()
    const title = showcase.getByRole("link", { exact: true, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] })
    const tile = showcase
      .getByRole("listitem")
      .filter({ has: page.getByRole("link", { exact: true, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] }) })
    const free = tile.getByRole("listitem").filter({ hasText: TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US] })
    const recording = tile.getByRole("listitem").filter({ hasText: TEST_LESSON_WITHOUT_VIDEO.title[I18N.SUPPORTED_LOCALE.EN_US] })
    const freeLink = free.getByRole("link")
    const recordingLink = recording.getByRole("link")
    const resting = await freeLink.evaluate((element) => getComputedStyle(element).backgroundColor)

    await test.step("the pointer lights the tile and only the lesson under it", async () => {
      await free.hover()
      await expect(glowOf(tile)).toHaveCSS("opacity", "1")
      await expect(freeLink).not.toHaveCSS("background-color", resting)
      await recording.hover()
      await expect(recordingLink).not.toHaveCSS("background-color", resting)
      await expect(freeLink).toHaveCSS("background-color", resting)
      await expect(glowOf(tile)).toHaveCSS("opacity", "1")
    })

    await test.step("both go dark when the pointer leaves", async () => {
      await page.mouse.move(0, 0)
      await expect(glowOf(tile)).toHaveCount(0)
      await expect(recordingLink).toHaveCSS("background-color", resting)
    })

    await test.step("the keyboard lights the tile from its title and from a lesson", async () => {
      const tab = tabToLinksKey(browserName)
      await freeLink.focus()
      await page.keyboard.press(`Shift+${tab}`)
      await expect(title).toBeFocused()
      await expect(glowOf(tile)).toHaveCSS("opacity", "1")
      await page.keyboard.press(tab)
      await expect(freeLink).toBeFocused()
      await expect(freeLink).toHaveCSS("outline-style", "solid")
      await expect(glowOf(tile)).toHaveCSS("opacity", "1")
    })
  })

  test("course tour plays in place from its poster", async ({ landingPage }) => {
    await landingPage.goto()
    const showcase = landingPage.courseShowcase()
    const video = showcase.getByLabel("Tour of the course pages")
    await showcase.scrollIntoViewIfNeeded()
    await expect(video).toHaveCount(0)

    await showcase.getByRole("button", { name: "Play the tour of the course pages" }).click()

    await expect(video).toBeFocused()
    await expect(video).toHaveAttribute("controls")
    await expect.poll(() => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0)
    await expect(showcase.locator("picture")).toBeHidden()
  })
})

test.describe("the layout of the courses on the landing page", () => {
  test("each lesson in the course showcase centres its badge's label in the badge, on one line or wrapped on a phone, level with its length and the same gap below its title", async ({
    landingPage,
    page,
  }) => {
    for (const viewport of BADGE_VIEWPORTS) {
      const showcase = await openShowcase({ landingPage, page, viewport })

      const tile = showcase
        .getByRole("listitem")
        .filter({ has: page.getByRole("link", { exact: true, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] }) })
      const layout = await badgeLayout(tile)
      const label = `${viewport.width}px`
      expect(layout.badges, label).toBeGreaterThan(0)
      expect(layout.inkOffset, label).toBeLessThanOrEqual(BADGE_INK_TOLERANCE_PX)
      expect(layout.metaDrift, label).toBeLessThanOrEqual(META_ROW_TOLERANCE_PX)
      expect(layout.titleGaps.length, label).toBeGreaterThan(0)
      for (const gap of layout.titleGaps) {
        expect(Math.abs(gap - META_GAP_PX), label).toBeLessThanOrEqual(TITLE_GAP_TOLERANCE_PX)
      }
    }
  })

  test("each lesson in the course showcase shows its whole title, wrapping it rather than cutting it short", async ({
    landingPage,
    page,
  }) => {
    for (const { viewport } of SHOWCASE_TILE_VIEWPORTS) {
      const showcase = await openShowcase({ landingPage, page, viewport })

      const cut = await showcase
        .locator("[data-slot=lesson-title]")
        .evaluateAll(
          (titles, rounding) =>
            titles
              .filter((title) => title.scrollWidth > title.clientWidth || title.scrollHeight > title.clientHeight + rounding)
              .map((title) => title.textContent),
          SUBPIXEL_ROUNDING_PX,
        )
      expect(cut, `${viewport.width}px`).toStrictEqual([])
    }
  })

  test("each course in the course showcase shows its whole title and every fact, wrapping them rather than cutting or fading them", async ({
    landingPage,
    page,
  }) => {
    for (const { viewport } of SHOWCASE_TILE_VIEWPORTS) {
      const showcase = await openShowcase({ landingPage, page, viewport })

      const hidden = await showcase
        .getByRole("heading", { exact: true, level: 4, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] })
        .locator("..")
        .evaluate((header) =>
          [...header.querySelectorAll("*")]
            .filter((element): element is HTMLElement => element instanceof HTMLElement && Boolean(element.innerText.trim()))
            .filter((element) => {
              const style = getComputedStyle(element)
              const clips =
                style.overflowX !== "visible" && (element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight)

              return clips || style.maskImage !== "none"
            })
            .map((element) => element.textContent),
        )
      expect(hidden, `${viewport.width}px`).toStrictEqual([])
    }
  })
})

test.describe("the courses on the landing page on a phone", () => {
  test("on a phone, the course showcase's row holds every label it scrolls, so the page never scrolls sideways", async ({
    landingPage,
    page,
  }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await landingPage.goto()
    const showcase = landingPage.courseShowcase()
    await showcase.scrollIntoViewIfNeeded()
    const course = { exact: true, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] } as const
    await expect(showcase.getByRole("link", course)).toBeVisible()

    const escaping = await showcase
      .getByRole("list")
      .filter({ has: page.getByRole("link", course) })
      .first()
      .evaluate((row) =>
        [...row.querySelectorAll("*")]
          .filter((label): label is HTMLElement => label instanceof HTMLElement)
          .filter(
            (label) =>
              label.getClientRects().length > 0 && getComputedStyle(label).position === "absolute" && !row.contains(label.offsetParent),
          )
          .map((label) => label.textContent),
      )
    expect(escaping).toStrictEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })

  for (const locale of I18N.SUPPORTED_LOCALES) {
    test(`${locale}: on a 360 or 390 px phone, the course showcase cuts no kind and level, course or lesson title, fact or lesson badge, keeps the figures and badges in their rows and centres each badge's label in it, on one line or wrapped`, async ({
      landingPage,
      page,
    }) => {
      for (const viewport of [SMALL_PHONE_VIEWPORT, PHONE_VIEWPORT]) {
        await page.setViewportSize(viewport)
        await landingPage.goto(locale === I18N.DEFAULT_LOCALE ? "" : `/${locale}`)
        const showcase = page.locator("#toolkit article[aria-busy]")
        await showcase.scrollIntoViewIfNeeded()
        await expect(showcase.getByRole("heading", { level: 4 }).first()).toBeVisible()
        await page.evaluate(async () => {
          await document.fonts.ready
        })

        const cut = await showcase.evaluate(
          (article, rounding) => [
            ...[...article.querySelectorAll("li p, li h4, li h4 + span, [data-slot=badge], [data-slot=lesson-title]")]
              .filter((element) => element.scrollWidth > element.clientWidth)
              .map((element) => `cut: ${element.textContent}`),
            ...[...article.querySelectorAll("li h4, [data-slot=lesson-title]")]
              .filter((title) => title.scrollHeight > title.clientHeight + rounding)
              .map((title) => `cut short: ${title.textContent}`),
            ...[...article.querySelectorAll("li h4 + span")]
              .filter((facts) => facts.scrollHeight > facts.clientHeight + rounding)
              .map((facts) => `more rows than its box: ${facts.textContent}`),
            ...[...article.querySelectorAll("[data-slot=lesson-meta]")]
              .filter((meta) => meta.checkVisibility())
              .filter((meta) => {
                const lesson = meta.parentElement
                if (lesson) {
                  const end = lesson.getBoundingClientRect().bottom - Number.parseFloat(getComputedStyle(lesson).paddingBottom)

                  return meta.getBoundingClientRect().bottom > end + rounding
                }

                return true
              })
              .map((meta) => `taller than its row: ${meta.textContent}`),
          ],
          SUBPIXEL_ROUNDING_PX,
        )
        const label = `${viewport.width}px`
        expect(cut, label).toStrictEqual([])

        const layout = await badgeLayout(showcase)
        expect(layout.badges, label).toBeGreaterThan(0)
        expect(layout.inkOffset, label).toBeLessThanOrEqual(BADGE_INK_TOLERANCE_PX)
        expect(layout.metaDrift, label).toBeLessThanOrEqual(META_ROW_TOLERANCE_PX)
        for (const gap of layout.titleGaps) {
          expect(Math.abs(gap - META_GAP_PX), label).toBeLessThanOrEqual(TITLE_GAP_TOLERANCE_PX)
        }
      }
    })
  }
})

const answerOverlongTitles = async (request: Route): Promise<void> => {
  const response = await request.fetch()
  const text = await response.text()
  const body = text
    .replaceAll(TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US], OVERLONG_COURSE_TITLE)
    .replaceAll(TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US], OVERLONG_LESSON_TITLE)
  await request.fulfill({ body, response })
}

const centreBlockEnd = (article: Element): void => {
  window.scrollTo({ behavior: "instant", top: window.scrollY + article.getBoundingClientRect().bottom - window.innerHeight / 2 })
}

const holdCourses = async ({ page, settle }: { readonly page: Page; readonly settle: (request: Route) => Promise<void> }) => {
  const requested = Promise.withResolvers<void>()
  const released = Promise.withResolvers<void>()
  await page.route(SERVER_FUNCTIONS, async (route) => {
    requested.resolve()
    await released.promise
    await settle(route)
  })

  return { release: released.resolve, requested: requested.promise }
}

const placeholderAndCourseHeights = async ({
  landingPage,
  page,
  settle,
  title,
}: {
  readonly landingPage: LandingPage
  readonly page: Page
  readonly settle: (request: Route) => Promise<void>
  readonly title: string
}) => {
  const showcase = landingPage.courseShowcase()
  const courses = await holdCourses({ page, settle })

  await showcase.evaluate(centreBlockEnd)
  await courses.requested
  await paintFrames({ count: 2, page })
  const placeholders = await showcase.evaluate(tileHeights)

  courses.release()
  await expect(showcase.getByRole("link", { exact: true, name: title })).toBeVisible()
  await paintFrames({ count: 2, page })

  return { placeholders, tiles: await showcase.evaluate(tileHeights) }
}

const expectPlaceholderHeight = ({
  placeholders,
  tiles,
}: {
  readonly placeholders: readonly number[]
  readonly tiles: readonly number[]
}): void => {
  const [placeholder = 0] = placeholders

  expect(placeholders).toHaveLength(1)
  expect(tiles.length).toBeGreaterThan(0)
  expect(tiles).toStrictEqual(tiles.map(() => expect.closeTo(placeholder, 1)))
}

test.describe("the course block", () => {
  test.afterEach(async ({ page }) => {
    await page.unrouteAll({ behavior: "wait" })
  })

  for (const viewport of PHONE_TILE_VIEWPORTS) {
    const width = `${viewport.width} px`

    test(`gives every course the height of the placeholder tile on a ${width} phone`, async ({ landingPage, page }) => {
      await page.setViewportSize(viewport)
      await landingPage.goto()
      const heights = await placeholderAndCourseHeights({
        landingPage,
        page,
        settle: (request) => request.continue(),
        title: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US],
      })

      expectPlaceholderHeight(heights)
    })

    test(`clamps a course title and a lesson title longer than a tile's room on a ${width} phone, keeps them whole in their links' names and gives every course the placeholder's height`, async ({
      landingPage,
      page,
    }) => {
      await page.setViewportSize(viewport)
      await landingPage.goto()
      const heights = await placeholderAndCourseHeights({ landingPage, page, settle: answerOverlongTitles, title: OVERLONG_COURSE_TITLE })
      const showcase = landingPage.courseShowcase()
      const tile = showcase.getByRole("listitem").filter({ has: page.getByRole("link", { exact: true, name: OVERLONG_COURSE_TITLE }) })

      expectPlaceholderHeight(heights)
      await expect(tile.getByRole("link", { name: OVERLONG_LESSON_TITLE })).toBeVisible()
      expect(
        await tile.evaluate(
          (element, rounding) =>
            [element.querySelector("h4 a"), element.querySelector("[data-slot=lesson-title]")].map(
              (title) => title && title.scrollHeight > title.clientHeight + rounding,
            ),
          SUBPIXEL_ROUNDING_PX,
        ),
      ).toStrictEqual([true, true])
    })
  }

  for (const { shownLessons, viewport } of SHOWCASE_TILE_VIEWPORTS) {
    const width = `${viewport.width} px`

    test(`counts every lesson of the seeded course that a ${width} window leaves out of its tile`, async ({ landingPage, page }) => {
      await page.setViewportSize(viewport)
      await landingPage.goto()
      const showcase = landingPage.courseShowcase()
      await showcase.scrollIntoViewIfNeeded()
      const tile = showcase
        .getByRole("listitem")
        .filter({ has: page.getByRole("link", { exact: true, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] }) })
      const shown = Math.min(shownLessons, TEST_LESSONS.length)

      await expect(tile.getByRole("listitem")).toHaveCount(shown)
      const counted = await tile.getByRole("link", { name: MORE_LESSONS }).allTextContents()

      expect(counted.length).toBeLessThanOrEqual(1)
      expect(shown + counted.reduce((total, text) => total + Number(MORE_LESSONS.exec(text)?.groups?.["count"]), 0)).toBe(
        TEST_LESSONS.length,
      )
    })
  }

  for (const { maxEmptyLines, name, viewport } of COURSE_BLOCK_VIEWPORTS) {
    for (const outcome of COURSE_BLOCK_OUTCOMES) {
      test(`is as tall as what it shows on a ${name} when ${outcome.name}`, async ({ landingPage, page }) => {
        await page.setViewportSize(viewport)
        await landingPage.goto()
        const showcase = landingPage.courseShowcase()
        const courses = await holdCourses({ page, settle: outcome.settle })

        await showcase.evaluate(centreBlockEnd)
        await courses.requested
        await expect(showcase).toHaveAttribute("aria-busy", "true")

        courses.release()
        await expect(outcome.filled(showcase)).toBeVisible()
        await expect(showcase).toHaveAttribute("aria-busy", "false")
        await paintFrames({ count: 2, page })
        const filled = await showcase.evaluate(measureCourses)

        expect(filled.children).toBe(1)
        expect(filled.inner).toBeCloseTo(filled.content, 1)
      })
    }

    test(`says in at most ${maxEmptyLines} lines of text on a ${name} that no course is published`, async ({ landingPage, page }) => {
      await page.setViewportSize(viewport)
      await landingPage.goto()
      const showcase = landingPage.courseShowcase()
      await page.route(SERVER_FUNCTIONS, respondWithNoCourses)

      await showcase.scrollIntoViewIfNeeded()
      await expect(showcase.getByText(NO_COURSES)).toBeVisible()
      const empty = await showcase.evaluate(measureCourses)

      const lines = Math.round(empty.inner / empty.line)
      expect(empty.inner).toBeCloseTo(empty.line * lines, 1)
      expect(lines).toBeGreaterThan(0)
      expect(lines).toBeLessThanOrEqual(maxEmptyLines)
    })

    test(`moves nothing on a ${name} screen when the courses fill the block below it`, async ({ browserName, landingPage, page }) => {
      test.info().skip(browserName !== "chromium", "Layout shift entries are a Chromium API")
      await page.setViewportSize(viewport)
      await page.addInitScript(recordLayoutShifts, LAYOUT_SHIFTS_KEY)
      await landingPage.goto()
      const showcase = landingPage.courseShowcase()
      const courses = await holdCourses({ page, settle: (request) => request.continue() })

      await showcase.evaluate((article) => {
        window.scrollTo({ behavior: "instant", top: window.scrollY + article.getBoundingClientRect().top - window.innerHeight + 1 })
      })
      await courses.requested
      await paintFrames({ count: 2, page })
      const since = await page.evaluate(() => performance.now())

      courses.release()
      await expect(showcase).toHaveAttribute("aria-busy", "false")
      await paintFrames({ count: 2, page })
      const shifts = e2eZodSchemas.shiftTimes.parse(await page.evaluate((key): unknown => Reflect.get(globalThis, key), LAYOUT_SHIFTS_KEY))

      expect(shifts.filter((time) => time >= since)).toEqual([])
    })
  }
})
