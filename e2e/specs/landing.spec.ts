import type { Locator, Page, Route } from "@playwright/test"

import pricing from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }
import { BUILD_FILES_PATH_PREFIX } from "~/src/platform/static-files"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { ROUTES } from "~/src/routes"
import { COURSE_SHOWCASE } from "~/src/modules/course/course.constants"
import { TEST_COURSE, TEST_LESSONS } from "~/e2e/data/courses"
import { PHONE_VIEWPORT, SMALL_PHONE_VIEWPORT, TEXT_LAYOUT_VIEWPORTS } from "~/e2e/data/viewports"
import { BADGE_INK_TOLERANCE_PX, META_ROW_TOLERANCE_PX, TITLE_GAP_TOLERANCE_PX, badgeLayout } from "~/e2e/fixtures/badge-layout"
import { expect, test } from "~/e2e/fixtures/test"
import type { LandingPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"

const [freeLesson, accountLesson, paidLesson, recordingLesson] = TEST_LESSONS
const OVERLONG_TITLE_REPEATS = 12
const overlong = (title: string): string => Array.from({ length: OVERLONG_TITLE_REPEATS }, () => title).join(" ")
const OVERLONG_COURSE_TITLE = overlong(TEST_COURSE.title["en-US"])
const OVERLONG_LESSON_TITLE = overlong(freeLesson.title["en-US"])
const MOTION_FEATURES_CHUNK = new RegExp(String.raw`${BUILD_FILES_PATH_PREFIX}motion\.features-[\w-]+\.js$`, "u")
const BROWSER_TIMEZONE = "Pacific/Kiritimati"
const BROWSER_TIME = new Date("2099-01-01T00:05:00+14:00")
const SERVER_FUNCTION = /\/_serverFn\//u
const LAYOUT_SHIFTS_KEY = "__layoutShifts"
const COURSES_FAILED_TIMEOUT_MS = 20_000
const NO_COURSES = /^No course is published yet/u
const SHOWCASE_FIELD = '"lessonCount"'
const META_GAP_PX = 8
const SUBPIXEL_ROUNDING_PX = 1
const BADGE_VIEWPORTS = [
  { height: 900, width: 1280 },
  { height: 1024, width: 768 },
  { height: 844, width: 390 },
] as const

const SHOWCASE_TILE_VIEWPORTS = [
  { shownLessons: COURSE_SHOWCASE.PHONE_LESSONS, viewport: SMALL_PHONE_VIEWPORT },
  { shownLessons: COURSE_SHOWCASE.PHONE_LESSONS, viewport: PHONE_VIEWPORT },
  { shownLessons: COURSE_SHOWCASE.LESSONS, viewport: { height: 1024, width: 768 } },
  { shownLessons: COURSE_SHOWCASE.LESSONS, viewport: { height: 720, width: 1280 } },
] as const

const MORE_LESSONS = /^\+ (\d+)\smore lessons?$/u

const COURSE_BLOCK_VIEWPORTS = [
  { maxEmptyLines: 1, name: "desktop", viewport: { height: 720, width: 1280 } },
  { maxEmptyLines: 3, name: "phone", viewport: { height: 844, width: 390 } },
] as const

const visibleTierBands = (page: Page): Promise<string[]> =>
  page
    .locator(`#${MARKETING_SECTION_IDS.PRICING} div.\\@container h3`)
    .evaluateAll((names) =>
      names.flatMap((name) => {
        const band = name.parentElement?.previousElementSibling
        return band instanceof HTMLElement && band.offsetHeight > 0 ? [band.textContent ?? ""] : []
      }),
    )

const answerNoCourses = async (request: Route): Promise<void> => {
  const response = await request.fetch()
  const body = await response.text()
  if (body.includes(SHOWCASE_FIELD)) {
    await request.fulfill({ json: { result: [] } })
    return
  }

  await request.fulfill({ response })
}

const COURSE_BLOCK_OUTCOMES = [
  {
    filled: (showcase: Locator) => showcase.getByRole("link", { exact: true, name: TEST_COURSE.title["en-US"] }),
    name: "the courses arrive",
    settle: async (request: Route) => request.continue(),
  },
  {
    filled: (showcase: Locator) => showcase.getByText(/^The courses could not be loaded/u),
    name: "the courses cannot be loaded",
    settle: async (request: Route) => request.abort(),
  },
  {
    filled: (showcase: Locator) => showcase.getByText(NO_COURSES),
    name: "no course is published",
    settle: answerNoCourses,
  },
] as const

const measureCourses = (article: Element) => {
  const section = article.children.item(2)
  const content = section?.firstElementChild
  if (!section || !content) {
    throw new Error("The course showcase has no section of courses to measure")
  }

  const style = getComputedStyle(section)
  return {
    children: section.childElementCount,
    content: content.getBoundingClientRect().height,
    inner: section.getBoundingClientRect().height - Number.parseFloat(style.paddingTop) - Number.parseFloat(style.paddingBottom),
    line: Number.parseFloat(getComputedStyle(content).lineHeight),
  }
}

const tileHeights = (article: Element): number[] => {
  const grid = article.children.item(2)?.firstElementChild?.firstElementChild
  if (!grid) {
    throw new Error("The course showcase has no tiles to measure")
  }

  return [...grid.children].flatMap((tile) => (tile instanceof HTMLElement && tile.offsetHeight > 0 ? [tile.getBoundingClientRect().height] : []))
}

const recordLayoutShifts = (key: string): void => {
  const shifts: number[] = []
  Reflect.set(window, key, shifts)
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      shifts.push(entry.startTime)
    }
  }).observe({ buffered: true, type: "layout-shift" })
}

const afterTwoFrames = async (page: Page): Promise<void> => {
  await page.evaluate(
    async () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve()
          })
        })
      }),
  )
}

const glowOf = (item: Locator): Locator => item.locator(":scope > [aria-hidden]")

test.describe("landing page", () => {
  test("renders hero, navigation, and primary CTA", async ({ landingPage }) => {
    await landingPage.goto()

    await expect(landingPage.navigation()).toBeVisible()
    await expect(landingPage.heroHeading()).toBeVisible()
    await expect(landingPage.navigationGetStartedLink()).toBeVisible()
    await expect(landingPage.heroGetStartedLink()).toBeVisible()
  })

  test("navbar progress follows scrolling down and back up", async ({ landingPage, page }) => {
    await landingPage.goto()
    const line = landingPage.navigation().locator(':scope > div[aria-hidden="true"]')
    const headerWidth = await landingPage.navigation().evaluate((header) => header.getBoundingClientRect().width)

    await page.waitForFunction(() => document.documentElement.scrollHeight > window.innerHeight)

    for (const progress of [0.25, 0.75, 0.1, 0]) {
      await expect
        .poll(async () => {
          await page.evaluate((fraction) => {
            const scrollHeight = document.documentElement.scrollHeight - window.innerHeight
            window.scrollTo({ behavior: "instant", top: scrollHeight * fraction })
          }, progress)

          return (await line.boundingBox())?.width
        })
        .toBeCloseTo(headerWidth * progress, -1)
      await expect(line).toHaveCSS("height", "1px")
    }
  })

  test("prefixed locale route renders localized landing page", async ({ landingPage, page }) => {
    await landingPage.goto("/pl")

    await expect(page).toHaveURL(/\/pl-PL\/?$/u)
    await expect(landingPage.heroHeading()).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("lang", "pl-PL")
    expect(await page.context().cookies()).toEqual(
      expect.arrayContaining([expect.objectContaining({ name: "saasyland.com_locale", value: "pl-PL" })]),
    )
  })

  test("course showcase lists real courses with their open and locked lessons", async ({ landingPage, page }) => {
    await landingPage.goto()
    const showcase = landingPage.courseShowcase()
    await showcase.scrollIntoViewIfNeeded()

    await expect(showcase.getByRole("link", { exact: true, name: TEST_COURSE.title["en-US"] })).toHaveAttribute(
      "href",
      `/courses/${TEST_COURSE.slug}`,
    )
    const tile = showcase
      .getByRole("listitem")
      .filter({ has: page.getByRole("link", { exact: true, name: TEST_COURSE.title["en-US"] }) })
    await expect(tile.getByText(`3 of ${String(TEST_LESSONS.length)} lessons ready`)).toBeVisible()
    await expect(tile.getByRole("link", { name: `${freeLesson.title["en-US"]} Free preview` })).toBeVisible()
    await expect(tile.getByRole("link", { name: `${accountLesson.title["en-US"]} Locked: free with an account` })).toContainText(
      "Free with an account",
    )
    await expect(tile.getByRole("link", { name: `${paidLesson.title["en-US"]} Locked: included with Complete` })).toBeVisible()
    await expect(tile.getByRole("link", { name: new RegExp(`^${recordingLesson.title["en-US"]}`, "u") })).toHaveAttribute(
      "href",
      `/courses/${TEST_COURSE.slug}/${recordingLesson.slug}`,
    )
    await expect(tile.getByRole("listitem").filter({ hasText: recordingLesson.title["en-US"] })).toContainText("Coming soon")
    await expect(tile.locator("[data-slot=lesson-number]")).toHaveText(["01", "02", "03", "04", "05", "06"])
    await expect(tile.getByRole("link", { name: /more lessons?$/u })).toHaveCount(0)
    await expect(showcase.getByRole("link", { name: "Browse all courses" })).toHaveAttribute("href", "/courses")

    await tile.getByRole("link", { name: new RegExp(`^${freeLesson.title["en-US"]}`, "u") }).click()
    await expect(page).toHaveURL(`/courses/${TEST_COURSE.slug}/${freeLesson.slug}`)
    await expect(page.getByRole("heading", { level: 1, name: freeLesson.title["en-US"] })).toBeVisible()
  })

  test("the course showcase lights its tile under the pointer or the keyboard, and the background of any lesson under the pointer, as the course page does", async ({
    landingPage,
    page,
  }) => {
    await landingPage.goto()
    const showcase = landingPage.courseShowcase()
    await showcase.scrollIntoViewIfNeeded()
    const title = showcase.getByRole("link", { exact: true, name: TEST_COURSE.title["en-US"] })
    const tile = showcase
      .getByRole("listitem")
      .filter({ has: page.getByRole("link", { exact: true, name: TEST_COURSE.title["en-US"] }) })
    const free = tile.getByRole("listitem").filter({ hasText: freeLesson.title["en-US"] })
    const recording = tile.getByRole("listitem").filter({ hasText: recordingLesson.title["en-US"] })
    const freeLink = free.getByRole("link")
    const recordingLink = recording.getByRole("link")
    const resting = await freeLink.evaluate((element) => getComputedStyle(element).backgroundColor)

    await free.hover()
    await expect(glowOf(tile)).toHaveCSS("opacity", "1")
    await expect(freeLink).not.toHaveCSS("background-color", resting)
    await recording.hover()
    await expect(recordingLink).not.toHaveCSS("background-color", resting)
    await expect(freeLink).toHaveCSS("background-color", resting)
    await expect(glowOf(tile)).toHaveCSS("opacity", "1")
    await page.mouse.move(0, 0)
    await expect(glowOf(tile)).toHaveCount(0)
    await expect(recordingLink).toHaveCSS("background-color", resting)

    await freeLink.focus()
    await page.keyboard.press("Shift+Tab")
    await expect(title).toBeFocused()
    await expect(glowOf(tile)).toHaveCSS("opacity", "1")
    await page.keyboard.press("Tab")
    await expect(freeLink).toBeFocused()
    await expect(freeLink).toHaveCSS("outline-style", "solid")
    await expect(glowOf(tile)).toHaveCSS("opacity", "1")
  })

  test("each lesson in the course showcase centres its badge's label on one line with its length, the same gap below its title", async ({
    landingPage,
    page,
  }) => {
    for (const viewport of BADGE_VIEWPORTS) {
      await page.setViewportSize(viewport)
      await landingPage.goto()
      const showcase = landingPage.courseShowcase()
      await showcase.scrollIntoViewIfNeeded()
      const seeded = showcase.getByRole("link", { exact: true, name: TEST_COURSE.title["en-US"] })
      await expect(seeded).toBeVisible()
      await page.evaluate(async () => {
        await document.fonts.ready
      })

      const tile = showcase
      .getByRole("listitem")
      .filter({ has: page.getByRole("link", { exact: true, name: TEST_COURSE.title["en-US"] }) })
      const layout = await badgeLayout(tile)
      const label = `${String(viewport.width)}px`
      expect(layout.badges, label).toBeGreaterThan(0)
      expect(layout.inkOffset, label).toBeLessThanOrEqual(BADGE_INK_TOLERANCE_PX)
      expect(layout.metaDrift, label).toBeLessThanOrEqual(META_ROW_TOLERANCE_PX)
      expect(layout.titleGaps.length, label).toBeGreaterThan(0)
      for (const gap of layout.titleGaps) {
        expect(Math.abs(gap - META_GAP_PX), label).toBeLessThanOrEqual(TITLE_GAP_TOLERANCE_PX)
      }
    }
  })

  test("each lesson in the course showcase shows its whole title, wrapping it rather than cutting it short", async ({ landingPage, page }) => {
    for (const { viewport } of SHOWCASE_TILE_VIEWPORTS) {
      await page.setViewportSize(viewport)
      await landingPage.goto()
      const showcase = landingPage.courseShowcase()
      await showcase.scrollIntoViewIfNeeded()
      await expect(showcase.getByRole("link", { exact: true, name: TEST_COURSE.title["en-US"] })).toBeVisible()
      await page.evaluate(async () => {
        await document.fonts.ready
      })

      const cut = await showcase.locator("[data-slot=lesson-title]").evaluateAll(
        (titles, rounding) =>
          titles
            .filter((title) => title.scrollWidth > title.clientWidth || title.scrollHeight > title.clientHeight + rounding)
            .map((title) => title.textContent),
        SUBPIXEL_ROUNDING_PX,
      )
      expect(cut, `${String(viewport.width)}px`).toStrictEqual([])
    }
  })

  test("each course in the course showcase shows its whole title and every fact, wrapping them rather than cutting or fading them", async ({
    landingPage,
    page,
  }) => {
    for (const { viewport } of SHOWCASE_TILE_VIEWPORTS) {
      await page.setViewportSize(viewport)
      await landingPage.goto()
      const showcase = landingPage.courseShowcase()
      await showcase.scrollIntoViewIfNeeded()
      await expect(showcase.getByRole("link", { exact: true, name: TEST_COURSE.title["en-US"] })).toBeVisible()
      await page.evaluate(async () => {
        await document.fonts.ready
      })

      const hidden = await showcase
        .getByRole("heading", { exact: true, level: 4, name: TEST_COURSE.title["en-US"] })
        .locator("..")
        .evaluate((header) =>
          [...header.querySelectorAll("*")]
            .filter((element): element is HTMLElement => element instanceof HTMLElement && element.innerText.trim() !== "")
            .filter((element) => {
              const style = getComputedStyle(element)
              const clips = style.overflowX !== "visible" && (element.scrollWidth > element.clientWidth || element.scrollHeight > element.clientHeight)
              return clips || style.maskImage !== "none"
            })
            .map((element) => element.textContent),
        )
      expect(hidden, `${String(viewport.width)}px`).toStrictEqual([])
    }
  })

  test("on a phone, the course showcase's row holds every label it scrolls, so the page never scrolls sideways", async ({ landingPage, page }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await landingPage.goto()
    const showcase = landingPage.courseShowcase()
    await showcase.scrollIntoViewIfNeeded()
    const course = { exact: true, name: TEST_COURSE.title["en-US"] } as const
    await expect(showcase.getByRole("link", course)).toBeVisible()

    const escaping = await showcase
      .getByRole("list")
      .filter({ has: page.getByRole("link", course) })
      .first()
      .evaluate((row) =>
        [...row.querySelectorAll("*")]
          .filter((label): label is HTMLElement => label instanceof HTMLElement)
          .filter((label) => label.getClientRects().length > 0 && getComputedStyle(label).position === "absolute" && !row.contains(label.offsetParent))
          .map((label) => label.textContent),
      )
    expect(escaping).toStrictEqual([])
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  })

  for (const locale of I18N.SUPPORTED_LOCALES) {
    test(`${locale}: on a 360 or 390 px phone, the course showcase cuts no kind and level, course or lesson title, fact or lesson badge and keeps the figures and badges in their rows`, async ({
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
              .map((element) => `cut: ${String(element.textContent)}`),
            ...[...article.querySelectorAll("li h4, [data-slot=lesson-title]")]
              .filter((title) => title.scrollHeight > title.clientHeight + rounding)
              .map((title) => `cut short: ${String(title.textContent)}`),
            ...[...article.querySelectorAll("li h4 + span")]
              .filter((facts) => facts.scrollHeight > facts.clientHeight + rounding)
              .map((facts) => `more rows than its box: ${String(facts.textContent)}`),
            ...[...article.querySelectorAll("[data-slot=lesson-meta]")]
              .filter((meta) => meta.checkVisibility())
              .filter((meta) => {
                const lesson = meta.parentElement
                if (!lesson) {
                  return true
                }
                const end = lesson.getBoundingClientRect().bottom - Number.parseFloat(getComputedStyle(lesson).paddingBottom)
                return meta.getBoundingClientRect().bottom > end + rounding
              })
              .map((meta) => `taller than its row: ${String(meta.textContent)}`),
          ],
          SUBPIXEL_ROUNDING_PX,
        )
        expect(cut, `${String(viewport.width)}px`).toStrictEqual([])
      }
    })
  }

  test("on a 360 px phone, every pricing option fits its column in every locale, so the page never scrolls sideways", async ({ landingPage, page }) => {
    await page.setViewportSize(SMALL_PHONE_VIEWPORT)
    for (const locale of I18N.SUPPORTED_LOCALES) {
      await landingPage.goto(locale === I18N.DEFAULT_LOCALE ? "" : `/${locale}`)
      const section = page.locator(`#${MARKETING_SECTION_IDS.PRICING}`)
      await section.scrollIntoViewIfNeeded()
      await page.evaluate(async () => {
        await document.fonts.ready
      })

      const wider = await section
        .locator("li")
        .evaluateAll((cards) =>
          cards
            .filter((card) => card.getBoundingClientRect().right > (card.parentElement?.getBoundingClientRect().right ?? 0))
            .map((card) => card.textContent),
        )
      expect(wider, locale).toStrictEqual([])
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), locale).toBeLessThanOrEqual(0)
    }
  })

  test("the tier cards share the Recommended band's row in three columns, and on a phone only the recommended card opens with it", async ({
    landingPage,
    page,
  }) => {
    const [desktop] = TEXT_LAYOUT_VIEWPORTS
    await page.setViewportSize(desktop)
    await landingPage.goto()
    expect(await visibleTierBands(page)).toStrictEqual(["", pricing.recommended, ""])

    await page.setViewportSize(PHONE_VIEWPORT)
    expect(await visibleTierBands(page)).toStrictEqual([pricing.recommended])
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
    await expect.poll(async () => video.evaluate((element: HTMLVideoElement) => element.currentTime)).toBeGreaterThan(0)
    await expect(showcase.locator("picture")).toBeHidden()
  })

  test("shows the hero's poster and plays its video in the page's language", async ({ landingPage, page }) => {
    const heroMedia = async (localePrefix: string): Promise<(string | null)[]> => {
      await landingPage.goto(localePrefix)
      const loop = page.locator("div:has(> video)").first()

      return Promise.all([loop.locator("source").getAttribute("src"), loop.locator("img").getAttribute("src")])
    }

    const [englishVideo, englishPoster] = await heroMedia("")
    const [polishVideo, polishPoster] = await heroMedia("/pl-PL")

    expect(polishVideo).toMatch(/\.webm$/u)
    expect(polishVideo).not.toBe(englishVideo)
    expect(polishPoster).toMatch(/\.webp$/u)
    expect(polishPoster).not.toBe(englishPoster)
  })
})

const answerOverlongTitles = async (request: Route): Promise<void> => {
  const response = await request.fetch()
  const body = (await response.text())
    .replaceAll(TEST_COURSE.title["en-US"], OVERLONG_COURSE_TITLE)
    .replaceAll(freeLesson.title["en-US"], OVERLONG_LESSON_TITLE)
  await request.fulfill({ body, response })
}

const centreBlockEnd = (article: Element): void => {
  window.scrollTo({ behavior: "instant", top: window.scrollY + article.getBoundingClientRect().bottom - window.innerHeight / 2 })
}

const holdCourses = async ({ page, settle }: { readonly page: Page; readonly settle: (request: Route) => Promise<void> }) => {
  const requested = Promise.withResolvers<void>()
  const released = Promise.withResolvers<void>()
  await page.route(SERVER_FUNCTION, async (route) => {
    requested.resolve()
    await released.promise
    await settle(route)
  })

  return { release: released.resolve, requested: requested.promise }
}

interface PlaceholderAndCourse {
  readonly landingPage: LandingPage
  readonly page: Page
  readonly settle: (request: Route) => Promise<void>
  readonly title: string
}

const placeholderAndCourseHeights = async ({ landingPage, page, settle, title }: PlaceholderAndCourse) => {
  const showcase = landingPage.courseShowcase()
  const courses = await holdCourses({ page, settle })

  await showcase.evaluate(centreBlockEnd)
  await courses.requested
  await afterTwoFrames(page)
  const placeholders = await showcase.evaluate(tileHeights)

  courses.release()
  await expect(showcase.getByRole("link", { exact: true, name: title })).toBeVisible()
  await afterTwoFrames(page)

  return { placeholders, tiles: await showcase.evaluate(tileHeights) }
}

test.describe("the course block", () => {
  test.afterEach(async ({ page }) => {
    await page.unrouteAll({ behavior: "wait" })
  })

  for (const { shownLessons, viewport } of SHOWCASE_TILE_VIEWPORTS) {
    const width = `${String(viewport.width)} px`

    test(`gives the seeded course the height of its placeholder tile on a ${width} window`, async ({ landingPage, page }) => {
      await page.setViewportSize(viewport)
      await landingPage.goto()
      const { placeholders, tiles } = await placeholderAndCourseHeights({
        landingPage,
        page,
        settle: async (request) => request.continue(),
        title: TEST_COURSE.title["en-US"],
      })

      expect(tiles).toHaveLength(1)
      expect(tiles[0]).toBeCloseTo(placeholders[0] ?? 0, 1)
    })

    test(`clamps a course title and a lesson title longer than their room on a ${width} window, keeps them whole in their links' names and gives the tile its placeholder's height`, async ({
      landingPage,
      page,
    }) => {
      await page.setViewportSize(viewport)
      await landingPage.goto()
      const { placeholders, tiles } = await placeholderAndCourseHeights({ landingPage, page, settle: answerOverlongTitles, title: OVERLONG_COURSE_TITLE })
      const showcase = landingPage.courseShowcase()
      const tile = showcase.getByRole("listitem").filter({ has: page.getByRole("link", { exact: true, name: OVERLONG_COURSE_TITLE }) })

      expect(tiles).toHaveLength(1)
      expect(tiles[0]).toBeCloseTo(placeholders[0] ?? 0, 1)
      await expect(tile.getByRole("link", { name: OVERLONG_LESSON_TITLE })).toBeVisible()
      expect(
        await tile.evaluate(
          (element, rounding) =>
            [element.querySelector("h4 a"), element.querySelector("[data-slot=lesson-title]")].map(
              (title) => title !== null && title.scrollHeight > title.clientHeight + rounding,
            ),
          SUBPIXEL_ROUNDING_PX,
        ),
      ).toStrictEqual([true, true])
    })

    test(`counts every lesson of the seeded course that a ${width} window leaves out of its tile`, async ({ landingPage, page }) => {
      await page.setViewportSize(viewport)
      await landingPage.goto()
      const showcase = landingPage.courseShowcase()
      await showcase.scrollIntoViewIfNeeded()
      const tile = showcase
        .getByRole("listitem")
        .filter({ has: page.getByRole("link", { exact: true, name: TEST_COURSE.title["en-US"] }) })
      const shown = Math.min(shownLessons, TEST_LESSONS.length)

      await expect(tile.getByRole("listitem")).toHaveCount(shown)
      const counted = await tile.getByRole("link", { name: MORE_LESSONS }).allTextContents()

      expect(counted.length).toBeLessThanOrEqual(1)
      expect(shown + counted.reduce((total, text) => total + Number(MORE_LESSONS.exec(text)?.[1]), 0)).toBe(TEST_LESSONS.length)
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
        await expect(outcome.filled(showcase)).toBeVisible({ timeout: COURSES_FAILED_TIMEOUT_MS })
        await expect(showcase).toHaveAttribute("aria-busy", "false")
        await afterTwoFrames(page)
        const filled = await showcase.evaluate(measureCourses)

        expect(filled.children).toBe(1)
        expect(filled.inner).toBeCloseTo(filled.content, 1)
      })
    }

    test(`says in at most ${String(maxEmptyLines)} lines of text on a ${name} that no course is published`, async ({ landingPage, page }) => {
      await page.setViewportSize(viewport)
      await landingPage.goto()
      const showcase = landingPage.courseShowcase()
      await page.route(SERVER_FUNCTION, answerNoCourses)

      await showcase.scrollIntoViewIfNeeded()
      await expect(showcase.getByText(NO_COURSES)).toBeVisible()
      const empty = await showcase.evaluate(measureCourses)

      const lines = Math.round(empty.inner / empty.line)
      expect(empty.inner).toBeCloseTo(empty.line * lines, 1)
      expect(lines).toBeGreaterThan(0)
      expect(lines).toBeLessThanOrEqual(maxEmptyLines)
    })

    test(`moves nothing on a ${name} screen when the courses fill the block below it`, async ({ browserName, landingPage, page }) => {
      test.skip(browserName !== "chromium", "Layout shift entries are a Chromium API")
      await page.setViewportSize(viewport)
      await page.addInitScript(recordLayoutShifts, LAYOUT_SHIFTS_KEY)
      await landingPage.goto()
      const showcase = landingPage.courseShowcase()
      const courses = await holdCourses({ page, settle: async (request) => request.continue() })

      await showcase.evaluate((article) => {
        window.scrollTo({ behavior: "instant", top: window.scrollY + article.getBoundingClientRect().top - window.innerHeight + 1 })
      })
      await courses.requested
      await afterTwoFrames(page)
      const since = await page.evaluate(() => performance.now())

      courses.release()
      await expect(showcase).toHaveAttribute("aria-busy", "false")
      await afterTwoFrames(page)
      const shifts = await page.evaluate(
        ({ key, start }) => Reflect.get(window, key).filter((time: number) => time >= start),
        { key: LAYOUT_SHIFTS_KEY, start: since },
      )

      expect(shifts).toEqual([])
    })
  }
})

test.describe("server rendering and client navigation", () => {
  test("pricing navigates to sign-up without reloading the document", async ({ appPage, page }) => {
    await page.goto("/")
    await appPage.waitForAppReady()
    await page.evaluate(() => (document.documentElement.dataset["navigationProbe"] = "same-document"))
    await page.locator('#pricing a[href^="/auth/sign-up"]').first().click()
    await page.waitForURL((url) => url.pathname.endsWith("/auth/sign-up"))
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("data-navigation-probe", "same-document")
  })

  test("landing keeps its responsive styles after visiting the docs", async ({ appPage, page }) => {
    await page.goto("/")
    await appPage.waitForAppReady()
    await page.locator('header a[href="/docs"]').first().click()
    await expect(page.getByRole("heading", { level: 1, name: "Documentation" })).toBeVisible()
    await page.locator('a[href="/"]:visible').first().click()
    await page.waitForURL((url) => url.pathname === "/")
    await expect(page.locator("h1 svg")).toBeVisible()
    await expect(page.locator('header a[href="/docs"]').first()).toBeVisible()
  })
})

test.describe("a page that is still loading", () => {
  test("reports no error when a visitor leaves while its animations load", async ({ landingPage, page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    const features = Promise.withResolvers<Route>()
    await page.route(MOTION_FEATURES_CHUNK, (route) => {
      features.resolve(route)
    })
    await landingPage.goto()

    await landingPage.leaveWhileLoading({ destination: ROUTES.PRIVACY, loading: await features.promise })

    await expect(page).toHaveURL(ROUTES.PRIVACY)
    expect(errors).toEqual([])
  })
})

test.describe("a browser whose clock reads 1 January of a later year, east of UTC", () => {
  test.use({ timezoneId: BROWSER_TIMEZONE })

  test("hydrates the copyright year the build printed", async ({ appPage, page }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await page.clock.setSystemTime(BROWSER_TIME)

    const response = await page.goto("/", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const html = (await response?.text()) ?? ""
    await appPage.waitForAppReady()
    const footer = page.getByRole("contentinfo")
    await appPage.waitForHydration(footer)
    const printed = await footer.getByText(/^© /u).innerText()

    expect(html, `the build printed "${printed}"`).toContain(printed)
    expect(errors).toEqual([])
  })
})
