import type { Locator, Page, Request } from "@playwright/test"
import { readFile, writeFile } from "node:fs/promises"

import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { CONTENT_TYPE, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { COURSE_STATUS } from "~/src/modules/course/course.constants"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import {
  LESSON_ATTACHMENT_EXTENSIONS,
  LESSON_ATTACHMENT_MAX_BYTES,
  LESSON_ATTACHMENT_MAX_MEGABYTES,
  LESSON_ATTACHMENT_UPLOADS_PER_MINUTE,
} from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { UPLOAD_FIELDS } from "~/src/modules/lesson-attachment/lesson-attachment.files"
import { LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import { type BuiltLesson, TEST_COURSE, TEST_WORKBOOK } from "~/e2e/data/courses"
import { TEST_VIDEO } from "~/e2e/data/videos"
import { signInThroughTheApi } from "~/e2e/fixtures/auth"
import { expect, lessonToBuild, openCourseEditor, openLessonEditor, test } from "~/e2e/fixtures/course"
import { addLesson, choose, saveLesson } from "~/e2e/fixtures/course-admin"
import { chooseRowAction } from "~/e2e/fixtures/data-grid"
import { SERVER_FUNCTION_HEADER, SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import validations from "~/messages/en-US/course.validations.json" with { type: "json" }
import errors from "~/messages/en-US/errors.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const CHAPTER = "Getting started"
const LESSON = { slug: "first-look", title: "A first look" } as const
const SECOND_LESSON = { slug: "second-look", title: "A second look" } as const
const NO_CHANGES = "Nothing to import: the courses here already match the file."
const UNSUPPORTED_EXTENSION = "exe"

const coursePath = (slug: string): string => `${ROUTES.COURSES}/${slug}`

const lessonPath = ({ course, lesson }: { readonly course: string; readonly lesson: string }): string => `${coursePath(course)}/${lesson}`

const visit = async ({ page, path }: { readonly page: Page; readonly path: string }): Promise<number | undefined> => {
  const response = await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

  return response?.status()
}

const saveDetails = async (page: Page): Promise<void> => {
  const { id } = await builtServerFunction("updateCourse")
  const saved = page.waitForResponse((response) => response.url().includes(id))
  await page.getByRole("button", { name: "Save details" }).click()
  const response = await saved
  expect(response.ok()).toBe(true)
}

const isServerFunction = (request: Request): boolean =>
  request.method() === "POST" && new URL(request.url()).pathname.startsWith(SERVER_FUNCTION_PATH)

const materialRow = ({ page, title }: { readonly page: Page; readonly title: string }): Locator =>
  page.getByRole("grid", { name: "Materials" }).getByRole("row", { name: title })

const uploadDialog = async (page: Page): Promise<Locator> => {
  await page.getByRole("button", { name: "Upload a file" }).click()

  return page.getByRole("dialog", { name: "Upload a file" })
}

const submitMaterial = async ({
  file,
  page,
  title,
}: {
  readonly file: string
  readonly page: Page
  readonly title: string
}): Promise<Locator> => {
  const dialog = await uploadDialog(page)
  await dialog.getByLabel("Title", { exact: true }).fill(title)
  await dialog.locator("input[type=file]").setInputFiles(file)
  await dialog.getByRole("button", { name: "Save material" }).click()

  return dialog
}

const uploadThroughTheApi = async ({
  lesson,
  origin,
  page,
  titles,
}: {
  readonly lesson: BuiltLesson
  readonly origin: string
  readonly page: Page
  readonly titles: readonly string[]
}): Promise<void> => {
  const { id } = await builtServerFunction("uploadLessonAttachment")
  const buffer = await readFile(TEST_WORKBOOK.file)
  for (const title of titles) {
    const uploaded = await page.request.post(`${SERVER_FUNCTION_PATH}${id}`, {
      headers: { Origin: origin, ...SERVER_FUNCTION_HEADER },
      multipart: {
        [UPLOAD_FIELDS.FILE]: { buffer, mimeType: CONTENT_TYPE.PDF, name: TEST_WORKBOOK.fileName },
        [UPLOAD_FIELDS.LESSON_ID]: lesson.id,
        [`${UPLOAD_FIELDS.TITLE}.${I18N.DEFAULT_LOCALE}`]: title,
      },
    })
    expect(uploaded.ok()).toBe(true)
  }
}

test.describe("course editing", () => {
  test("an administrator writes a lesson's description and key moments, and the lesson page shows them", async ({
    adminPage,
    appPage,
    browser,
    courses,
  }) => {
    const course = await courses.build({ chapters: [{ lessons: [LESSON], title: CHAPTER }], title: "Lesson text" })
    await openCourseEditor({ appPage, course, page: adminPage })
    await chooseRowAction({ item: "Edit", menu: `Actions for ${LESSON.title}`, row: adminPage.getByRole("row", { name: LESSON.title }) })
    await expect(adminPage.getByRole("heading", { level: 1, name: LESSON.title })).toBeVisible()
    await appPage.waitForAppReady()

    await adminPage.getByLabel("Description", { exact: true }).fill("Open `src/modules` first.\n\nThen follow one table.")
    await adminPage.getByRole("button", { name: "Add a key moment" }).click()
    await adminPage.getByLabel("Time of moment 1", { exact: true }).fill("0:01")
    await adminPage.getByLabel("Label of moment 1", { exact: true }).fill("The modules folder")
    await adminPage.getByRole("button", { name: "Add a key moment" }).click()
    await adminPage.getByLabel("Time of moment 2", { exact: true }).fill("1:02:15")
    await adminPage.getByLabel("Label of moment 2", { exact: true }).fill("The last table")
    await saveLesson({ page: adminPage, save: () => adminPage.getByRole("button", { name: "Save lesson" }).click() })
    await expect(adminPage.getByText("Lesson saved")).toBeVisible()
    await adminPage.getByRole("button", { name: "Use an existing video" }).click()
    await adminPage
      .getByRole("dialog", { name: "Use an existing video" })
      .getByRole("button", { name: `Use ${TEST_VIDEO.title}` })
      .click()
    await expect(adminPage.getByText("Video added to the lesson")).toBeVisible()

    const visitor = await browser.newPage()
    await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: LESSON.slug }) })
    const description = visitor.locator("#lesson-description")
    await expect(description.locator("code")).toHaveText("src/modules")
    await expect(description.getByText(/^Open\s+src\/modules\s+first\.$/u)).toBeVisible()
    await expect(description.getByText("Then follow one table.")).toBeVisible()
    const moments = visitor.getByRole("region", { name: "Key moments" })
    await expect(moments.getByRole("button")).toHaveText([/0:01\s*The modules folder/u, /1:02:15\s*The last table/u])
    await visitor.close()
  })

  test("an administrator edits a course's title, summary, level and outcomes, and the course page follows", async ({
    adminPage,
    appPage,
    browser,
    courses,
  }) => {
    const course = await courses.build({ chapters: [{ lessons: [LESSON], title: CHAPTER }], title: "Course before its edit" })
    const editedTitle = `Course after its edit ${course.slug}`
    await openCourseEditor({ appPage, course, page: adminPage })

    await adminPage.getByLabel("Title", { exact: true }).fill(editedTitle)
    await adminPage.getByLabel("Summary", { exact: true }).fill("A summary written after the course was created.")
    await choose({ label: "Level", option: "Advanced", scope: adminPage.locator("form") })
    await adminPage.getByRole("button", { name: "Add an outcome" }).click()
    await adminPage.getByLabel("Outcome 1", { exact: true }).fill("Ship a course edit without a deploy")
    await adminPage.getByRole("button", { name: "Save details" }).click()
    await expect(adminPage.getByText("Details saved")).toBeVisible()

    const visitor = await browser.newPage()
    expect(await visit({ page: visitor, path: coursePath(course.slug) })).toBe(HTTP_STATUS.OK)
    const header = visitor.locator("header").filter({ has: visitor.getByRole("heading", { level: 1 }) })
    await expect(visitor.getByRole("heading", { level: 1, name: editedTitle })).toBeVisible()
    await expect(header.getByText("A summary written after the course was created.")).toBeVisible()
    await expect(header.getByText("Advanced", { exact: true })).toBeVisible()
    await expect(visitor.getByText("Ship a course edit without a deploy")).toBeVisible()
    await visitor.close()
  })

  test("an administrator unpublishes a course, whose page then answers 404 and which the catalogue no longer lists", async ({
    adminPage,
    appPage,
    browser,
    courses,
  }) => {
    const title = `Course to unpublish ${crypto.randomUUID()}`
    const course = await courses.build({ chapters: [{ lessons: [LESSON], title: CHAPTER }], title })
    const visitor = await browser.newPage()
    expect(await visit({ page: visitor, path: coursePath(course.slug) })).toBe(HTTP_STATUS.OK)

    await openCourseEditor({ appPage, course, page: adminPage })
    await choose({ label: "Status", option: "Draft", scope: adminPage.locator("form") })
    await saveDetails(adminPage)

    expect(await visit({ page: visitor, path: coursePath(course.slug) })).toBe(HTTP_STATUS.NOT_FOUND)
    await visit({ page: visitor, path: ROUTES.COURSES })
    await expect(visitor.getByRole("link", { name: new RegExp(title, "u") })).toHaveCount(0)
    await visitor.close()
  })

  test("a draft course answers 404 to visitors and customers", async ({ courses, origin, page }) => {
    const draft = await courses.build({ chapters: [], status: COURSE_STATUS.DRAFT, title: "Draft course" })

    expect(await visit({ page, path: coursePath(draft.slug) })).toBe(HTTP_STATUS.NOT_FOUND)
    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
    expect(await visit({ page, path: coursePath(draft.slug) })).toBe(HTTP_STATUS.NOT_FOUND)
  })

  test("a draft lesson answers 404 to visitors and customers, and the lessons beside it do not list it", async ({
    courses,
    origin,
    page,
  }) => {
    const hidden = { slug: "hidden-lesson", status: LESSON_STATUS.DRAFT, title: "Hidden lesson" }
    const course = await courses.build({ chapters: [{ lessons: [LESSON, hidden], title: CHAPTER }], title: "Course with a draft lesson" })
    const expectHiddenLesson = async (): Promise<void> => {
      expect(await visit({ page, path: lessonPath({ course: course.slug, lesson: hidden.slug }) })).toBe(HTTP_STATUS.NOT_FOUND)
      expect(await visit({ page, path: lessonPath({ course: course.slug, lesson: LESSON.slug }) })).toBe(HTTP_STATUS.OK)
      await expect(page.getByRole("link", { name: new RegExp(hidden.title, "u") })).toHaveCount(0)
    }

    await expectHiddenLesson()
    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
    await expectHiddenLesson()
  })

  test("an administrator renames a chapter, and the course page shows its new title", async ({ adminPage, appPage, browser, courses }) => {
    const course = await courses.build({
      chapters: [
        { lessons: [LESSON], title: CHAPTER },
        { lessons: [SECOND_LESSON], title: "Going further" },
      ],
      title: "A chapter that changes",
    })
    await openCourseEditor({ appPage, course, page: adminPage })

    await chooseRowAction({
      item: "Edit",
      menu: `Actions for ${CHAPTER}`,
      row: adminPage.getByRole("row", { name: new RegExp(CHAPTER, "u") }).first(),
    })
    const dialog = adminPage.getByRole("dialog", { name: "Edit chapter" })
    await dialog.getByLabel("Chapter title").fill("Where it begins")
    await dialog.getByRole("button", { name: "Save chapter" }).click()
    await expect(dialog).toBeHidden()
    await expect(adminPage.getByRole("heading", { level: 3, name: "Where it begins" })).toBeVisible()

    const visitor = await browser.newPage()
    await visit({ page: visitor, path: coursePath(course.slug) })
    await expect(visitor.getByRole("button", { name: /Where it begins/u })).toBeVisible()
    await expect(visitor.getByRole("button", { name: new RegExp(CHAPTER, "u") })).toHaveCount(0)
    await visitor.close()
  })

  test("an administrator deletes a lesson, whose page then answers 404 while the lesson beside it stays", async ({
    adminPage,
    appPage,
    browser,
    courses,
  }) => {
    const course = await courses.build({ chapters: [{ lessons: [LESSON, SECOND_LESSON], title: CHAPTER }], title: "A lesson that goes" })
    await openCourseEditor({ appPage, course, page: adminPage })

    await chooseRowAction({
      item: "Delete",
      menu: `Actions for ${SECOND_LESSON.title}`,
      row: adminPage.getByRole("row", { name: SECOND_LESSON.title }),
    })
    await adminPage.getByRole("alertdialog", { name: "Delete this lesson?" }).getByRole("button", { name: "Delete" }).click()
    await expect(adminPage.getByRole("row", { name: SECOND_LESSON.title })).toHaveCount(0)

    const visitor = await browser.newPage()
    expect(await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: SECOND_LESSON.slug }) })).toBe(
      HTTP_STATUS.NOT_FOUND,
    )
    await visit({ page: visitor, path: coursePath(course.slug) })
    await expect(visitor.getByRole("link", { name: new RegExp(SECOND_LESSON.title, "u") })).toHaveCount(0)
    expect(await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: LESSON.slug }) })).toBe(HTTP_STATUS.OK)
    await visitor.close()
  })

  test("an administrator deletes a chapter with its lessons, and the course page keeps the other chapter", async ({
    adminPage,
    appPage,
    browser,
    courses,
  }) => {
    const later = { slug: "later-look", title: "A later look" }
    const course = await courses.build({
      chapters: [
        { lessons: [LESSON], title: CHAPTER },
        { lessons: [later], title: "Going further" },
      ],
      title: "A chapter that goes",
    })
    await openCourseEditor({ appPage, course, page: adminPage })

    await chooseRowAction({
      item: "Delete",
      menu: `Actions for ${CHAPTER}`,
      row: adminPage.getByRole("row", { name: new RegExp(CHAPTER, "u") }).first(),
    })
    await adminPage.getByRole("alertdialog", { name: "Delete this chapter?" }).getByRole("button", { name: "Delete" }).click()
    await expect(adminPage.getByRole("heading", { level: 3, name: CHAPTER })).toHaveCount(0)
    await expect(adminPage.getByRole("row", { name: LESSON.title })).toHaveCount(0)

    const visitor = await browser.newPage()
    expect(await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: LESSON.slug }) })).toBe(HTTP_STATUS.NOT_FOUND)
    await visit({ page: visitor, path: coursePath(course.slug) })
    await expect(visitor.getByRole("button", { name: new RegExp(CHAPTER, "u") })).toHaveCount(0)
    await expect(visitor.getByRole("link", { name: new RegExp(LESSON.title, "u") })).toHaveCount(0)
    await expect(visitor.getByRole("link", { name: new RegExp(later.title, "u") })).toBeVisible()
    await visitor.close()
  })

  test("an administrator renames a material, and the lesson page shows its new title", async ({ adminPage, appPage, browser, courses }) => {
    const lesson = lessonToBuild({ ...LESSON, materials: ["Workbook"] })
    const course = await courses.build({ chapters: [{ lessons: [lesson], title: CHAPTER }], title: "A material that changes" })
    await openLessonEditor({ appPage, course, lesson, page: adminPage })

    await chooseRowAction({ item: "Edit", menu: "Actions for Workbook", row: materialRow({ page: adminPage, title: "Workbook" }) })
    const rename = adminPage.getByRole("dialog", { name: "Rename file" })
    await rename.getByLabel("Title", { exact: true }).fill("Module workbook")
    await rename.getByRole("button", { name: "Save material" }).click()
    await expect(rename).toBeHidden()

    const visitor = await browser.newPage()
    await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: lesson.slug }) })
    await expect(visitor.getByRole("region", { name: "Materials" }).getByRole("link")).toHaveText(["Module workbook"])
    await visitor.close()
  })

  test("an administrator deletes a material, and the lesson page and the download path follow", async ({
    adminPage,
    appPage,
    browser,
    courses,
  }) => {
    const lesson = lessonToBuild({ ...LESSON, materials: ["Workbook", "Cheat sheet"] })
    const course = await courses.build({ chapters: [{ lessons: [lesson], title: CHAPTER }], title: "A material that goes" })
    const visitor = await browser.newPage()
    await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: lesson.slug }) })
    const materials = visitor.getByRole("region", { name: "Materials" })
    const download = (await materials.getByRole("link", { name: "Cheat sheet" }).getAttribute("href")) ?? ""
    const served = await visitor.request.get(download)
    expect(served.status()).toBe(HTTP_STATUS.OK)

    await openLessonEditor({ appPage, course, lesson, page: adminPage })
    await chooseRowAction({ item: "Delete", menu: "Actions for Cheat sheet", row: materialRow({ page: adminPage, title: "Cheat sheet" }) })
    await adminPage.getByRole("alertdialog", { name: "Delete this material?" }).getByRole("button", { name: "Delete" }).click()
    await expect(materialRow({ page: adminPage, title: "Cheat sheet" })).toHaveCount(0)

    await visitor.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(materials.getByRole("link")).toHaveText(["Workbook"])
    const deleted = await visitor.request.get(download)
    expect(deleted.status()).toBe(HTTP_STATUS.NOT_FOUND)
    await visitor.close()
  })

  test("a material over the size limit or of a type outside the list is refused before it is uploaded", async ({
    adminPage,
    appPage,
    courses,
  }) => {
    const lesson = lessonToBuild(LESSON)
    const course = await courses.build({ chapters: [{ lessons: [lesson], title: CHAPTER }], title: "Materials with limits" })
    const oversized = test.info().outputPath("oversized.pdf")
    const unsupported = test.info().outputPath(`installer.${UNSUPPORTED_EXTENSION}`)
    await writeFile(oversized, Buffer.alloc(LESSON_ATTACHMENT_MAX_BYTES + 1))
    await writeFile(unsupported, "not a lesson material")
    expect(LESSON_ATTACHMENT_EXTENSIONS).not.toContain(UNSUPPORTED_EXTENSION)
    await openLessonEditor({ appPage, course, lesson, page: adminPage })

    const uploads: Request[] = []
    adminPage.on("request", (request) => {
      if (isServerFunction(request) && (request.headers()["content-type"] ?? "").startsWith("multipart/form-data")) {
        uploads.push(request)
      }
    })
    const dialog = await uploadDialog(adminPage)
    await dialog.getByLabel("Title", { exact: true }).fill("Too much")
    for (const [file, message] of [
      [oversized, validations.fileTooLarge.replace("{max, number}", String(LESSON_ATTACHMENT_MAX_MEGABYTES))],
      [unsupported, validations.fileTypeUnsupported],
    ] as const) {
      await dialog.locator("input[type=file]").setInputFiles(file)
      await dialog.getByRole("button", { name: "Save material" }).click()
      await expect(dialog.getByText(message)).toBeVisible()
    }

    await adminPage.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    expect(uploads).toStrictEqual([])
  })

  test("a material past the per-minute limit is refused, and the lesson keeps the ones uploaded before it", async ({
    adminPage,
    appPage,
    courses,
    origin,
  }) => {
    const lesson = lessonToBuild(LESSON)
    const course = await courses.build({ chapters: [{ lessons: [lesson], title: CHAPTER }], title: "Materials in a hurry" })
    const titles = Array.from({ length: LESSON_ATTACHMENT_UPLOADS_PER_MINUTE - 1 }, (_, index) => `Workbook ${String(index + 1)}`)
    await uploadThroughTheApi({ lesson, origin, page: adminPage, titles })
    await openLessonEditor({ appPage, course, lesson, page: adminPage })
    const materials = adminPage.getByRole("grid", { name: "Materials" }).getByRole("row")
    await expect(materials).toHaveCount(titles.length)

    const last = await submitMaterial({
      file: TEST_WORKBOOK.file,
      page: adminPage,
      title: `Workbook ${String(LESSON_ATTACHMENT_UPLOADS_PER_MINUTE)}`,
    })
    await expect(last).toBeHidden()
    await expect(materials).toHaveCount(LESSON_ATTACHMENT_UPLOADS_PER_MINUTE)

    const refused = await submitMaterial({ file: TEST_WORKBOOK.file, page: adminPage, title: "One too many" })
    await expect(adminPage.getByText(errors.codes.TOO_MANY_REQUESTS)).toBeVisible()
    await expect(refused).toBeVisible()
    await adminPage.keyboard.press("Escape")
    await adminPage.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect(materials).toHaveCount(LESSON_ATTACHMENT_UPLOADS_PER_MINUTE)
  })

  test("a new course with a slug already in use is refused with a field error", async ({ adminPage, appPage }) => {
    await adminPage.goto(ROUTES.ADMIN.COURSES.CREATE, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await adminPage.getByLabel("Title", { exact: true }).fill("A course that wants a taken slug")
    await adminPage.getByLabel("Summary", { exact: true }).fill("Its slug belongs to another course.")
    await adminPage.getByLabel("URL slug").fill(TEST_COURSE.slug)
    await adminPage.getByRole("button", { name: "Create course" }).click()
    await expect(adminPage.getByLabel("URL slug")).toHaveAttribute("aria-invalid", "true")
    await expect(adminPage.getByLabel("URL slug")).toBeFocused()
    await expect(adminPage.getByText(validations.courseSlugTaken)).toBeVisible()
    await expect(adminPage).toHaveURL(ROUTES.ADMIN.COURSES.CREATE)
  })

  test("a course edited to a slug already in use is refused and keeps its own", async ({ adminPage, appPage, courses }) => {
    const course = await courses.build({ chapters: [], title: "A course with its own slug" })
    await openCourseEditor({ appPage, course, page: adminPage })
    await adminPage.getByLabel("URL slug").fill(TEST_COURSE.slug)
    await adminPage.getByRole("button", { name: "Save details" }).click()
    await expect(adminPage.getByText(validations.courseSlugTaken)).toBeVisible()
    await adminPage.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect(adminPage.getByLabel("URL slug")).toHaveValue(course.slug)
  })

  test("a new lesson with a slug its course already uses is refused with a field error", async ({ adminPage, appPage, courses }) => {
    const title = "A lesson that wants a taken slug"
    const course = await courses.build({ chapters: [{ lessons: [LESSON], title: CHAPTER }], title: "Lesson slugs in use" })
    await openCourseEditor({ appPage, course, page: adminPage })
    const dialog = await addLesson({ chapter: CHAPTER, draftLesson: { slug: LESSON.slug, title }, page: adminPage })
    await expect(dialog.getByText(validations.lessonSlugTaken)).toBeVisible()
    await expect(dialog.getByLabel("URL slug")).toHaveAttribute("aria-invalid", "true")
    await adminPage.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect(adminPage.getByRole("row", { name: title })).toHaveCount(0)
  })

  test("a lesson edited to a slug its course already uses is refused with a field error", async ({ adminPage, appPage, courses }) => {
    const second = lessonToBuild(SECOND_LESSON)
    const course = await courses.build({ chapters: [{ lessons: [LESSON, second], title: CHAPTER }], title: "Two lessons, one slug" })
    await openLessonEditor({ appPage, course, lesson: second, page: adminPage })
    await adminPage.getByLabel("URL slug").fill(LESSON.slug)
    await adminPage.getByRole("button", { name: "Save lesson" }).click()
    await expect(adminPage.getByText(validations.lessonSlugTaken)).toBeVisible()
    await expect(adminPage.getByLabel("URL slug")).toHaveAttribute("aria-invalid", "true")
  })

  test("an administrator exports every course in one file", async ({ adminPage, appPage, courses }) => {
    const course = await courses.build({ chapters: [{ lessons: [LESSON], title: CHAPTER }], title: "A course among others" })
    await adminPage.goto(ROUTES.ADMIN.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    const everything = adminPage.waitForEvent("download")
    await adminPage.getByRole("button", { name: "Export all" }).click()
    const archive = await everything
    const exported = await readFile(await archive.path(), "utf8")
    const all = courseZodSchemas.courseDocument.parse(JSON.parse(exported))
    expect(all.courses.map(({ slug }) => slug)).toEqual(expect.arrayContaining([TEST_COURSE.slug, course.slug]))
  })

  test("an administrator exports one course, and its file brings the deleted course back and then changes nothing", async ({
    adminPage,
    appPage,
    browser,
    courses,
  }) => {
    const course = await courses.build({ chapters: [{ lessons: [LESSON], title: CHAPTER }], title: "A course that travels" })
    await openCourseEditor({ appPage, course, page: adminPage })
    const single = adminPage.waitForEvent("download")
    await adminPage.getByRole("button", { exact: true, name: "Export" }).click()
    const download = await single
    expect(download.suggestedFilename()).toMatch(new RegExp(`^${course.slug}-\\d{4}-\\d{2}-\\d{2}\\.json$`, "u"))
    const file = test.info().outputPath(download.suggestedFilename())
    await download.saveAs(file)
    const one = courseZodSchemas.courseDocument.parse(JSON.parse(await readFile(file, "utf8")))
    expect(one.courses.map(({ slug }) => slug)).toStrictEqual([course.slug])

    await courses.remove(course.slug)
    const visitor = await browser.newPage()
    expect(await visit({ page: visitor, path: coursePath(course.slug) })).toBe(HTTP_STATUS.NOT_FOUND)

    await adminPage.goto(ROUTES.ADMIN.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    const dialog = adminPage.getByRole("dialog", { name: "Import courses" })
    const checkFile = async (): Promise<void> => {
      await adminPage.getByRole("button", { exact: true, name: "Import" }).click()
      await dialog.locator("input[type=file]").setInputFiles(file)
      await dialog.getByRole("button", { name: "Check file" }).click()
    }
    await checkFile()
    await dialog.getByRole("button", { exact: true, name: "Import" }).click()
    await expect(adminPage.getByText("Courses imported")).toBeVisible()
    await expect(dialog).toBeHidden()
    await checkFile()
    await expect(dialog.getByText(NO_CHANGES)).toBeVisible()
    await expect(dialog.getByRole("button", { exact: true, name: "Import" })).toBeDisabled()

    expect(await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: LESSON.slug }) })).toBe(HTTP_STATUS.OK)
    await expect(visitor.getByRole("heading", { level: 1, name: LESSON.title })).toBeVisible()
    await visitor.close()
  })
})
