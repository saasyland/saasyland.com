import type { Page } from "@playwright/test"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"

import { TEST_COURSE, TEST_WORKBOOK } from "~/e2e/data/courses"
import { TEST_VIDEO } from "~/e2e/data/videos"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { choose, deleteLeftoverCourse, findCourse, saveLesson, saveMaterialMove } from "~/e2e/fixtures/course-admin"
import {
  chooseRowAction,
  filterByOption,
  filteredEmpty,
  gridMessages,
  gridOf,
  hideColumn,
  removeFilter,
  resetLayout,
  rowsPerPage,
  showLargestPage,
} from "~/e2e/fixtures/data-grid"
import { dragOnto } from "~/e2e/fixtures/drag"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import locales from "~/messages/en-US/locales.json" with { type: "json" }
import coursesMessages from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import labels from "~/messages/en-US/pages.admin.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const GET_COURSES_FUNCTION = "getCourses"

const useLibraryVideo = async (page: Page): Promise<void> => {
  await chooseRowAction({ item: "Edit", menu: "Actions for A first look", row: page.getByRole("row", { name: "A first look" }) })
  await page.getByRole("button", { name: "Use an existing video" }).click()
  await page
    .getByRole("dialog", { name: "Use an existing video" })
    .getByRole("button", { name: `Use ${TEST_VIDEO.title}` })
    .click()
  await expect(page.getByText("Video added to the lesson")).toBeVisible()
}

test("an administrator builds a course whose free lesson visitors can watch", async ({ appPage, browser, page }) => {
  const slug = `e2e-${crypto.randomUUID().slice(0, 8)}`
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (value: string) => {
          document.documentElement.dataset["copiedLink"] = value
        },
      },
    })
  })
  await signInAsAdmin(page)
  try {
    await appPage.open("/admin/courses")
    await page.getByRole("link", { name: "New course" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "New course" })).toBeVisible()
    await page.getByLabel("Title", { exact: true }).fill("Shipping the first release")
    await page.getByLabel("Summary", { exact: true }).fill("From an empty repository to a paying customer.")
    await page.getByLabel("URL slug").fill(slug)
    await choose({ label: "Status", option: "Published", scope: page.locator("form") })
    await page.getByRole("button", { name: "Create course" }).click()
    await expect(page).toHaveURL(/\/admin\/courses\/[\da-f-]{36}$/u)
    await expect(page.getByRole("heading", { level: 1, name: "Shipping the first release" })).toBeVisible()

    await page.getByRole("button", { name: "Add chapter" }).click()
    const chapterDialog = page.getByRole("dialog", { name: coursesMessages.chapter.add })
    await chapterDialog.getByLabel("Chapter title").fill("Getting started")
    await chapterDialog.getByRole("button", { name: "Save chapter" }).click()
    await expect(chapterDialog).toBeHidden()
    await expect(page.getByRole("heading", { level: 3, name: "Getting started" })).toBeVisible()

    await page.getByRole("button", { name: "Add lesson" }).click()
    const lessonDialog = page.getByRole("dialog", { name: coursesMessages.lesson.add })
    await lessonDialog.getByLabel("Lesson title").fill("A first look")
    await lessonDialog.getByLabel("Summary", { exact: true }).fill("What you are about to build.")
    await lessonDialog.getByLabel("URL slug").fill("first-look")
    await choose({ label: "Who can watch", option: "Everyone (free preview)", scope: lessonDialog })
    await choose({ label: "Status", option: "Published", scope: lessonDialog })
    await lessonDialog.getByRole("button", { name: "Save lesson" }).click()
    await expect(lessonDialog).toBeHidden()
    await useLibraryVideo(page)
    await page.getByRole("link", { name: "Shipping the first release" }).click()
    await expect(page.getByText(`${TEST_VIDEO.title} · 0:02`)).toBeVisible()

    const visitor = await browser.newPage()
    const playlist = visitor.waitForResponse((response) => response.url().endsWith(`/${TEST_VIDEO.id}/master.m3u8`))
    await visitor.goto(`/courses/${slug}/first-look`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(visitor.getByRole("heading", { level: 1, name: "A first look" })).toBeVisible()
    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP_STATUS.OK)
    await visitor.close()

    const row = await findCourse({ appPage, page, slug })
    const menu = "Actions for Shipping the first release"
    const opened = page.waitForEvent("popup")
    await chooseRowAction({ item: coursesMessages.actions.view, menu, row })
    const publicPage = await opened
    await expect(publicPage).toHaveURL(new RegExp(`/courses/${slug}$`, "u"))
    await expect(publicPage.getByRole("heading", { level: 1, name: "Shipping the first release" })).toBeVisible()
    await publicPage.close()
    await chooseRowAction({ item: coursesMessages.actions.copyLink, menu, row })
    await expect(page.getByText(coursesMessages.actions.copied)).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("data-copied-link", new URL(`/courses/${slug}`, page.url()).href)
    await chooseRowAction({ item: coursesMessages.actions.edit, menu, row })
    await expect(page.getByRole("heading", { level: 1, name: "Shipping the first release" })).toBeVisible()

    await chooseRowAction({ item: coursesMessages.actions.delete, menu, row: await findCourse({ appPage, page, slug }) })
    await page.getByRole("alertdialog", { name: "Delete this course?" }).getByRole("button", { name: "Delete course" }).click()
    await expect(page.getByText("“Shipping the first release” was deleted")).toBeVisible()
    await expect(row).toHaveCount(0)
  } finally {
    await deleteLeftoverCourse({ appPage, page, pick: { slug } })
  }
})

test("an administrator translates a course from one language control and visitors read it in their language", async ({ appPage, page }) => {
  const slug = `e2e-${crypto.randomUUID().slice(0, 8)}`
  const languages = labels.components.formLanguages
  await signInAsAdmin(page)
  try {
    await appPage.open("/admin/courses/create")
    await page.getByLabel("Title", { exact: true }).fill("Shipping the first release")
    await page.getByLabel("Summary", { exact: true }).fill("From an empty repository to a paying customer.")
    await page.getByLabel("URL slug").fill(slug)
    await choose({ label: "Status", option: "Published", scope: page.locator("form") })

    await page.getByRole("button", { name: new RegExp(languages.label, "u") }).click()
    await page.getByRole("searchbox", { name: languages.search }).fill("pol")
    await page.getByRole("option", { name: /pl-PL/u }).click()
    await expect(page.getByText("Shipping the first release", { exact: true })).toBeVisible()
    await page.getByLabel("Title", { exact: true }).fill("Pierwsze wydanie")
    await page.getByLabel("Summary", { exact: true }).fill("Od pustego repozytorium do płacącego klienta.")

    await page.getByRole("button", { name: languages.panel.open }).click()
    const panel = page.getByRole("dialog", { name: languages.panel.title })
    await panel.getByRole("searchbox", { name: languages.panel.search }).fill("germ")
    await panel.getByLabel(locales["de-DE"], { exact: true }).fill("Die erste Version")
    await panel.getByRole("button", { name: languages.panel.done }).click()
    await expect(panel).toBeHidden()

    await page.getByRole("button", { name: "Create course" }).click()
    await expect(page).toHaveURL(/\/admin\/courses\/[\da-f-]{36}$/u)

    await page.goto(`/pl-PL/courses/${slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page.getByRole("heading", { level: 1, name: "Pierwsze wydanie" })).toBeVisible()
    await page.goto(`/de-DE/courses/${slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page.getByRole("heading", { level: 1, name: "Die erste Version" })).toBeVisible()
  } finally {
    await deleteLeftoverCourse({ appPage, page, pick: { slug } })
  }
})

test("an administrator writes a lesson, swaps its video and adds materials that visitors download", async ({ appPage, browser, page }) => {
  const slug = `e2e-${crypto.randomUUID().slice(0, 8)}`
  const lessonPath = `/courses/${slug}/first-look`
  await signInAsAdmin(page)
  try {
    await appPage.open("/admin/courses/create")
    await page.getByLabel("Title", { exact: true }).fill("Materials and recordings")
    await page.getByLabel("Summary", { exact: true }).fill("A course to try the lesson editor.")
    await page.getByLabel("URL slug").fill(slug)
    await choose({ label: "Status", option: "Published", scope: page.locator("form") })
    await choose({ label: "Level", option: "Intermediate", scope: page.locator("form") })
    await page.getByRole("button", { name: "Add an outcome" }).click()
    await page.getByLabel("Outcome 1", { exact: true }).fill("Edit every part of a lesson")
    await page.getByRole("button", { name: "Create course" }).click()
    await expect(page).toHaveURL(/\/admin\/courses\/[\da-f-]{36}$/u)

    await page.getByRole("button", { name: "Add chapter" }).click()
    const chapterDialog = page.getByRole("dialog", { name: coursesMessages.chapter.add })
    await chapterDialog.getByLabel("Chapter title").fill("Getting started")
    await chapterDialog.getByLabel("Summary", { exact: true }).fill("What the course covers.")
    await chapterDialog.getByRole("button", { name: "Save chapter" }).click()
    await expect(page.getByText("What the course covers.")).toBeVisible()

    await page.getByRole("button", { name: "Add lesson" }).click()
    const lessonDialog = page.getByRole("dialog", { name: coursesMessages.lesson.add })
    await lessonDialog.getByLabel("Lesson title").fill("A first look")
    await lessonDialog.getByLabel("Summary", { exact: true }).fill("What you are about to build.")
    await lessonDialog.getByLabel("URL slug").fill("first-look")
    await choose({ label: "Who can watch", option: "Everyone (free preview)", scope: lessonDialog })
    await choose({ label: "Status", option: "Published", scope: lessonDialog })
    await lessonDialog.getByRole("button", { name: "Save lesson" }).click()
    await expect(lessonDialog).toBeHidden()

    await chooseRowAction({ item: "Edit", menu: "Actions for A first look", row: page.getByRole("row", { name: "A first look" }) })
    await expect(page.getByRole("heading", { level: 1, name: "A first look" })).toBeVisible()
    await page.getByLabel("Description", { exact: true }).fill("Open `src/modules` first.\n\nThen follow one table.")
    await expect(page.getByRole("region", { name: "Description preview" }).locator("code")).toHaveText("src/modules")
    await page.getByRole("button", { name: "Add a key moment" }).click()
    await page.getByLabel("Time of moment 1", { exact: true }).fill("0:01")
    await page.getByLabel("Label of moment 1", { exact: true }).fill("The modules folder")
    await saveLesson({ page, save: () => page.getByRole("button", { name: "Save lesson" }).click() })
    await expect(page.getByText("Lesson saved")).toBeVisible()

    await page.getByRole("button", { name: "Upload a file" }).click()
    const uploadDialog = page.getByRole("dialog", { name: coursesMessages.materials.uploadFile })
    await uploadDialog.getByLabel("Title", { exact: true }).fill("Workbook")
    await uploadDialog.locator("input[type=file]").setInputFiles(TEST_WORKBOOK.file)
    await uploadDialog.getByRole("button", { name: "Save material" }).click()
    await expect(uploadDialog).toBeHidden()
    await expect(page.getByText("workbook.pdf ·")).toBeVisible()

    await page.getByRole("button", { name: "Add a link" }).click()
    const linkDialog = page.getByRole("dialog", { name: coursesMessages.materials.addLink })
    await linkDialog.getByLabel("Title", { exact: true }).fill("Course docs")
    await linkDialog.getByLabel("Link", { exact: true }).fill("/docs/features/courses")
    await linkDialog.getByRole("button", { name: "Save material" }).click()
    await expect(linkDialog).toBeHidden()

    const materialList = page.getByRole("grid", { name: "Materials" })
    await saveMaterialMove({
      move: () =>
        dragOnto({
          dragPoints: { from: { x: 16, y: 20 }, to: { x: 40, y: 4 } },
          source: materialList.getByRole("row", { name: "Course docs" }),
          target: materialList.getByRole("row", { name: "Workbook" }),
        }),

      page,
    })
    await expect
      .poll(() => materialList.getByRole("row").allTextContents())
      .toStrictEqual([expect.stringContaining("Course docs"), expect.stringContaining("Workbook")])

    const visitor = await browser.newPage()
    await visitor.goto(lessonPath, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(visitor.getByText("The recording for this lesson is on its way.")).toBeVisible()
    const download = await visitor.getByRole("region", { name: "Materials" }).getByRole("link", { name: "Workbook" }).getAttribute("href")
    const response = await visitor.request.get(download ?? "")
    expect(response.status()).toBe(HTTP_STATUS.OK)
    await expect(visitor.getByRole("link", { name: "Course docs" })).toHaveAttribute("href", "/docs/features/courses")
    await expect(visitor.getByRole("region", { name: "Materials" }).getByRole("link").first()).toHaveAccessibleName("Course docs")

    await page.getByRole("button", { name: "Use an existing video" }).click()
    await page
      .getByRole("dialog", { name: "Use an existing video" })
      .getByRole("button", { name: `Use ${TEST_VIDEO.title}` })
      .click()
    await expect(page.getByText("Plays for everyone who may open the lesson")).toBeVisible()

    const playlist = visitor.waitForResponse((answer) => answer.url().endsWith(`/${TEST_VIDEO.id}/master.m3u8`))
    await visitor.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP_STATUS.OK)
    await visitor.close()

    const row = await findCourse({ appPage, page, slug })
    await chooseRowAction({ item: "Delete", menu: "Actions for Materials and recordings", row })
    await page.getByRole("alertdialog", { name: "Delete this course?" }).getByRole("button", { name: "Delete course" }).click()
    await expect(row).toHaveCount(0)
    const deleted = await page.request.get(download ?? "")
    expect(deleted.status()).toBe(HTTP_STATUS.NOT_FOUND)
  } finally {
    await deleteLeftoverCourse({ appPage, page, pick: { slug } })
  }
})

test("an administrator finds a course by its slug, filters the catalogue by status, hides a column, shows the largest page and gets that layout from the server after a reload", async ({
  appPage,
  browser,
  page,
}) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.COURSES.INDEX)
  const { headers } = coursesMessages.table
  const grid = gridOf({ label: coursesMessages.title, page })
  const rows = grid.locator("tbody tr")

  await page.getByRole("searchbox", { name: coursesMessages.table.search }).fill(TEST_COURSE.slug)
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(TEST_COURSE.title["en-US"])
  await filterByOption({ column: headers.status, grid, option: coursesMessages.form.statuses.draft })
  await expect(filteredEmpty(grid)).toBeVisible()
  await removeFilter({ column: headers.status, grid })
  await expect(rows).toHaveCount(1)

  const headerNames = grid.getByRole("columnheader")
  await hideColumn({ column: headers.kind, grid })
  await showLargestPage(grid)
  const fixedHeaders = ["", gridMessages.rows.header, headers.position]
  const arranged = [...fixedHeaders, headers.course, headers.status, headers.lessons, headers.updated, gridMessages.actions.header]
  await expect(headerNames).toHaveText(arranged)

  const firstPaint = await browser.newPage({ javaScriptEnabled: false, storageState: await page.context().storageState() })
  await firstPaint.goto(ROUTES.ADMIN.COURSES.INDEX)
  const served = gridOf({ label: coursesMessages.title, page: firstPaint })
  await expect(served.getByRole("columnheader")).toHaveText(arranged)
  await expect(rowsPerPage(served)).toContainText(String(MAX_PAGE_SIZE))
  await firstPaint.close()

  const serverFunction = await builtServerFunction(GET_COURSES_FUNCTION)
  const listing = `${SERVER_FUNCTION_PATH}${serverFunction.id}`
  const isListing = (url: string): boolean => new URL(url).pathname === listing
  const listed: string[] = []
  page.on("request", (request) => {
    if (isListing(request.url())) {
      listed.push(decodeURIComponent(request.url()))
    }
  })
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await waitForHydration(grid)
  await expect(headerNames).toHaveText(arranged)
  await expect(rowsPerPage(grid)).toContainText(String(MAX_PAGE_SIZE))
  const searched = page.waitForResponse((response) => isListing(response.url()))
  await page.getByRole("searchbox", { name: coursesMessages.table.search }).fill(TEST_COURSE.slug)
  await searched
  const [searchRequest] = listed

  expect(listed).toHaveLength(1)
  expect(searchRequest).toContain(TEST_COURSE.slug)
  await resetLayout(grid)
  await expect(headerNames).toHaveText([
    ...fixedHeaders,
    headers.course,
    headers.kind,
    headers.status,
    headers.lessons,
    headers.updated,
    gridMessages.actions.header,
  ])
})
