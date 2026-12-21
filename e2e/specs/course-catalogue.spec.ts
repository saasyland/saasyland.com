import type { Locator, Page } from "@playwright/test"
import { join } from "node:path"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { COURSE_SHOWCASE } from "~/src/modules/course/course.constants"
import { COURSE_COVER_PATH_PREFIX, COURSE_COVER_STORED_TYPES } from "~/src/modules/course/course.cover"
import { VIDEO_FILES } from "~/src/modules/video/video.constants"

import { TEST_VIDEO } from "~/e2e/data/videos"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import {
  DRAG_STEPS,
  courseRow,
  createCourse,
  deleteCourse,
  importCourse,
  moveCourseToTop,
  openCatalogueOrder,
  saveCourseMove,
} from "~/e2e/fixtures/course-admin"
import { gridMessages, gridOf } from "~/e2e/fixtures/data-grid"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import coursesMessages from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

test.describe.configure({ mode: "default" })

const LESSONS_PAST_THE_BLOCK = 2

const COVER_FILE = join(TEST_VIDEO.fixture, VIDEO_FILES.POSTER)

const coverSource = (extension: string): RegExp =>
  new RegExp(`^${COURSE_COVER_PATH_PREFIX}/[\\da-f-]{36}/[\\da-f-]{36}(?:-\\d+)?\\.${extension}$`, "u")

const encodedCoverExtension = async (page: Page): Promise<keyof typeof COURSE_COVER_STORED_TYPES> => {
  const image = await page.evaluate((type) => document.createElement("canvas").toDataURL(type), COURSE_COVER_STORED_TYPES.webp)

  return image.startsWith(`data:${COURSE_COVER_STORED_TYPES.webp}`) ? "webp" : "jpg"
}

const showcaseOf = async (visitor: Page): Promise<Locator> => {
  await visitor.goto(ROUTES.HOME, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  const showcase = visitor.locator("#toolkit article").nth(1)
  await showcase.scrollIntoViewIfNeeded()

  return showcase
}

const loadedSource = async (image: Locator): Promise<string> => {
  await image.scrollIntoViewIfNeeded()
  await expect.poll(() => image.evaluate((element: HTMLImageElement) => element.complete && element.naturalWidth > 0)).toBe(true)

  return image.evaluate((element: HTMLImageElement) => new URL(element.currentSrc).pathname)
}

test("an administrator orders the catalogue by dragging a course and with the keyboard, then deletes the selected courses together", async ({
  appPage,
  browser,
  page,
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const first = { slug: `e2e-${suffix}-a`, title: `Catalogue order ${suffix} a` }
  const second = { slug: `e2e-${suffix}-b`, title: `Catalogue order ${suffix} b` }
  await signInAsAdmin(page)
  for (const course of [first, second]) {
    await createCourse({ appPage, course, page })
  }

  const grid = gridOf({ label: coursesMessages.title, page })
  const rowOf = (course: { readonly slug: string }): Locator => grid.getByRole("row").filter({ hasText: course.slug })
  const handleOf = (course: { readonly slug: string }): Locator => rowOf(course).getByRole("button", { name: gridMessages.rows.handle })
  const rowIndex = (course: { readonly slug: string }): Promise<number> =>
    rowOf(course).evaluate((row: HTMLTableRowElement) => row.rowIndex)
  const isAbove = async ({
    lower,
    upper,
  }: {
    readonly lower: { readonly slug: string }
    readonly upper: { readonly slug: string }
  }): Promise<boolean> => (await rowIndex(upper)) < (await rowIndex(lower))
  const openCatalogue = async (): Promise<void> => {
    await openCatalogueOrder({ appPage, page })
    await waitForHydration(handleOf(second))
  }

  try {
    await openCatalogue()
    expect(await isAbove({ lower: second, upper: first })).toBe(true)

    await saveCourseMove({ move: () => handleOf(second).dragTo(rowOf(first), { steps: DRAG_STEPS }), page })
    await openCatalogue()
    expect(await isAbove({ lower: first, upper: second })).toBe(true)

    const visitor = await browser.newPage()
    await visitor.goto(ROUTES.COURSES, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(visitor.getByRole("link").filter({ hasText: suffix }).first()).toContainText(second.title)
    await visitor.close()

    await saveCourseMove({ move: () => handleOf(second).press("ArrowDown"), page })
    await expect(handleOf(second)).toBeFocused()
    await openCatalogue()
    expect(await isAbove({ lower: second, upper: first })).toBe(true)
  } finally {
    await openCatalogue()
    for (const course of [first, second]) {
      await rowOf(course).getByRole("checkbox", { name: gridMessages.selection.selectRow }).focus()
      await page.keyboard.press("Space")
    }

    const bar = page.getByRole("region", { name: gridMessages.selection.region })
    await bar.getByRole("button", { name: "Delete 2 courses" }).click()
    const confirm = page.getByRole("alertdialog", { name: "Delete 2 courses?" })
    await expect(confirm.getByRole("heading", { name: "Delete 2 courses?" })).toBeVisible()
    await confirm.getByRole("button", { name: "Delete 2 courses" }).click()
    await expect(page.getByText("2 courses were deleted")).toBeVisible()
    await expect(rowOf(first)).toHaveCount(0)
    await expect(rowOf(second)).toHaveCount(0)
  }
})

test("a course created and renamed in the admin reaches the landing page and the catalogue without a deploy", async ({
  appPage,
  browser,
  page,
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const slug = `e2e-fresh-${suffix}`
  const title = `Fresh course ${suffix}`
  const renamed = `Renamed course ${suffix}`
  const href = `${ROUTES.COURSES}/${slug}`
  await signInAsAdmin(page)
  const visitor = await browser.newPage()

  const landingShows = async (name: string): Promise<void> => {
    const showcase = await showcaseOf(visitor)
    await expect(showcase.getByRole("link", { exact: true, name }).and(visitor.locator(`[href="${href}"]`))).toBeVisible()
  }

  await createCourse({ appPage, course: { slug, title }, page })
  const editor = page.url()

  try {
    await openCatalogueOrder({ appPage, page })
    await moveCourseToTop(courseRow({ page, slug }))

    await landingShows(title)

    await appPage.open(editor)
    await page.getByLabel("Title", { exact: true }).fill(renamed)
    await page.getByRole("button", { name: "Save details" }).click()
    await expect(page.getByText("Details saved").last()).toBeVisible()

    await landingShows(renamed)
    await visitor.goto(ROUTES.COURSES, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(visitor.getByRole("link", { name: new RegExp(renamed, "u") })).toHaveAttribute("href", href)
  } finally {
    await deleteCourse({ appPage, page, pick: { slug } })
    await visitor.close()
  }
})

test("an administrator uploads a course cover that the catalogue, the landing page and the course page show, then removes it", async ({
  appPage,
  browser,
  page,
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const slug = `e2e-cover-${suffix}`
  const title = `Covered course ${suffix}`
  const href = `${ROUTES.COURSES}/${slug}`
  await signInAsAdmin(page)
  const visitor = await browser.newPage()

  await createCourse({ appPage, course: { slug, title }, page })
  const editor = page.url()

  try {
    const card = page.locator("form").filter({ has: page.getByRole("heading", { level: 2, name: "Cover" }) })
    await expect(card.locator("[data-slot=course-cover]")).toHaveAttribute("aria-hidden", "true")
    await card.locator("input[type=file]").setInputFiles(COVER_FILE)
    await card.getByRole("button", { name: "Upload cover" }).click()
    await expect(page.getByText("Cover saved").last()).toBeVisible()
    const preview = card.getByRole("img", { name: title })
    const source = await loadedSource(preview)
    const extension = await encodedCoverExtension(page)
    const stored = coverSource(extension)
    expect(source).toMatch(stored)
    await expect(card.getByRole("button", { name: "Replace cover" })).toBeVisible()

    const served = await page.request.get(source)
    expect(served.status()).toBe(HTTP_STATUS.OK)
    expect(served.headers()["content-type"]).toBe(COURSE_COVER_STORED_TYPES[extension])
    expect(served.headers()["cache-control"]).toBe("public, max-age=31536000, immutable")

    await openCatalogueOrder({ appPage, page })
    await moveCourseToTop(courseRow({ page, slug }))

    await visitor.goto(ROUTES.COURSES, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const catalogueCard = visitor.getByRole("link", { name: new RegExp(title, "u") })
    expect(await loadedSource(catalogueCard.locator("img"))).toMatch(stored)

    const showcase = await showcaseOf(visitor)
    await expect(showcase.locator(`a[href="${href}"]`).first()).toBeVisible()
    const tile = showcase
      .locator("li")
      .filter({ has: visitor.locator(`a[href="${href}"]`) })
      .first()
    expect(await loadedSource(tile.locator("img").first())).toMatch(stored)

    await visitor.goto(href, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    expect(await loadedSource(visitor.getByRole("img", { name: title }))).toMatch(stored)
    await expect(visitor.locator('meta[property="og:image"]')).toHaveAttribute("content", new RegExp(`${COURSE_COVER_PATH_PREFIX}/`, "u"))

    await appPage.open(editor)
    await card.getByRole("button", { name: "Remove cover" }).click()
    await page
      .getByRole("alertdialog", { name: coursesMessages.cover.removeDialog.title })
      .getByRole("button", { name: "Remove cover" })
      .click()
    await expect(page.getByText("Cover removed").last()).toBeVisible()
    await expect(card.locator("[data-slot=course-cover]")).toHaveAttribute("aria-hidden", "true")

    await visitor.goto(ROUTES.COURSES, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(catalogueCard.locator("[data-slot=course-cover]")).toHaveAttribute("aria-hidden", "true")
    await expect(catalogueCard.locator("img")).toHaveCount(0)
  } finally {
    await deleteCourse({ appPage, page, pick: { slug } })
    await visitor.close()
  }
})

test("a course with more lessons than the landing page's course block lists ends its tile with a link to the course that counts the rest", async ({
  appPage,
  browser,
  page,
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const slug = `e2e-long-${suffix}`
  const title = `Long course ${suffix}`
  const href = `${ROUTES.COURSES}/${slug}`
  const lessons = Array.from(
    { length: COURSE_SHOWCASE.LESSONS + LESSONS_PAST_THE_BLOCK },
    (_, index) => `Lesson ${String(index + 1)} of ${suffix}`,
  )
  await signInAsAdmin(page)
  const visitor = await browser.newPage()

  await importCourse({
    appPage,
    course: { chapters: [{ lessons, title: `Chapter ${suffix}` }], slug, title },
    file: test.info().outputPath("long-course.json"),
    page,
  })

  try {
    await openCatalogueOrder({ appPage, page })
    await moveCourseToTop(courseRow({ page, slug }))

    const showcase = await showcaseOf(visitor)
    const tile = showcase.getByRole("listitem").filter({ has: visitor.getByRole("link", { exact: true, name: title }) })
    await expect(tile.locator("[data-slot=lesson-title]")).toHaveText(lessons.slice(0, COURSE_SHOWCASE.LESSONS))
    const rest = tile.getByRole("link", { name: /more lessons?$/u })
    await expect(rest).toHaveText(`+ ${String(LESSONS_PAST_THE_BLOCK)} more lessons`)
    await expect(rest).toHaveAttribute("href", href)

    await rest.click()
    await expect(visitor).toHaveURL(href)
    await expect(visitor.getByRole("heading", { level: 1, name: title })).toBeVisible()
  } finally {
    await deleteCourse({ appPage, page, pick: { slug } })
    await visitor.close()
  }
})
