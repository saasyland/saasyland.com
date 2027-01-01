import type { Page } from "@playwright/test"
import assert from "node:assert/strict"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { PAGINATION } from "~/src/modules/_core/constants/pagination"

import { formatClock } from "~/src/lib/time/duration"

import { TEST_COURSE, TEST_WORKBOOK } from "~/e2e/data/courses"
import { TABLE_ROW_SEARCH } from "~/e2e/data/table-rows"
import { TEST_VIDEO } from "~/e2e/data/videos"
import { signInAsAdmin } from "~/e2e/fixtures/auth"
import { expect, test } from "~/e2e/fixtures/course"
import {
  COURSE_EDITOR_PATH,
  addChapter,
  addLesson,
  choose,
  fillCourse,
  findCourse,
  saveLesson,
  saveMaterialMove,
} from "~/e2e/fixtures/course-admin"
import {
  chooseRowAction,
  expectViewInAddress,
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
import { SERVER_FUNCTION_PATH, builtServerFunction, serverFunctionRequests } from "~/e2e/fixtures/server-functions"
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

test("a new course's editor opens without a request for the list the administrator left, and the list shows the course when it is opened again", async ({
  appPage,
  courseSlug,
  page,
}) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.COURSES.INDEX)
  await page.getByRole("link", { name: "New course" }).click()
  await fillCourse({ draftCourse: { slug: courseSlug, title: "A listed course" }, page })
  const { id: list } = await builtServerFunction(GET_COURSES_FUNCTION)
  const requests = serverFunctionRequests(page)

  await page.getByRole("button", { name: "Create course" }).click()
  await expect(page).toHaveURL(COURSE_EDITOR_PATH)
  await expect(page.getByRole("heading", { level: 1, name: "A listed course" })).toBeVisible()
  await appPage.waitForAppReady()
  expect(requests.filter((url) => url.includes(list))).toStrictEqual([])

  await page.goBack()
  await page.goBack()
  await expect(page).toHaveURL((url) => url.pathname === ROUTES.ADMIN.COURSES.INDEX)
  await expect(page.getByRole("main").getByText(courseSlug)).toBeVisible()
})

test("an administrator builds a course whose free lesson visitors can watch", async ({ appPage, browser, courseSlug, page }) => {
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

  await test.step("create the course", async () => {
    await appPage.open(ROUTES.ADMIN.COURSES.INDEX)
    await page.getByRole("link", { name: "New course" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "New course" })).toBeVisible()
    await fillCourse({ draftCourse: { slug: courseSlug, title: "Shipping the first release" }, page })
    await page.getByRole("button", { name: "Create course" }).click()
    await expect(page).toHaveURL(COURSE_EDITOR_PATH)
    await expect(page.getByRole("heading", { level: 1, name: "Shipping the first release" })).toBeVisible()
  })

  await test.step("add a chapter and a free lesson", async () => {
    await addChapter({ page, title: "Getting started" })
    await expect(page.getByRole("heading", { level: 3, name: "Getting started" })).toBeVisible()

    const lessonDialog = await addLesson({ chapter: "Getting started", draftLesson: { slug: "first-look", title: "A first look" }, page })
    await expect(lessonDialog).toBeHidden()
  })

  await test.step("put a video from the library on the lesson", async () => {
    await useLibraryVideo(page)
    await page.getByRole("link", { name: "Shipping the first release" }).click()
    await expect(page.getByText(`${TEST_VIDEO.title} · ${formatClock(TEST_VIDEO.durationMs)}`)).toBeVisible()
  })

  await test.step("a visitor watches the lesson", async () => {
    await using visitor = await browser.newPage()
    const playlist = visitor.waitForResponse(`**/${TEST_VIDEO.id}/master.m3u8`)
    await visitor.goto(`/courses/${courseSlug}/first-look`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(visitor.getByRole("heading", { level: 1, name: "A first look" })).toBeVisible()
    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
  })

  const row = await findCourse({ appPage, page, slug: courseSlug })
  const menu = "Actions for Shipping the first release"

  await test.step("open the public page from the course's row", async () => {
    const opened = page.waitForEvent("popup")
    await chooseRowAction({ item: coursesMessages.actions.view, menu, row })
    await using publicPage = await opened
    await expect(publicPage).toHaveURL(new RegExp(`/courses/${courseSlug}$`, "u"))
    await expect(publicPage.getByRole("heading", { level: 1, name: "Shipping the first release" })).toBeVisible()
  })

  await test.step("copy the link and open the editor from the course's row", async () => {
    await chooseRowAction({ item: coursesMessages.actions.copyLink, menu, row })
    await expect(page.getByText(coursesMessages.actions.copied)).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("data-copied-link", new URL(`/courses/${courseSlug}`, page.url()).href)
    await chooseRowAction({ item: coursesMessages.actions.edit, menu, row })
    await expect(page.getByRole("heading", { level: 1, name: "Shipping the first release" })).toBeVisible()
  })

  await test.step("delete the course", async () => {
    await chooseRowAction({ item: coursesMessages.actions.delete, menu, row: await findCourse({ appPage, page, slug: courseSlug }) })
    await page.getByRole("alertdialog", { name: "Delete this course?" }).getByRole("button", { name: "Delete course" }).click()
    await expect(page.getByText("“Shipping the first release” was deleted")).toBeVisible()
    await expect(row).toHaveCount(0)
  })
})

test("an administrator translates a course from one language control and visitors read it in their language", async ({
  appPage,
  courseSlug,
  page,
}) => {
  const languages = labels.components.formLanguages
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.COURSES.CREATE)
  await fillCourse({ draftCourse: { slug: courseSlug, title: "Shipping the first release" }, page })

  await test.step("write the title and the summary in Polish", async () => {
    await page.getByRole("button", { name: new RegExp(languages.label, "u") }).click()
    await page.getByRole("searchbox", { name: languages.search }).fill("pol")
    await page.getByRole("option", { name: /pl-PL/u }).click()
    await expect(page.getByText("Shipping the first release", { exact: true })).toBeVisible()
    await page.getByLabel("Title", { exact: true }).fill("Pierwsze wydanie")
    await page.getByLabel("Summary", { exact: true }).fill("Od pustego repozytorium do płacącego klienta.")
  })

  await test.step("write the German title in the panel that lists every language", async () => {
    await page.getByRole("button", { name: languages.panel.open }).click()
    const panel = page.getByRole("dialog", { name: languages.panel.title })
    await panel.getByRole("searchbox", { name: languages.panel.search }).fill("germ")
    await panel.getByLabel(locales[I18N.SUPPORTED_LOCALE.DE_DE], { exact: true }).fill("Die erste Version")
    await panel.getByRole("button", { name: languages.panel.done }).click()
    await expect(panel).toBeHidden()
  })

  await page.getByRole("button", { name: "Create course" }).click()
  await expect(page).toHaveURL(COURSE_EDITOR_PATH)

  await test.step("visitors read the course in Polish and in German", async () => {
    await page.goto(`/pl-PL/courses/${courseSlug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page.getByRole("heading", { level: 1, name: "Pierwsze wydanie" })).toBeVisible()
    await page.goto(`/de-DE/courses/${courseSlug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(page.getByRole("heading", { level: 1, name: "Die erste Version" })).toBeVisible()
  })
})

test("an administrator writes a lesson, swaps its video and adds materials that visitors download", async ({
  appPage,
  browser,
  courseSlug,
  page,
}) => {
  const lessonPath = `/courses/${courseSlug}/first-look`
  await signInAsAdmin(page)

  await test.step("create the course with an outcome", async () => {
    await appPage.open(ROUTES.ADMIN.COURSES.CREATE)
    await fillCourse({ draftCourse: { slug: courseSlug, title: "Materials and recordings" }, page })
    await choose({ label: "Level", option: "Intermediate", scope: page.locator("form") })
    await page.getByRole("button", { name: "Add an outcome" }).click()
    await page.getByLabel("Outcome 1", { exact: true }).fill("Edit every part of a lesson")
    await page.getByRole("button", { name: "Create course" }).click()
    await expect(page).toHaveURL(COURSE_EDITOR_PATH)
  })

  await test.step("add a chapter and a free lesson", async () => {
    await addChapter({ page, summary: "What the course covers.", title: "Getting started" })
    await expect(page.getByText("What the course covers.")).toBeVisible()

    const lessonDialog = await addLesson({ chapter: "Getting started", draftLesson: { slug: "first-look", title: "A first look" }, page })
    await expect(lessonDialog).toBeHidden()
  })

  await test.step("write the description of the lesson and a key moment", async () => {
    await chooseRowAction({ item: "Edit", menu: "Actions for A first look", row: page.getByRole("row", { name: "A first look" }) })
    await expect(page.getByRole("heading", { level: 1, name: "A first look" })).toBeVisible()
    await page.getByLabel("Description", { exact: true }).fill("Open `src/modules` first.\n\nThen follow one table.")
    await expect(page.getByRole("region", { name: "Description preview" }).locator("code")).toHaveText("src/modules")
    await page.getByRole("button", { name: "Add a key moment" }).click()
    await page.getByLabel("Time of moment 1", { exact: true }).fill("0:01")
    await page.getByLabel("Label of moment 1", { exact: true }).fill("The modules folder")
    await saveLesson({ page, save: () => page.getByRole("button", { name: "Save lesson" }).click() })
    await expect(page.getByText("Lesson saved")).toBeVisible()
  })

  await test.step("add a file and a link as materials", async () => {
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
  })

  await test.step("drag the link above the file", async () => {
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
  })

  await using visitor = await browser.newPage()

  const workbook = await test.step("a visitor downloads the file, with the recording still on its way", async () => {
    await visitor.goto(lessonPath, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(visitor.getByText("The recording for this lesson is on its way.")).toBeVisible()
    const download = await visitor.getByRole("region", { name: "Materials" }).getByRole("link", { name: "Workbook" }).getAttribute("href")
    assert.ok(download)
    const response = await visitor.request.get(download)
    expect(response.status()).toBe(HTTP.STATUS.OK)
    await expect(visitor.getByRole("link", { name: "Course docs" })).toHaveAttribute("href", "/docs/features/courses")
    await expect(visitor.getByRole("region", { name: "Materials" }).getByRole("link").first()).toHaveAccessibleName("Course docs")

    return download
  })

  await test.step("add a video from the library, which the visitor then watches", async () => {
    await page.getByRole("button", { name: "Use an existing video" }).click()
    await page
      .getByRole("dialog", { name: "Use an existing video" })
      .getByRole("button", { name: `Use ${TEST_VIDEO.title}` })
      .click()
    await expect(page.getByText("Plays for everyone who may open the lesson")).toBeVisible()

    const playlist = visitor.waitForResponse(`**/${TEST_VIDEO.id}/master.m3u8`)
    await visitor.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
  })

  await test.step("delete the course, which deletes its file", async () => {
    const row = await findCourse({ appPage, page, slug: courseSlug })
    await chooseRowAction({ item: "Delete", menu: "Actions for Materials and recordings", row })
    await page.getByRole("alertdialog", { name: "Delete this course?" }).getByRole("button", { name: "Delete course" }).click()
    await expect(row).toHaveCount(0)
    const deleted = await page.request.get(workbook)
    expect(deleted.status()).toBe(HTTP.STATUS.NOT_FOUND)
  })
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

  await test.step("find the course by its slug, and filter by a status it does not have", async () => {
    await page.getByRole("searchbox", { name: coursesMessages.table.search }).fill(TEST_COURSE.slug)
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText(TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US])
    await filterByOption({ column: headers.status, grid, option: coursesMessages.form.statuses.draft })
    await expect(filteredEmpty(grid)).toBeVisible()
    await removeFilter({ column: headers.status, grid })
    await expect(rows).toHaveCount(1)
  })

  const headerNames = grid.getByRole("columnheader")

  const fixedHeaders = ["", gridMessages.rows.header, headers.position]
  const arranged = [...fixedHeaders, headers.course, headers.status, headers.lessons, headers.updated, gridMessages.actions.header]

  await test.step("hide a column and show the largest page", async () => {
    await hideColumn({ column: headers.kind, grid })
    await showLargestPage(grid)
    await expect(headerNames).toHaveText(arranged)
  })

  await test.step("the server renders the same layout for a page without JavaScript", async () => {
    await using firstPaint = await browser.newPage({ javaScriptEnabled: false, storageState: await page.context().storageState() })
    await firstPaint.goto(ROUTES.ADMIN.COURSES.INDEX)
    const served = gridOf({ label: coursesMessages.title, page: firstPaint })
    await expect(served.getByRole("columnheader")).toHaveText(arranged)
    await expect(rowsPerPage(served)).toContainText(String(PAGINATION.PAGE_SIZE.MAX))
  })

  await test.step("the layout and the search stay after a reload, and a new search then asks the server once", async () => {
    const word = "walkthrough"
    const search = page.getByRole("searchbox", { name: coursesMessages.table.search })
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
    await expect(rowsPerPage(grid)).toContainText(String(PAGINATION.PAGE_SIZE.MAX))
    await expect(search).toHaveValue(TEST_COURSE.slug)
    await expect(rows).toHaveCount(1)
    const searched = page.waitForResponse((response) => isListing(response.url()))
    await search.fill(word)
    await searched
    const [searchRequest] = listed

    expect(listed).toHaveLength(1)
    expect(searchRequest).toContain(word)
  })

  await test.step("reset the layout", async () => {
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
})

test("the courses table keeps its filter, sorting and page in the address", async ({ appPage, page }) => {
  const { headers } = coursesMessages.table
  await signInAsAdmin(page)
  await expectViewInAddress({
    appPage,
    filter: (grid) => filterByOption({ column: headers.status, grid, option: coursesMessages.form.statuses.draft }),
    label: coursesMessages.title,
    page,
    path: ROUTES.ADMIN.COURSES.INDEX,
    search: TABLE_ROW_SEARCH,
    sortedColumn: headers.updated,
  })
})
