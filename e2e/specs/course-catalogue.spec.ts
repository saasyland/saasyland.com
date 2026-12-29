import type { Locator, Page } from "@playwright/test"
import { join } from "node:path"

import { HTTP } from "~/src/modules/_core/constants/http"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { COURSE } from "~/src/modules/course/course.constants"
import { VIDEO } from "~/src/modules/video/video.constants"

import { TEST_VIDEO } from "~/e2e/data/videos"
import { signInAsAdmin } from "~/e2e/fixtures/auth"
import { expect, test } from "~/e2e/fixtures/course"
import {
  DRAG_STEPS,
  courseRow,
  createCourse,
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

const COVER_FILE = join(TEST_VIDEO.fixture, VIDEO.FILES.POSTER)

const coverSource = (extension: string): RegExp =>
  new RegExp(`^${STATIC_FILES.PATH_PREFIX.COURSE_COVER}/[\\da-f-]{36}/[\\da-f-]{36}(?:-\\d+)?\\.${extension}$`, "u")

const encodedCoverExtension = async (page: Page): Promise<keyof typeof COURSE.COVER.STORED_TYPES> => {
  const image = await page.evaluate((type) => document.createElement("canvas").toDataURL(type), COURSE.COVER.STORED_TYPES.webp)

  return image.startsWith(`data:${COURSE.COVER.STORED_TYPES.webp}`) ? "webp" : "jpg"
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
  courses,
  page,
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const first = await courses.build({ chapters: [], title: `Catalogue order ${suffix} a` })
  const second = await courses.build({ chapters: [], title: `Catalogue order ${suffix} b` })
  await signInAsAdmin(page)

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

  await openCatalogue()
  expect(await isAbove({ lower: second, upper: first })).toBe(true)

  await test.step("drag the second course above the first", async () => {
    await saveCourseMove({ move: () => handleOf(second).dragTo(rowOf(first), { steps: DRAG_STEPS }), page })
    await openCatalogue()
    expect(await isAbove({ lower: first, upper: second })).toBe(true)
  })

  await using visitor = await browser.newPage()

  await test.step("a visitor sees the second course first", async () => {
    await visitor.goto(ROUTES.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(visitor.getByRole("link").filter({ hasText: suffix }).first()).toContainText(second.title)
  })

  await test.step("move the second course back down with the keyboard", async () => {
    await saveCourseMove({ move: () => handleOf(second).press("ArrowDown"), page })
    await expect(handleOf(second)).toBeFocused()
    await openCatalogue()
    expect(await isAbove({ lower: second, upper: first })).toBe(true)
  })

  await test.step("select both courses with the keyboard and delete them together", async () => {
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
  })
})

test("a course created and renamed in the admin reaches the landing page and the catalogue without a deploy", async ({
  appPage,
  browser,
  courseSlug,
  page,
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const title = `Fresh course ${suffix}`
  const renamed = `Renamed course ${suffix}`
  const href = `${ROUTES.COURSES.INDEX}/${courseSlug}`
  await signInAsAdmin(page)
  await using visitor = await browser.newPage()

  const landingShows = async (name: string): Promise<void> => {
    const showcase = await showcaseOf(visitor)
    await expect(showcase.getByRole("link", { exact: true, name }).and(visitor.locator(`[href="${href}"]`))).toBeVisible()
  }

  await createCourse({ appPage, course: { slug: courseSlug, title }, page })
  const editor = page.url()

  await openCatalogueOrder({ appPage, page })
  await moveCourseToTop(courseRow({ page, slug: courseSlug }))

  await landingShows(title)

  await appPage.open(editor)
  await page.getByLabel("Title", { exact: true }).fill(renamed)
  await page.getByRole("button", { name: "Save details" }).click()
  await expect(page.getByText("Details saved").last()).toBeVisible()

  await landingShows(renamed)
  await visitor.goto(ROUTES.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await expect(visitor.getByRole("link", { name: new RegExp(renamed, "u") })).toHaveAttribute("href", href)
})

test("an administrator uploads a course cover that the catalogue, the landing page and the course page show, then removes it", async ({
  appPage,
  browser,
  courseSlug,
  page,
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const title = `Covered course ${suffix}`
  const href = `${ROUTES.COURSES.INDEX}/${courseSlug}`
  await signInAsAdmin(page)
  await using visitor = await browser.newPage()

  await createCourse({ appPage, course: { slug: courseSlug, title }, page })
  const editor = page.url()

  const card = page.locator("form").filter({ has: page.getByRole("heading", { level: 2, name: "Cover" }) })

  const extension = await encodedCoverExtension(page)
  const stored = coverSource(extension)
  await test.step("upload a cover, which the editor shows and browsers may keep for a year", async () => {
    await expect(card.locator("[data-slot=course-cover]")).toHaveAttribute("aria-hidden", "true")
    await card.locator("input[type=file]").setInputFiles(COVER_FILE)
    await card.getByRole("button", { name: "Upload cover" }).click()
    await expect(page.getByText("Cover saved").last()).toBeVisible()
    const preview = card.getByRole("img", { name: title })
    const source = await loadedSource(preview)
    expect(source).toMatch(stored)
    await expect(card.getByRole("button", { name: "Replace cover" })).toBeVisible()

    const served = await page.request.get(source)
    expect(served.status()).toBe(HTTP.STATUS.OK)
    expect(served.headers()["content-type"]).toBe(COURSE.COVER.STORED_TYPES[extension])
    expect(served.headers()["cache-control"]).toBe("public, max-age=31536000, immutable")
  })

  await openCatalogueOrder({ appPage, page })
  await moveCourseToTop(courseRow({ page, slug: courseSlug }))

  const catalogueCard = visitor.getByRole("link", { name: new RegExp(title, "u") })
  await test.step("the catalogue shows the cover", async () => {
    await visitor.goto(ROUTES.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    expect(await loadedSource(catalogueCard.locator("img"))).toMatch(stored)
  })

  await test.step("the landing page shows the cover", async () => {
    const showcase = await showcaseOf(visitor)
    await expect(showcase.locator(`a[href="${href}"]`).first()).toBeVisible()
    const tile = showcase
      .locator("li")
      .filter({ has: visitor.locator(`a[href="${href}"]`) })
      .first()
    expect(await loadedSource(tile.locator("img").first())).toMatch(stored)
  })

  await test.step("the course page shows the cover and names it for link previews", async () => {
    await visitor.goto(href, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    expect(await loadedSource(visitor.getByRole("img", { name: title }))).toMatch(stored)
    await expect(visitor.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      new RegExp(`${STATIC_FILES.PATH_PREFIX.COURSE_COVER}/`, "u"),
    )
  })

  await test.step("remove the cover", async () => {
    await appPage.open(editor)
    await card.getByRole("button", { name: "Remove cover" }).click()
    await page
      .getByRole("alertdialog", { name: coursesMessages.cover.removeDialog.title })
      .getByRole("button", { name: "Remove cover" })
      .click()
    await expect(page.getByText("Cover removed").last()).toBeVisible()
    await expect(card.locator("[data-slot=course-cover]")).toHaveAttribute("aria-hidden", "true")
  })

  await test.step("the catalogue shows the course without a cover", async () => {
    await visitor.goto(ROUTES.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(catalogueCard.locator("[data-slot=course-cover]")).toHaveAttribute("aria-hidden", "true")
    await expect(catalogueCard.locator("img")).toHaveCount(0)
  })
})

test("a course with more lessons than the landing page's course block lists ends its tile with a link to the course that counts the rest", async ({
  appPage,
  browser,
  courseSlug,
  page,
}) => {
  const suffix = crypto.randomUUID().slice(0, 8)
  const title = `Long course ${suffix}`
  const href = `${ROUTES.COURSES.INDEX}/${courseSlug}`
  const lessons = Array.from({ length: COURSE.SHOWCASE.LESSONS + LESSONS_PAST_THE_BLOCK }, (_, index) => `Lesson ${index + 1} of ${suffix}`)
  await signInAsAdmin(page)
  await using visitor = await browser.newPage()

  await importCourse({
    appPage,
    course: { chapters: [{ lessons, title: `Chapter ${suffix}` }], slug: courseSlug, title },
    file: test.info().outputPath("long-course.json"),
    page,
  })

  await openCatalogueOrder({ appPage, page })
  await moveCourseToTop(courseRow({ page, slug: courseSlug }))

  const showcase = await showcaseOf(visitor)
  const tile = showcase.getByRole("listitem").filter({ has: visitor.getByRole("link", { exact: true, name: title }) })
  await expect(tile.locator("[data-slot=lesson-title]")).toHaveText(lessons.slice(0, COURSE.SHOWCASE.LESSONS))
  const rest = tile.getByRole("link", { name: /more lessons?$/u })
  await expect(rest).toHaveText(`+ ${LESSONS_PAST_THE_BLOCK} more lessons`)
  await expect(rest).toHaveAttribute("href", href)

  await rest.click()
  await expect(visitor).toHaveURL(href)
  await expect(visitor.getByRole("heading", { level: 1, name: title })).toBeVisible()
})
