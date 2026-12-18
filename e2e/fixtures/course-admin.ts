import assert from "node:assert/strict"
import { readFile, writeFile } from "node:fs/promises"

import type { Locator, Page } from "@playwright/test"

import coursesMessages from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import { COURSE_DOCUMENT, COURSE_STATUS } from "~/src/modules/course/course.constants"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { LESSON_ACCESS, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import type { AuthPage, BasePage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { chooseRowAction, gridMessages, gridOf, showLargestPage } from "~/e2e/fixtures/data-grid"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { expect } from "~/e2e/fixtures/test"

const [admin] = TEST_ACCOUNTS

const MOVE_COURSE_FUNCTION = "moveCourse"
const MOVE_LESSON_ATTACHMENT_FUNCTION = "moveLessonAttachment"
const REORDER_CURRICULUM_FUNCTION = "reorderCurriculum"
const UPDATE_LESSON_FUNCTION = "updateLesson"

const FIRST_BODY_ROW = 1

const COURSE_TEMPLATE_PATH = "content/courses/saasy-land-courses.json"

export const COURSE_EDITOR_PATH = /\/admin\/courses\/(?<courseId>[\da-f-]{36})$/u

export interface DraftCourse {
  readonly slug: string
  readonly status?: string
  readonly title: string
}

export interface DraftLesson {
  readonly access?: string
  readonly slug: string
  readonly status?: string
  readonly title: string
}

export const newSlug = (): string => `e2e-${crypto.randomUUID().slice(0, 8)}`

export const signInAsAdmin = async (page: Page, authPage: AuthPage): Promise<void> => {
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
}

export const choose = async (scope: Locator, label: string, option: string): Promise<void> => {
  await scope.getByRole("button", { name: new RegExp(label, "u") }).click()
  await scope.page().getByRole("option", { exact: true, name: option }).click()
  await expect(scope.page().getByRole("listbox")).toHaveCount(0)
}

export const fillCourse = async (page: Page, { slug, status = "Published", title }: DraftCourse): Promise<void> => {
  await page.getByLabel("Title", { exact: true }).fill(title)
  await page.getByLabel("Summary", { exact: true }).fill("A course the end-to-end suite builds and removes.")
  await page.getByLabel("URL slug").fill(slug)
  await choose(page.locator("form"), "Status", status)
}

export const createCourse = async (page: Page, appPage: BasePage, course: DraftCourse): Promise<string> => {
  await page.goto(ROUTES.ADMIN.COURSES.CREATE, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await fillCourse(page, course)
  await page.getByRole("button", { name: "Create course" }).click()
  await expect(page).toHaveURL(COURSE_EDITOR_PATH)
  await appPage.waitForAppReady()

  return COURSE_EDITOR_PATH.exec(new URL(page.url()).pathname)?.groups?.["courseId"] ?? ""
}

const DIALOG_OPEN_TIMEOUT_MS = 2000

const openDialog = async (trigger: Locator, dialog: Locator): Promise<void> => {
  await expect(async () => {
    if (!(await dialog.isVisible())) {
      await trigger.click()
    }
    await expect(dialog).toBeVisible({ timeout: DIALOG_OPEN_TIMEOUT_MS })
  }).toPass()
}

export const addChapter = async (page: Page, title: string): Promise<void> => {
  const dialog = page.getByRole("dialog", { name: "Add chapter" })
  await openDialog(page.getByRole("button", { exact: true, name: "Add chapter" }), dialog)
  await dialog.getByLabel("Chapter title").fill(title)
  await dialog.getByRole("button", { name: "Save chapter" }).click()
  await expect(dialog).toBeHidden()
}

export const addLesson = async (
  page: Page,
  chapter: string,
  { access = "Everyone (free preview)", slug, status = "Published", title }: DraftLesson,
): Promise<Locator> => {
  const dialog = page.getByRole("dialog", { name: "Add lesson" })
  await openDialog(page.getByRole("button", { exact: true, name: `Add lesson to ${chapter}` }), dialog)
  await dialog.getByLabel("Lesson title").fill(title)
  await dialog.getByLabel("Summary", { exact: true }).fill("A lesson the end-to-end suite builds and removes.")
  await dialog.getByLabel("URL slug").fill(slug)
  await choose(dialog, "Who can watch", access)
  await choose(dialog, "Status", status)
  await dialog.getByRole("button", { name: "Save lesson" }).click()

  return dialog
}

export interface ImportedCourse {
  readonly chapters: readonly { readonly lessons: readonly string[]; readonly title: string }[]
  readonly slug: string
  readonly title: string
}

const courseDocument = async ({ chapters, slug, title }: ImportedCourse) => {
  const [template] = courseZodSchemas.courseDocument.parse(JSON.parse(await readFile(COURSE_TEMPLATE_PATH, "utf8"))).courses
  assert(template)
  const [chapterTemplate] = template.chapters
  assert(chapterTemplate)
  const [lessonTemplate] = chapterTemplate.lessons
  assert(lessonTemplate)

  return courseZodSchemas.courseDocument.parse({
    courses: [
      {
        ...template,
        chapters: chapters.map((chapter) => ({
          ...chapterTemplate,
          lessons: chapter.lessons.map((lesson) => ({
            ...lessonTemplate,
            access: LESSON_ACCESS.PREVIEW,
            slug: lesson.toLowerCase(),
            status: LESSON_STATUS.PUBLISHED,
            summary: { "en-US": `${lesson} summary.` },
            title: { "en-US": lesson },
          })),
          summary: {},
          title: { "en-US": chapter.title },
        })),
        slug,
        status: COURSE_STATUS.PUBLISHED,
        summary: { "en-US": "A course the end-to-end suite imports and removes." },
        title: { "en-US": title },
      },
    ],
    format: COURSE_DOCUMENT.FORMAT,
    version: COURSE_DOCUMENT.VERSION,
  })
}

export const importCourse = async (page: Page, appPage: BasePage, course: ImportedCourse, file: string): Promise<void> => {
  await writeFile(file, JSON.stringify(await courseDocument(course)))
  await page.goto(ROUTES.ADMIN.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("button", { exact: true, name: coursesMessages.transfer.import }).click()
  const dialog = page.getByRole("dialog", { name: coursesMessages.transfer.dialog.title })
  await dialog.locator("input[type=file]").setInputFiles(file)
  await dialog.getByRole("button", { name: coursesMessages.transfer.dialog.check }).click()
  await expect(dialog.getByText(coursesMessages.transfer.plan.title)).toBeVisible()
  await dialog.getByRole("button", { exact: true, name: coursesMessages.transfer.dialog.confirm }).click()
  await expect(page.getByText(coursesMessages.transfer.dialog.imported)).toBeVisible()
  await expect(dialog).toBeHidden()
}

export const courseGrid = (page: Page): Locator => gridOf(page, coursesMessages.title)

export const courseRow = (page: Page, slug: string): Locator => courseGrid(page).getByRole("row").filter({ hasText: slug })

const searchCourses = async (page: Page, appPage: BasePage, slug: string): Promise<Locator> => {
  await page.goto(ROUTES.ADMIN.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const grid = courseGrid(page)
  await grid.getByRole("searchbox", { name: coursesMessages.table.search }).fill(slug)

  return grid
}

export const findCourse = async (page: Page, appPage: BasePage, slug: string): Promise<Locator> => {
  const grid = await searchCourses(page, appPage, slug)
  await expect(grid.locator("tbody tr")).toHaveCount(1)
  const row = courseRow(page, slug)
  await expect(row).toBeVisible()

  return row
}

export const openCatalogueOrder = async (page: Page, appPage: BasePage): Promise<void> => {
  await page.goto(ROUTES.ADMIN.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await appPage.waitForHydration(courseGrid(page))
  await showLargestPage(courseGrid(page))
}

const deleteRow = async (row: Locator): Promise<void> => {
  await chooseRowAction(row, /^Actions for /u, coursesMessages.actions.delete)
  await row.page().getByRole("alertdialog", { name: "Delete this course?" }).getByRole("button", { name: "Delete course" }).click()
  await expect(row).toHaveCount(0)
}

export const deleteCourse = async (page: Page, appPage: BasePage, { slug }: Pick<DraftCourse, "slug">): Promise<void> => {
  await deleteRow(await findCourse(page, appPage, slug))
}

export const deleteLeftoverCourse = async (page: Page, appPage: BasePage, { slug }: Pick<DraftCourse, "slug">): Promise<void> => {
  const grid = await searchCourses(page, appPage, slug)
  await expect(grid.locator("tbody tr").filter({ hasNotText: slug })).toHaveCount(0)
  const row = courseRow(page, slug)
  if ((await row.count()) > 0) {
    await deleteRow(row)
  }
}

const saveThrough = async (page: Page, serverFunction: string, action: () => Promise<void>): Promise<void> => {
  const path = `${SERVER_FUNCTION_PATH}${(await builtServerFunction(serverFunction)).id}`
  const saved = page.waitForResponse((response) => new URL(response.url()).pathname === path)
  await action()
  expect((await saved).ok()).toBe(true)
}

export const saveCourseMove = async (page: Page, move: () => Promise<void>): Promise<void> => saveThrough(page, MOVE_COURSE_FUNCTION, move)

export const saveCurriculumMove = async (page: Page, move: () => Promise<void>): Promise<void> => saveThrough(page, REORDER_CURRICULUM_FUNCTION, move)

export const saveMaterialMove = async (page: Page, move: () => Promise<void>): Promise<void> => saveThrough(page, MOVE_LESSON_ATTACHMENT_FUNCTION, move)

export const saveLesson = async (page: Page, save: () => Promise<void>): Promise<void> => saveThrough(page, UPDATE_LESSON_FUNCTION, save)

export const moveCourseToTop = async (appPage: BasePage, row: Locator): Promise<void> => {
  const handle = row.getByRole("button", { name: gridMessages.rows.handle })
  const place = async (): Promise<number> => row.evaluate((element: HTMLTableRowElement) => element.rowIndex)
  await appPage.waitForHydration(handle)
  while ((await place()) > FIRST_BODY_ROW) {
    await saveCourseMove(row.page(), async () => handle.press("ArrowUp"))
  }
}
