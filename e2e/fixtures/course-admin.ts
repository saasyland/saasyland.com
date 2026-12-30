import type { Locator, Page } from "@playwright/test"
import assert from "node:assert/strict"
import { writeFile } from "node:fs/promises"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSE } from "~/src/modules/course/course.constants"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { LESSON } from "~/src/modules/lesson/lesson.constants"

import { jsonFileText } from "~/src/lib/encoding/json-file"
import { readJson } from "~/src/lib/programs/read-json"

import { BUILT_COURSE_SLUG_PREFIX } from "~/e2e/data/courses"
import { chooseRowAction, gridMessages, gridOf, showLargestPage } from "~/e2e/fixtures/data-grid"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { expect } from "~/e2e/fixtures/test"
import type { BasePage } from "~/e2e/pages/base-page"
import coursesMessages from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const MOVE_COURSE_FUNCTION = "moveCourse"
const REORDER_CURRICULUM_FUNCTION = "reorderCurriculum"
const REORDER_LESSON_ATTACHMENTS_FUNCTION = "reorderLessonAttachments"
const UPDATE_LESSON_FUNCTION = "updateLesson"

export const DRAG_STEPS = 10

const COURSE_TEMPLATE_PATH = "content/courses/saasy-land-courses.json"

export const COURSE_EDITOR_PATH = /\/admin\/courses\/(?<courseId>[\da-f-]{36})$/u

interface DraftCourse {
  readonly slug: string
  readonly status?: string
  readonly title: string
}

export const newSlug = (): string => `${BUILT_COURSE_SLUG_PREFIX}${crypto.randomUUID().slice(0, 8)}`

export const choose = async ({
  label,
  option,
  scope,
}: {
  readonly label: string
  readonly option: string
  readonly scope: Locator
}): Promise<void> => {
  await scope.getByRole("button", { name: new RegExp(label, "u") }).click()
  await scope.page().getByRole("option", { exact: true, name: option }).click()
  await expect(scope.page().getByRole("listbox")).toHaveCount(0)
}

export const fillCourse = async ({
  draftCourse: { slug, status = "Published", title },
  page,
}: {
  readonly draftCourse: DraftCourse
  readonly page: Page
}): Promise<void> => {
  await page.getByLabel("Title", { exact: true }).fill(title)
  await page.getByLabel("Summary", { exact: true }).fill("A course the end-to-end suite builds and removes.")
  await page.getByLabel("URL slug").fill(slug)
  await choose({ label: "Status", option: status, scope: page.locator("form") })
}

export const createCourse = async ({
  appPage,
  course,
  page,
}: {
  readonly appPage: BasePage
  readonly course: DraftCourse
  readonly page: Page
}): Promise<string> => {
  await appPage.open(ROUTES.ADMIN.COURSES.CREATE)
  await fillCourse({ draftCourse: course, page })
  await page.getByRole("button", { name: "Create course" }).click()
  await expect(page).toHaveURL(COURSE_EDITOR_PATH)
  await appPage.waitForAppReady()

  return COURSE_EDITOR_PATH.exec(new URL(page.url()).pathname)?.groups?.["courseId"] ?? ""
}

const openDialog = async ({ dialog, trigger }: { readonly dialog: Locator; readonly trigger: Locator }): Promise<void> => {
  await waitForHydration(trigger)
  await trigger.click()
  await expect(dialog).toBeVisible()
}

export const addChapter = async ({
  page,
  summary,
  title,
}: {
  readonly page: Page
  readonly summary?: string
  readonly title: string
}): Promise<void> => {
  const dialog = page.getByRole("dialog", { name: "Add chapter" })
  await openDialog({ dialog, trigger: page.getByRole("button", { exact: true, name: "Add chapter" }) })
  await dialog.getByLabel("Chapter title").fill(title)
  if (summary) {
    await dialog.getByLabel("Summary", { exact: true }).fill(summary)
  }

  await dialog.getByRole("button", { name: "Save chapter" }).click()
  await expect(dialog).toBeHidden()
}

export const addLesson = async ({
  chapter,
  draftLesson: { access = "Everyone (free preview)", slug, status = "Published", title, type },
  page,
}: {
  readonly chapter: string
  readonly draftLesson: {
    readonly access?: string
    readonly slug: string
    readonly status?: string
    readonly title: string
    readonly type?: string
  }
  readonly page: Page
}): Promise<Locator> => {
  const dialog = page.getByRole("dialog", { name: "Add lesson" })
  await openDialog({ dialog, trigger: page.getByRole("button", { exact: true, name: `Add lesson to ${chapter}` }) })
  await dialog.getByLabel("Lesson title").fill(title)
  await dialog.getByLabel("Summary", { exact: true }).fill("A lesson the end-to-end suite builds and removes.")
  await dialog.getByLabel("URL slug").fill(slug)
  await choose({ label: "Who can watch", option: access, scope: dialog })
  await choose({ label: "Status", option: status, scope: dialog })
  if (type) {
    await choose({ label: "Lesson type", option: type, scope: dialog })
  }

  await dialog.getByRole("button", { name: "Save lesson" }).click()

  return dialog
}

interface ImportedCourse {
  readonly chapters: readonly { readonly lessons: readonly string[]; readonly title: string }[]
  readonly slug: string
  readonly title: string
}

const courseDocument = ({ chapters, slug, title }: ImportedCourse) => {
  const [template] = readJson({ path: COURSE_TEMPLATE_PATH, schema: courseZodSchemas.courseDocument }).courses
  assert.ok(template)
  const [chapterTemplate] = template.chapters
  assert.ok(chapterTemplate)
  const [lessonTemplate] = chapterTemplate.lessons
  assert.ok(lessonTemplate)

  return courseZodSchemas.courseDocument.parse({
    courses: [
      {
        ...template,
        chapters: chapters.map((chapter) => ({
          ...chapterTemplate,
          lessons: chapter.lessons.map((lesson) => ({
            ...lessonTemplate,
            access: LESSON.ACCESS.PREVIEW,
            slug: lesson.toLowerCase().replaceAll(" ", "-"),
            status: LESSON.STATUS.PUBLISHED,
            summary: { [I18N.SUPPORTED_LOCALE.EN_US]: `${lesson} summary.` },
            title: { [I18N.SUPPORTED_LOCALE.EN_US]: lesson },
          })),
          summary: {},
          title: { [I18N.SUPPORTED_LOCALE.EN_US]: chapter.title },
        })),
        slug,
        status: COURSE.STATUS.PUBLISHED,
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "A course the end-to-end suite imports and removes." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: title },
      },
    ],
    format: COURSE.DOCUMENT.FORMAT,
    version: COURSE.DOCUMENT.VERSION,
  })
}

export const importCourse = async ({
  appPage,
  course,
  file,
  page,
}: {
  readonly appPage: BasePage
  readonly course: ImportedCourse
  readonly file: string
  readonly page: Page
}): Promise<void> => {
  await writeFile(file, jsonFileText(courseDocument(course)))
  await appPage.open(ROUTES.ADMIN.COURSES.INDEX)
  await page.getByRole("button", { exact: true, name: coursesMessages.transfer.import }).click()
  const dialog = page.getByRole("dialog", { name: coursesMessages.transfer.dialog.title })
  await dialog.locator("input[type=file]").setInputFiles(file)
  await dialog.getByRole("button", { name: coursesMessages.transfer.dialog.check }).click()
  await expect(dialog.getByText(coursesMessages.transfer.plan.title)).toBeVisible()
  await dialog.getByRole("button", { exact: true, name: coursesMessages.transfer.dialog.confirm }).click()
  await expect(page.getByText(coursesMessages.transfer.dialog.imported)).toBeVisible()
  await expect(dialog).toBeHidden()
}

export const courseGrid = (page: Page): Locator => gridOf({ label: coursesMessages.title, page })

export const courseRow = ({ page, slug }: { readonly page: Page; readonly slug: string }): Locator =>
  courseGrid(page).getByRole("row").filter({ hasText: slug })

const searchCourses = async ({
  appPage,
  page,
  slug,
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly slug: string
}): Promise<Locator> => {
  await appPage.open(ROUTES.ADMIN.COURSES.INDEX)
  const grid = courseGrid(page)
  await grid.getByRole("searchbox", { name: coursesMessages.table.search }).fill(slug)

  return grid
}

export const findCourse = async ({
  appPage,
  page,
  slug,
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly slug: string
}): Promise<Locator> => {
  const grid = await searchCourses({ appPage, page, slug })
  await expect(grid.locator("tbody tr")).toHaveCount(1)
  const row = courseRow({ page, slug })
  await expect(row).toBeVisible()

  return row
}

export const openCatalogueOrder = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await appPage.open(ROUTES.ADMIN.COURSES.INDEX)
  await waitForHydration(courseGrid(page))
  await showLargestPage(courseGrid(page))
}

const deleteRow = async (row: Locator): Promise<void> => {
  await chooseRowAction({ item: coursesMessages.actions.delete, menu: /^Actions for /u, row })
  await row.page().getByRole("alertdialog", { name: "Delete this course?" }).getByRole("button", { name: "Delete course" }).click()
  await expect(row).toHaveCount(0)
}

export const deleteCourse = async ({
  appPage,
  page,
  pick: { slug },
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly pick: Pick<DraftCourse, "slug">
}): Promise<void> => {
  await deleteRow(await findCourse({ appPage, page, slug }))
}

export const deleteLeftoverCourse = async ({
  appPage,
  page,
  pick: { slug },
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly pick: Pick<DraftCourse, "slug">
}): Promise<void> => {
  const grid = await searchCourses({ appPage, page, slug })
  await expect(grid.locator("tbody tr").filter({ hasNotText: slug })).toHaveCount(0)

  const row = courseRow({ page, slug })
  if ((await row.count()) > 0) {
    await deleteRow(row)
  }
}

const saveThrough = async ({
  action,
  page,
  serverFunction,
}: {
  readonly action: () => Promise<void>
  readonly page: Page
  readonly serverFunction: string
}): Promise<void> => {
  const built = await builtServerFunction(serverFunction)
  const path = `${SERVER_FUNCTION_PATH}${built.id}`
  const saved = page.waitForResponse((response) => new URL(response.url()).pathname === path)
  await action()
  const savedResponse = await saved
  expect(savedResponse.ok()).toBe(true)
}

export const saveCourseMove = ({ move, page }: { readonly move: () => Promise<void>; readonly page: Page }): Promise<void> =>
  saveThrough({ action: move, page, serverFunction: MOVE_COURSE_FUNCTION })

export const saveCurriculumMove = ({ move, page }: { readonly move: () => Promise<void>; readonly page: Page }): Promise<void> =>
  saveThrough({ action: move, page, serverFunction: REORDER_CURRICULUM_FUNCTION })

export const saveMaterialMove = ({ move, page }: { readonly move: () => Promise<void>; readonly page: Page }): Promise<void> =>
  saveThrough({ action: move, page, serverFunction: REORDER_LESSON_ATTACHMENTS_FUNCTION })

export const saveLesson = ({ page, save }: { readonly page: Page; readonly save: () => Promise<void> }): Promise<void> =>
  saveThrough({ action: save, page, serverFunction: UPDATE_LESSON_FUNCTION })

export const moveCourseToTop = async (row: Locator): Promise<void> => {
  const handle = row.getByRole("button", { name: gridMessages.rows.handle })
  const page = row.page()
  const firstRow = courseGrid(page).locator("tbody tr").first()
  await waitForHydration(handle)
  await saveCourseMove({ move: () => handle.dragTo(firstRow, { steps: DRAG_STEPS }), page })
}
