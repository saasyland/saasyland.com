import type { Locator, Page } from "@playwright/test"

import labels from "~/messages/en-US/pages.admin.json" with { type: "json" }
import locales from "~/messages/en-US/locales.json" with { type: "json" }
import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { MAX_PAGE_SIZE } from "~/src/modules/_core/constants/pagination"
import { ROUTES } from "~/src/routes"
import coursesMessages from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import { TEST_COURSE, TEST_MATERIALS } from "~/e2e/data/courses"
import { TEST_VIDEO } from "~/e2e/data/videos"
import { expect, test } from "~/e2e/fixtures/auth"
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
import { deleteLeftoverCourse, findCourse, saveLesson, saveMaterialMove } from "~/e2e/fixtures/course-admin"
import { dragOnto } from "~/e2e/fixtures/drag"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import type { AuthPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"

const [admin] = TEST_ACCOUNTS

const GET_COURSES_FUNCTION = "getCourses"

const signInAsAdmin = async ({ authPage, page }: { readonly authPage: AuthPage; readonly page: Page }): Promise<void> => {
  await page.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })
  await authPage.gotoSignIn()
  await authPage.emailField().fill(admin.email)
  await authPage.passwordField().fill(TEST_PASSWORD)
  await authPage.signInSubmitButton().click()
  await authPage.completeTwoFactor()
  await expect(page).toHaveURL(/\/admin\/?$/u)
}

const choose = async ({ label, option, scope }: { readonly label: string; readonly option: string; readonly scope: Locator }): Promise<void> => {
  await scope.getByRole("button", { name: new RegExp(label, "u") }).click()
  await scope.page().getByRole("option", { name: option, exact: true }).click()
}

const useLibraryVideo = async (page: Page): Promise<void> => {
  await chooseRowAction({ row: page.getByRole("row", { name: "A first look" }), menu: "Actions for A first look", item: "Edit" })
  await page.getByRole("button", { name: "Use an existing video" }).click()
  await page.getByRole("dialog", { name: "Use an existing video" }).getByRole("button", { name: `Use ${TEST_VIDEO.title}` }).click()
  await expect(page.getByText("Video added to the lesson")).toBeVisible()
}

test("an administrator builds a course whose free lesson visitors can watch", async ({ appPage, authPage, browser, page }) => {
  const slug = `e2e-${crypto.randomUUID().slice(0, 8)}`
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (value: string) => {
          document.documentElement.dataset["copiedLink"] = value
        },
      },
    })
  })
  await signInAsAdmin({ page, authPage })
  try {
    await page.goto("/admin/courses", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await page.getByRole("link", { name: "New course" }).click()
    await expect(page.getByRole("heading", { level: 1, name: "New course" })).toBeVisible()
    await page.getByLabel("Title", { exact: true }).fill("Shipping the first release")
    await page.getByLabel("Summary", { exact: true }).fill("From an empty repository to a paying customer.")
    await page.getByLabel("URL slug").fill(slug)
    await choose({ scope: page.locator("form"), label: "Status", option: "Published" })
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
    await choose({ scope: lessonDialog, label: "Who can watch", option: "Everyone (free preview)" })
    await choose({ scope: lessonDialog, label: "Status", option: "Published" })
    await lessonDialog.getByRole("button", { name: "Save lesson" }).click()
    await expect(lessonDialog).toBeHidden()
    await useLibraryVideo(page)
    await page.getByRole("link", { name: "Shipping the first release" }).click()
    await expect(page.getByText(`${TEST_VIDEO.title} · 0:02`)).toBeVisible()

    const visitor = await browser.newPage()
    const playlist = visitor.waitForResponse((response) => response.url().endsWith(`/${TEST_VIDEO.id}/master.m3u8`))
    await visitor.goto(`/courses/${slug}/first-look`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(visitor.getByRole("heading", { level: 1, name: "A first look" })).toBeVisible()
    expect((await playlist).status()).toBe(200)
    await visitor.close()

    const row = await findCourse({ page, appPage, slug })
    const menu = "Actions for Shipping the first release"
    const opened = page.waitForEvent("popup")
    await chooseRowAction({ row, menu, item: coursesMessages.actions.view })
    const publicPage = await opened
    await expect(publicPage).toHaveURL(new RegExp(`/courses/${slug}$`, "u"))
    await expect(publicPage.getByRole("heading", { level: 1, name: "Shipping the first release" })).toBeVisible()
    await publicPage.close()
    await chooseRowAction({ row, menu, item: coursesMessages.actions.copyLink })
    await expect(page.getByText(coursesMessages.actions.copied)).toBeVisible()
    await expect(page.locator("html")).toHaveAttribute("data-copied-link", new URL(`/courses/${slug}`, page.url()).href)
    await chooseRowAction({ row, menu, item: coursesMessages.actions.edit })
    await expect(page.getByRole("heading", { level: 1, name: "Shipping the first release" })).toBeVisible()

    await chooseRowAction({ row: await findCourse({ page, appPage, slug }), menu, item: coursesMessages.actions.delete })
    await page.getByRole("alertdialog", { name: "Delete this course?" }).getByRole("button", { name: "Delete course" }).click()
    await expect(page.getByText("“Shipping the first release” was deleted")).toBeVisible()
    await expect(row).toHaveCount(0)
  } finally {
    await deleteLeftoverCourse({ page, appPage, pick: { slug } })
  }
})

test("an administrator translates a course from one language control and visitors read it in their language", async ({ appPage, authPage, page }) => {
  const slug = `e2e-${crypto.randomUUID().slice(0, 8)}`
  const languages = labels.components.formLanguages
  await signInAsAdmin({ page, authPage })
  try {
    await page.goto("/admin/courses/create", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await page.getByLabel("Title", { exact: true }).fill("Shipping the first release")
    await page.getByLabel("Summary", { exact: true }).fill("From an empty repository to a paying customer.")
    await page.getByLabel("URL slug").fill(slug)
    await choose({ scope: page.locator("form"), label: "Status", option: "Published" })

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
    await deleteLeftoverCourse({ page, appPage, pick: { slug } })
  }
})

test("an administrator writes a lesson, swaps its video and adds materials that visitors download", async ({
  appPage,
  authPage,
  browser,
  page,
}) => {
  const slug = `e2e-${crypto.randomUUID().slice(0, 8)}`
  const lessonPath = `/courses/${slug}/first-look`
  await signInAsAdmin({ page, authPage })
  try {
    await page.goto("/admin/courses/create", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await page.getByLabel("Title", { exact: true }).fill("Materials and recordings")
    await page.getByLabel("Summary", { exact: true }).fill("A course to try the lesson editor.")
    await page.getByLabel("URL slug").fill(slug)
    await choose({ scope: page.locator("form"), label: "Status", option: "Published" })
    await choose({ scope: page.locator("form"), label: "Level", option: "Intermediate" })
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
    await choose({ scope: lessonDialog, label: "Who can watch", option: "Everyone (free preview)" })
    await choose({ scope: lessonDialog, label: "Status", option: "Published" })
    await lessonDialog.getByRole("button", { name: "Save lesson" }).click()
    await expect(lessonDialog).toBeHidden()

    await chooseRowAction({ row: page.getByRole("row", { name: "A first look" }), menu: "Actions for A first look", item: "Edit" })
    await expect(page.getByRole("heading", { level: 1, name: "A first look" })).toBeVisible()
    await page.getByLabel("Description", { exact: true }).fill("Open `src/modules` first.\n\nThen follow one table.")
    await expect(page.getByRole("region", { name: "Description preview" }).locator("code")).toHaveText("src/modules")
    await page.getByRole("button", { name: "Add a key moment" }).click()
    await page.getByLabel("Time of moment 1", { exact: true }).fill("0:01")
    await page.getByLabel("Label of moment 1", { exact: true }).fill("The modules folder")
    await saveLesson({ page, save: async () => page.getByRole("button", { name: "Save lesson" }).click() })
    await expect(page.getByText("Lesson saved")).toBeVisible()

    await page.getByRole("button", { name: "Upload a file" }).click()
    const uploadDialog = page.getByRole("dialog", { name: coursesMessages.materials.uploadFile })
    await uploadDialog.getByLabel("Title", { exact: true }).fill("Workbook")
    await uploadDialog.locator("input[type=file]").setInputFiles(TEST_MATERIALS[0].file)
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
      page,
      move: async () =>
        dragOnto({
          source: materialList.getByRole("row", { name: "Course docs" }),
          target: materialList.getByRole("row", { name: "Workbook" }),
          dragPoints: { from: { x: 16, y: 20 }, to: { x: 40, y: 4 } },
        }),
    })
    await expect.poll(() => materialList.getByRole("row").allTextContents()).toStrictEqual([
      expect.stringContaining("Course docs"),
      expect.stringContaining("Workbook"),
    ])

    const visitor = await browser.newPage()
    await visitor.goto(lessonPath, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(visitor.getByText("The recording for this lesson is on its way.")).toBeVisible()
    const download = await visitor.getByRole("region", { name: "Materials" }).getByRole("link", { name: "Workbook" }).getAttribute("href")
    expect((await visitor.request.get(download ?? "")).status()).toBe(200)
    await expect(visitor.getByRole("link", { name: "Course docs" })).toHaveAttribute("href", "/docs/features/courses")
    await expect(visitor.getByRole("region", { name: "Materials" }).getByRole("link").first()).toHaveAccessibleName("Course docs")

    await page.getByRole("button", { name: "Use an existing video" }).click()
    await page.getByRole("dialog", { name: "Use an existing video" }).getByRole("button", { name: `Use ${TEST_VIDEO.title}` }).click()
    await expect(page.getByText("Plays for everyone who may open the lesson")).toBeVisible()

    const playlist = visitor.waitForResponse((response) => response.url().endsWith(`/${TEST_VIDEO.id}/master.m3u8`))
    await visitor.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    expect((await playlist).status()).toBe(200)
    await visitor.close()

    const row = await findCourse({ page, appPage, slug })
    await chooseRowAction({ row, menu: "Actions for Materials and recordings", item: "Delete" })
    await page.getByRole("alertdialog", { name: "Delete this course?" }).getByRole("button", { name: "Delete course" }).click()
    await expect(row).toHaveCount(0)
    expect((await page.request.get(download ?? "")).status()).toBe(404)
  } finally {
    await deleteLeftoverCourse({ page, appPage, pick: { slug } })
  }
})

test("an administrator finds a course by its slug, filters the catalogue by status, hides a column, shows the largest page and gets that layout from the server after a reload", async ({
  appPage,
  authPage,
  browser,
  page,
}) => {
  await signInAsAdmin({ page, authPage })
  await page.goto(ROUTES.ADMIN.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const { headers } = coursesMessages.table
  const grid = gridOf({ page, label: coursesMessages.title })
  const rows = grid.locator("tbody tr")

  await page.getByRole("searchbox", { name: coursesMessages.table.search }).fill(TEST_COURSE.slug)
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(TEST_COURSE.title["en-US"])
  await filterByOption({ grid, column: headers.status, option: coursesMessages.form.statuses.draft })
  await expect(filteredEmpty(grid)).toBeVisible()
  await removeFilter({ grid, column: headers.status })
  await expect(rows).toHaveCount(1)

  const headerNames = grid.getByRole("columnheader")
  await hideColumn({ grid, column: headers.kind })
  await showLargestPage(grid)
  const fixedHeaders = ["", gridMessages.rows.header, headers.position]
  const arranged = [...fixedHeaders, headers.course, headers.status, headers.lessons, headers.updated, gridMessages.actions.header]
  await expect(headerNames).toHaveText(arranged)

  const firstPaint = await browser.newPage({ javaScriptEnabled: false, storageState: await page.context().storageState() })
  await firstPaint.goto(ROUTES.ADMIN.COURSES.INDEX)
  const served = gridOf({ page: firstPaint, label: coursesMessages.title })
  await expect(served.getByRole("columnheader")).toHaveText(arranged)
  await expect(rowsPerPage(served)).toContainText(String(MAX_PAGE_SIZE))
  await firstPaint.close()

  const listing = `${SERVER_FUNCTION_PATH}${(await builtServerFunction(GET_COURSES_FUNCTION)).id}`
  const isListing = (url: string): boolean => new URL(url).pathname === listing
  const listed: string[] = []
  page.on("request", (request) => {
    if (isListing(request.url())) {
      listed.push(decodeURIComponent(request.url()))
    }
  })
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await appPage.waitForHydration(grid)
  await expect(headerNames).toHaveText(arranged)
  await expect(rowsPerPage(grid)).toContainText(String(MAX_PAGE_SIZE))
  const searched = page.waitForResponse((response) => isListing(response.url()))
  await page.getByRole("searchbox", { name: coursesMessages.table.search }).fill(TEST_COURSE.slug)
  await searched
  expect(listed).toHaveLength(1)
  expect(listed[0]).toContain(TEST_COURSE.slug)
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
