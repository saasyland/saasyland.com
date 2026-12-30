import type { Locator, Page } from "@playwright/test"
import assert from "node:assert/strict"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { User } from "~/src/modules/user/user.types"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import {
  TEST_ACCOUNT_LESSON,
  TEST_COURSE,
  TEST_LESSONS,
  TEST_LESSON_WITHOUT_VIDEO,
  TEST_PAID_LESSON,
  TEST_PREVIEW_LESSON,
  TEST_QUALITY_CHAPTER,
  testLessonPath,
} from "~/e2e/data/courses"
import { TEST_COURSE_LEARNER } from "~/e2e/data/licenses"
import { LAPTOP_VIEWPORT, PHONE_VIEWPORT, TABLET_VIEWPORT } from "~/e2e/data/viewports"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, test } from "~/e2e/fixtures/auth"
import { BADGE_INK_TOLERANCE_PX, META_ROW_TOLERANCE_PX, TITLE_GAP_TOLERANCE_PX, badgeLayout } from "~/e2e/fixtures/badge-layout"
import { boxOf, topOf } from "~/e2e/fixtures/box"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { mediaTime, pauseOncePlaying } from "~/e2e/fixtures/player"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"

const LESSON_VIEW = {
  OFFER: "offer",
  PLAYS: "plays",
  RECORDING: "recording",
  SIGN_UP: "signUp",
} as const

type LessonView = (typeof LESSON_VIEW)[keyof typeof LESSON_VIEW]

const ALIGNMENT_VIEWPORTS = [LAPTOP_VIEWPORT, TABLET_VIEWPORT, PHONE_VIEWPORT] as const

const ZOOMED_VIEW = { deviceScaleFactor: 2, viewport: { height: 450, width: 640 } } as const

const CENTRE_TOLERANCE_PX = 1

const BASELINE_TOLERANCE_PX = 0.5

const COLUMN_TOLERANCE_PX = 0.5

const META_GAP_PX = 8

const curriculum = (view: Page): Locator => view.locator("section[aria-labelledby=course-curriculum]")

const expectBadges = async ({ label, scope }: { readonly label: string; readonly scope: Locator }): Promise<void> => {
  const layout = await badgeLayout(scope)
  expect(layout.badges, label).toBeGreaterThan(0)
  expect(layout.inkOffset, label).toBeLessThanOrEqual(BADGE_INK_TOLERANCE_PX)
  expect(layout.metaDrift, label).toBeLessThanOrEqual(META_ROW_TOLERANCE_PX)
  for (const gap of layout.titleGaps) {
    expect(Math.abs(gap - META_GAP_PX), label).toBeLessThanOrEqual(TITLE_GAP_TOLERANCE_PX)
  }
}

const curriculumAlignment = (list: Locator) =>
  list.evaluate((section) => {
    const firstLineCentre = (element: Element): number => {
      const range = document.createRange()
      range.selectNodeContents(element)
      const [line] = range.getClientRects()

      return (line?.top ?? Number.NaN) + (line?.height ?? Number.NaN) / 2
    }
    const baseline = (element: Element): number => {
      const probe = document.createElement("span")
      probe.style.display = "inline-block"
      probe.style.marginRight = "-100vw"
      element.prepend(probe)
      const { bottom } = probe.getBoundingClientRect()
      probe.remove()

      return bottom
    }
    const centre = (element: Element): number => element.getBoundingClientRect().top + element.getBoundingClientRect().height / 2
    const marks = ({ selector, title }: { readonly selector: string; readonly title: Element }): Element[] => [
      ...(title.parentElement?.querySelectorAll(selector) ?? []),
    ]
    const drift = (title: Element): number =>
      Math.max(
        ...marks({ selector: "[data-slot=lesson-icon] svg, [data-slot=lesson-lock] svg, [data-slot=chapter-toggle]", title }).map((mark) =>
          Math.abs(centre(mark) - firstLineCentre(title)),
        ),
        ...marks({ selector: "[data-slot=lesson-number], [data-slot=chapter-number]", title }).map((number) =>
          Math.abs(firstLineCentre(number) - firstLineCentre(title)),
        ),
      )
    const baselineDrift = (title: Element): number =>
      Math.max(
        0,
        ...marks({ selector: "[data-slot=lesson-number], [data-slot=chapter-number]", title }).map((number) =>
          Math.abs(baseline(number) - baseline(title)),
        ),
      )
    const visible = (selector: string): Element[] =>
      [...section.querySelectorAll(selector)].filter((element) => element.getClientRects().length > 0)
    const lessons = visible("[data-slot=lesson-title]")
    const chapters = visible("[data-slot=chapter-title]")
    const titles = [...chapters, ...lessons]

    return {
      baselineDrift: Math.max(...titles.map((title) => baselineDrift(title))),
      centreDrift: Math.max(...titles.map((title) => drift(title))),
      chapterLefts: chapters.map((title) => title.getBoundingClientRect().left),
      lessonLefts: lessons.map((title) => title.getBoundingClientRect().left),
      marks: titles.flatMap((title) => marks({ selector: "[data-slot=lesson-icon] svg, [data-slot=chapter-toggle]", title })).length,
      wrapped: lessons.filter((title) => title.getBoundingClientRect().height > Number.parseFloat(getComputedStyle(title).lineHeight) * 1.5)
        .length,
    }
  })

const fontsLoaded = async (view: Page): Promise<void> => {
  await view.evaluate(async () => {
    await document.fonts.ready
  })
}

const expectOneCentreLine = (alignment: Awaited<ReturnType<typeof curriculumAlignment>>): void => {
  expect(alignment.marks).toBeGreaterThan(0)
  expect(alignment.centreDrift).toBeLessThanOrEqual(CENTRE_TOLERANCE_PX)
  expect(alignment.baselineDrift).toBeLessThanOrEqual(BASELINE_TOLERANCE_PX)
  const [chapterLeft] = alignment.chapterLefts
  for (const left of [...alignment.chapterLefts, ...alignment.lessonLefts]) {
    expect(Math.abs(left - (chapterLeft ?? 0))).toBeLessThanOrEqual(COLUMN_TOLERANCE_PX)
  }
}

const signedPlaylist = (page: Page) =>
  page.waitForResponse((response) => /\/media\/[\da-z]+\.[\da-f]{64}\/.+\/master\.m3u8$/u.test(response.url()))

const LESSON_CHECKS: Record<LessonView, (visit: { readonly page: Page; readonly path: string }) => Promise<void>> = {
  [LESSON_VIEW.OFFER]: async ({ page, path }) => {
    await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page.getByRole("link", { name: "Get Complete" })).toBeVisible()
    await expect(page.locator("video")).toHaveCount(0)
  },

  [LESSON_VIEW.PLAYS]: async ({ page, path }) => {
    const playlist = signedPlaylist(page)
    await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
    await expect(page.getByRole("link", { name: "Get Complete" })).toHaveCount(0)
  },

  [LESSON_VIEW.RECORDING]: async ({ page, path }) => {
    await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page.getByText("The recording for this lesson is on its way.")).toBeVisible()
    await expect(page.getByRole("link", { name: "Get Complete" })).toHaveCount(0)
    await expect(page.getByRole("button", { name: "Mark as complete" })).toHaveCount(0)
  },

  [LESSON_VIEW.SIGN_UP]: async ({ page, path }) => {
    await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page.getByRole("link", { name: "Create a free account" })).toBeVisible()
    await expect(page.locator("video")).toHaveCount(0)
  },
}

const SIGNED_IN_VIEWERS: readonly {
  readonly email: User["select"]["email"]
  readonly name: string
  readonly views: readonly LessonView[]
}[] = [
  {
    email: TEST_CUSTOMER.email,
    name: "a customer without Complete",
    views: [LESSON_VIEW.PLAYS, LESSON_VIEW.PLAYS, LESSON_VIEW.OFFER, LESSON_VIEW.RECORDING, LESSON_VIEW.RECORDING, LESSON_VIEW.RECORDING],
  },
  {
    email: TEST_COURSE_LEARNER.email,
    name: "a Complete learner",
    views: [LESSON_VIEW.PLAYS, LESSON_VIEW.PLAYS, LESSON_VIEW.PLAYS, LESSON_VIEW.RECORDING, LESSON_VIEW.RECORDING, LESSON_VIEW.RECORDING],
  },
]

const expectLessonViews = async ({ page, views }: { readonly page: Page; readonly views: readonly LessonView[] }): Promise<void> => {
  expect(views).toHaveLength(TEST_LESSONS.length)
  for (const [index, view] of views.entries()) {
    const lesson = TEST_LESSONS[index]
    assert.ok(lesson)
    await LESSON_CHECKS[view]({ page, path: testLessonPath(lesson.slug) })
    await expect(page.getByRole("heading", { level: 1, name: lesson.title[I18N.SUPPORTED_LOCALE.EN_US] })).toBeVisible()
  }
}

const courseBlockTitle = async ({
  page,
  prefix,
  title,
}: {
  readonly page: Page
  readonly prefix: string
  readonly title: string
}): Promise<void> => {
  const href = `${prefix}/courses/${TEST_COURSE.slug}`
  await page.goto(`${prefix}/`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  const showcase = page.locator("#toolkit article").nth(1)
  await showcase.scrollIntoViewIfNeeded()
  await expect(showcase.getByRole("link", { exact: true, name: title }).and(page.locator(`[href="${href}"]`))).toBeVisible()
}

test.beforeEach(async ({ page }) => {
  await page.setExtraHTTPHeaders(clientHeaders())
})

test.describe("lesson pages for each viewer", () => {
  test("a visitor sees what each kind of lesson offers", async ({ page }) => {
    await expectLessonViews({
      page,
      views: [
        LESSON_VIEW.PLAYS,
        LESSON_VIEW.SIGN_UP,
        LESSON_VIEW.OFFER,
        LESSON_VIEW.RECORDING,
        LESSON_VIEW.RECORDING,
        LESSON_VIEW.RECORDING,
      ],
    })
  })

  for (const { email, name, views } of SIGNED_IN_VIEWERS) {
    test(`${name} sees what each kind of lesson offers`, async ({ authPage, page }) => {
      await authPage.signIn(email)
      await expect(page).toHaveURL(/\/(?:app|admin)\/?$/u)
      await expectLessonViews({ page, views })
    })
  }
})

test.describe("the course page", () => {
  test("the course page lists each chapter as an accordion with each lesson's access and recording", async ({ appPage, page }) => {
    await appPage.open(`/courses/${TEST_COURSE.slug}`)

    const header = page.locator("header").filter({ has: page.getByRole("heading", { level: 1 }) })
    await expect(header.getByText("Intermediate", { exact: true })).toBeVisible()
    await expect(header.getByText("3 of 6 lessons ready")).toBeVisible()
    await expect(page.getByRole("heading", { level: 2, name: "What you’ll learn" })).toBeVisible()
    for (const prerequisite of TEST_COURSE.prerequisites[I18N.SUPPORTED_LOCALE.EN_US]) {
      await expect(page.getByText(prerequisite)).toBeVisible()
    }

    await expect(
      page.getByRole("link", { name: new RegExp(`^${TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US]}.*Free preview`, "u") }),
    ).toBeVisible()
    await expect(
      page.getByRole("link", {
        name: new RegExp(`${TEST_ACCOUNT_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US]}.*Locked: free with an account`, "u"),
      }),
    ).toBeVisible()
    await expect(
      page.getByRole("link", {
        name: new RegExp(`${TEST_PAID_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US]}.*Locked: included with Complete`, "u"),
      }),
    ).toBeVisible()
    await expect(
      page
        .getByRole("link", { name: new RegExp(TEST_PAID_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US], "u") })
        .getByText("Included with Complete", { exact: true }),
    ).toBeVisible()

    const chapter = page.getByRole("button", { name: new RegExp(TEST_QUALITY_CHAPTER.title[I18N.SUPPORTED_LOCALE.EN_US], "u") })
    await expect(chapter).toHaveAttribute("aria-expanded", "false")
    await expect(
      page.getByRole("link", { name: new RegExp(TEST_LESSON_WITHOUT_VIDEO.title[I18N.SUPPORTED_LOCALE.EN_US], "u") }),
    ).toBeHidden()
    await chapter.press("Enter")
    await expect(chapter).toHaveAttribute("aria-expanded", "true")
    await expect(
      page.getByRole("link", { name: new RegExp(`${TEST_LESSON_WITHOUT_VIDEO.title[I18N.SUPPORTED_LOCALE.EN_US]}.*Coming soon`, "u") }),
    ).toBeVisible()
  })

  test("the curriculum sets each lesson's icon, number and lock and each chapter's number on the centre and baseline of its title's first line", async ({
    browser,
    page,
  }) => {
    await test.step("the course page at every width", async () => {
      for (const viewport of ALIGNMENT_VIEWPORTS) {
        await page.setViewportSize(viewport)
        await page.goto(`/courses/${TEST_COURSE.slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
        await fontsLoaded(page)
        await curriculum(page).scrollIntoViewIfNeeded()

        const alignment = await curriculumAlignment(curriculum(page))

        expect(alignment.lessonLefts.length).toBeGreaterThan(0)
        expectOneCentreLine(alignment)
      }
    })

    await test.step("a phone, on which a lesson's title takes more than one line", async () => {
      await page.setViewportSize(PHONE_VIEWPORT)
      const { wrapped } = await curriculumAlignment(curriculum(page))
      expect(wrapped).toBeGreaterThan(0)
    })

    await test.step("the course contents beside a lesson", async () => {
      await page.setViewportSize(LAPTOP_VIEWPORT)
      await page.goto(testLessonPath(TEST_PAID_LESSON.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await fontsLoaded(page)
      expectOneCentreLine(await curriculumAlignment(page.locator("#lesson-sidebar")))
    })

    await test.step("the course page zoomed to 200%", async () => {
      await using zoomed = await browser.newPage(ZOOMED_VIEW)
      await zoomed.goto(`/courses/${TEST_COURSE.slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await fontsLoaded(zoomed)
      await curriculum(zoomed).scrollIntoViewIfNeeded()
      expectOneCentreLine(await curriculumAlignment(curriculum(zoomed)))
    })
  })

  test("each badge centres its label, and each lesson's badge and length share one centre line the same gap below its title", async ({
    browser,
    page,
  }) => {
    for (const viewport of ALIGNMENT_VIEWPORTS) {
      await page.setViewportSize(viewport)
      await page.goto(`/courses/${TEST_COURSE.slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await fontsLoaded(page)
      await curriculum(page).scrollIntoViewIfNeeded()
      const layout = await badgeLayout(curriculum(page))
      expect(layout.titleGaps.length).toBeGreaterThan(0)
      await expectBadges({ label: `course page at ${viewport.width}px`, scope: page.locator("main") })

      await page.goto(testLessonPath(TEST_LESSON_WITHOUT_VIDEO.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await fontsLoaded(page)
      await expectBadges({ label: `lesson page at ${viewport.width}px`, scope: page.locator("article") })
    }

    await using zoomed = await browser.newPage(ZOOMED_VIEW)
    await zoomed.goto(`/courses/${TEST_COURSE.slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await fontsLoaded(zoomed)
    await expectBadges({ label: "course page at 200%", scope: zoomed.locator("main") })
  })

  test("the unlock panel sticks below the header with the same gap at every scroll", async ({ page }) => {
    await page.setViewportSize({ height: 720, width: 1280 })
    await page.goto(`/courses/${TEST_COURSE.slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const panel = page.getByRole("region", { name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] })
    const header = page.getByRole("banner")
    const gap = await panel.evaluate((element) => Number.parseFloat(getComputedStyle(element).top))

    const headerBox = await boxOf(header)

    expect(gap).toBeGreaterThan(headerBox.height)

    await page.mouse.wheel(0, 300)
    await expect
      .poll(async () => {
        const { y } = await boxOf(panel)

        return y
      })
      .toBeCloseTo(gap, 0)
    const bottom = headerBox.y + headerBox.height
    expect(await topOf(panel)).toBeGreaterThan(bottom)
  })
})

test.describe("the lesson page", () => {
  test("key moments and transcript lines seek the player", async ({ page }) => {
    const playlist = signedPlaylist(page)
    await page.goto(testLessonPath(TEST_PREVIEW_LESSON.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
    const [firstLine = ""] = TEST_PREVIEW_LESSON.description[I18N.SUPPORTED_LOCALE.EN_US].split("\n")
    await expect(page.locator("#lesson-description").getByText(firstLine)).toBeVisible()

    const [moment] = TEST_PREVIEW_LESSON.keyMoments
    const pausedAtMoment = await pauseOncePlaying(page)
    await page
      .getByRole("region", { name: "Key moments" })
      .getByRole("button", { name: `0:01 ${moment.label[I18N.SUPPORTED_LOCALE.EN_US]}` })
      .click()
    await pausedAtMoment()
    expect(await mediaTime(page)).toBeGreaterThanOrEqual(moment.seconds)

    const transcript = page.getByRole("region", { name: "Transcript" })
    await expect(transcript.getByRole("button", { name: "0:00 Every feature starts at a module." })).toBeVisible()
    await transcript.getByRole("button", { name: "0:00 Every feature starts at a module." }).click()
    await expect.poll(() => mediaTime(page)).toBeLessThan(moment.seconds)
  })

  test("on a phone the course contents open in a sheet", async ({ page }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await page.goto(testLessonPath(TEST_PREVIEW_LESSON.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await expect(page.locator("#lesson-sidebar")).toBeHidden()
    const sheet = page.getByRole("dialog", { name: "Course contents" })
    const open = page.getByRole("button", { name: "Course contents" })
    await waitForHydration(open)
    await open.click()
    await sheet.getByRole("link", { name: new RegExp(TEST_PAID_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US], "u") }).click()

    await expect(page).toHaveURL(testLessonPath(TEST_PAID_LESSON.slug))
    await expect(sheet).toBeHidden()
  })

  test("on a wide screen the course contents sit beside the lesson and can be hidden", async ({ page }) => {
    await page.setViewportSize({ height: 800, width: 1280 })
    await page.goto(testLessonPath(TEST_LESSON_WITHOUT_VIDEO.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    const sidebar = page.getByRole("navigation", { name: "Course contents" })
    await expect(
      sidebar.getByRole("link", { name: new RegExp(TEST_LESSON_WITHOUT_VIDEO.title[I18N.SUPPORTED_LOCALE.EN_US], "u") }),
    ).toHaveAttribute("aria-current", "page")
    await expect(page.getByText("The recording for this lesson is on its way.")).toBeVisible()
    const hide = page.getByRole("button", { name: "Hide contents" })
    await waitForHydration(hide)
    await hide.click()
    await expect(sidebar).toBeHidden()
    await page.getByRole("button", { name: "Show contents" }).click()
    await expect(sidebar).toBeVisible()
  })
})

test("the course and its lessons read in Polish", async ({ page }) => {
  await page.goto(`/pl-PL/courses/${TEST_COURSE.slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

  await expect(page.getByRole("heading", { level: 1, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.PL_PL] })).toBeVisible()
  await expect(page.getByText("Średnio zaawansowany", { exact: true }).first()).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: "Program" })).toBeVisible()
  await page
    .getByRole("link", { name: new RegExp(`${TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.PL_PL]}.*Darmowy podgląd`, "u") })
    .click()
  await expect(page).toHaveURL(`/pl-PL${testLessonPath(TEST_PREVIEW_LESSON.slug)}`)
  await expect(page.getByRole("heading", { level: 2, name: "Najważniejsze momenty" })).toBeVisible()

  await courseBlockTitle({ page, prefix: "/pl-PL", title: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.PL_PL] })
  await expect(page.getByRole("link", { name: `${TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.PL_PL]} Darmowy podgląd` })).toBeVisible()
})
