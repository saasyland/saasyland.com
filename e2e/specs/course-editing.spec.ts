import type { Locator, Page, Request } from "@playwright/test"
import { readFile, writeFile } from "node:fs/promises"
import { createTranslator } from "use-intl"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { HTTP } from "~/src/modules/_core/constants/http"
import { COURSE } from "~/src/modules/course/course.constants"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { LESSON } from "~/src/modules/lesson/lesson.constants"

import { readJson } from "~/src/lib/programs/read-json"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import { TEST_COURSE, TEST_WORKBOOK } from "~/e2e/data/courses"
import { TEST_VIDEO } from "~/e2e/data/videos"
import type { E2e } from "~/e2e/e2e.types"
import { signInThroughTheApi } from "~/e2e/fixtures/auth"
import { expect, lessonToBuild, openCourseEditor, openLessonEditor, test } from "~/e2e/fixtures/course"
import { addLesson, choose, saveLesson } from "~/e2e/fixtures/course-admin"
import { chooseRowAction } from "~/e2e/fixtures/data-grid"
import { SERVER_FUNCTION_HEADER, SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import validations from "~/messages/en-US/course.validations.json" with { type: "json" }
import errors from "~/messages/en-US/errors.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const t = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: validations })

const CHAPTER = "Getting started"
const NEW_LESSON = { slug: "first-look", title: "A first look" } as const
const SECOND_LESSON = { slug: "second-look", title: "A second look" } as const
const NO_CHANGES = "Nothing to import: the courses here already match the file."
const UNSUPPORTED_EXTENSION = "exe"

const coursePath = (slug: string): string => `${ROUTES.COURSES.INDEX}/${slug}`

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
  readonly lesson: E2e["builtLesson"]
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
        [LESSON_ATTACHMENT.UPLOAD_FIELDS.FILE]: { buffer, mimeType: HTTP.CONTENT_TYPE.PDF, name: TEST_WORKBOOK.fileName },
        [LESSON_ATTACHMENT.UPLOAD_FIELDS.LESSON_ID]: lesson.id,
        [`${LESSON_ATTACHMENT.UPLOAD_FIELDS.TITLE}.${I18N.DEFAULT_LOCALE}`]: title,
      },
    })
    expect(uploaded.ok()).toBe(true)
  }
}

test.describe("the details and the status of a course", () => {
  test("an administrator writes a lesson's description and key moments, and the lesson page shows them", async ({
    adminPage: page,
    appPage,
    browser,
    courses,
  }) => {
    const course = await courses.build({ chapters: [{ lessons: [NEW_LESSON], title: CHAPTER }], title: "Lesson text" })
    await openCourseEditor({ appPage, course, page })
    await chooseRowAction({ item: "Edit", menu: `Actions for ${NEW_LESSON.title}`, row: page.getByRole("row", { name: NEW_LESSON.title }) })
    await expect(page.getByRole("heading", { level: 1, name: NEW_LESSON.title })).toBeVisible()
    await appPage.waitForAppReady()

    await test.step("write a description and two key moments", async () => {
      await page.getByLabel("Description", { exact: true }).fill("Open `src/modules` first.\n\nThen follow one table.")
      await page.getByRole("button", { name: "Add a key moment" }).click()
      await page.getByLabel("Time of moment 1", { exact: true }).fill("0:01")
      await page.getByLabel("Label of moment 1", { exact: true }).fill("The modules folder")
      await page.getByRole("button", { name: "Add a key moment" }).click()
      await page.getByLabel("Time of moment 2", { exact: true }).fill("1:02:15")
      await page.getByLabel("Label of moment 2", { exact: true }).fill("The last table")
      await saveLesson({ page, save: () => page.getByRole("button", { name: "Save lesson" }).click() })
      await expect(page.getByText("Lesson saved")).toBeVisible()
    })

    await test.step("put a video from the library on the lesson", async () => {
      await page.getByRole("button", { name: "Use an existing video" }).click()
      await page
        .getByRole("dialog", { name: "Use an existing video" })
        .getByRole("button", { name: `Use ${TEST_VIDEO.title}` })
        .click()
      await expect(page.getByText("Video added to the lesson")).toBeVisible()
    })

    const visitor = await browser.newPage()

    await test.step("a visitor reads the description and the key moments", async () => {
      await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: NEW_LESSON.slug }) })
      const description = visitor.locator("#lesson-description")
      await expect(description.locator("code")).toHaveText("src/modules")
      await expect(description.getByText(/^Open\s+src\/modules\s+first\.$/u)).toBeVisible()
      await expect(description.getByText("Then follow one table.")).toBeVisible()
      const moments = visitor.getByRole("region", { name: "Key moments" })
      await expect(moments.getByRole("button")).toHaveText([/0:01\s*The modules folder/u, /1:02:15\s*The last table/u])
    })

    await visitor.close()
  })

  test("an administrator edits a course's title, summary, level and outcomes, and the course page follows", async ({
    adminPage: page,
    appPage,
    browser,
    courses,
  }) => {
    const course = await courses.build({ chapters: [{ lessons: [NEW_LESSON], title: CHAPTER }], title: "Course before its edit" })
    const editedTitle = `Course after its edit ${course.slug}`
    await openCourseEditor({ appPage, course, page })

    await page.getByLabel("Title", { exact: true }).fill(editedTitle)
    await page.getByLabel("Summary", { exact: true }).fill("A summary written after the course was created.")
    await choose({ label: "Level", option: "Advanced", scope: page.locator("form") })
    await page.getByRole("button", { name: "Add an outcome" }).click()
    await page.getByLabel("Outcome 1", { exact: true }).fill("Ship a course edit without a deploy")
    await page.getByRole("button", { name: "Save details" }).click()
    await expect(page.getByText("Details saved")).toBeVisible()

    const visitor = await browser.newPage()
    expect(await visit({ page: visitor, path: coursePath(course.slug) })).toBe(HTTP.STATUS.OK)
    const header = visitor.locator("header").filter({ has: visitor.getByRole("heading", { level: 1 }) })
    await expect(visitor.getByRole("heading", { level: 1, name: editedTitle })).toBeVisible()
    await expect(header.getByText("A summary written after the course was created.")).toBeVisible()
    await expect(header.getByText("Advanced", { exact: true })).toBeVisible()
    await expect(visitor.getByText("Ship a course edit without a deploy")).toBeVisible()
    await visitor.close()
  })

  test("an administrator unpublishes a course, whose page then answers 404 and which the catalogue no longer lists", async ({
    adminPage: page,
    appPage,
    browser,
    courses,
  }) => {
    const title = `Course to unpublish ${crypto.randomUUID()}`
    const course = await courses.build({ chapters: [{ lessons: [NEW_LESSON], title: CHAPTER }], title })
    const visitor = await browser.newPage()
    expect(await visit({ page: visitor, path: coursePath(course.slug) })).toBe(HTTP.STATUS.OK)

    await openCourseEditor({ appPage, course, page })
    await choose({ label: "Status", option: "Draft", scope: page.locator("form") })
    await saveDetails(page)

    expect(await visit({ page: visitor, path: coursePath(course.slug) })).toBe(HTTP.STATUS.NOT_FOUND)
    await visit({ page: visitor, path: ROUTES.COURSES.INDEX })
    await expect(visitor.getByRole("link", { name: new RegExp(title, "u") })).toHaveCount(0)
    await visitor.close()
  })

  test("a draft course answers 404 to visitors and customers", async ({ courses, origin, page }) => {
    const draft = await courses.build({ chapters: [], status: COURSE.STATUS.DRAFT, title: "Draft course" })

    expect(await visit({ page, path: coursePath(draft.slug) })).toBe(HTTP.STATUS.NOT_FOUND)
    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
    expect(await visit({ page, path: coursePath(draft.slug) })).toBe(HTTP.STATUS.NOT_FOUND)
  })

  test("a draft lesson answers 404 to visitors and customers, and the lessons beside it do not list it", async ({
    courses,
    origin,
    page,
  }) => {
    const hidden = { slug: "hidden-lesson", status: LESSON.STATUS.DRAFT, title: "Hidden lesson" }
    const course = await courses.build({
      chapters: [{ lessons: [NEW_LESSON, hidden], title: CHAPTER }],
      title: "Course with a draft lesson",
    })
    const expectHiddenLesson = async (): Promise<void> => {
      expect(await visit({ page, path: lessonPath({ course: course.slug, lesson: hidden.slug }) })).toBe(HTTP.STATUS.NOT_FOUND)
      expect(await visit({ page, path: lessonPath({ course: course.slug, lesson: NEW_LESSON.slug }) })).toBe(HTTP.STATUS.OK)
      await expect(page.getByRole("link", { name: new RegExp(hidden.title, "u") })).toHaveCount(0)
    }

    await expectHiddenLesson()
    await signInThroughTheApi({ email: TEST_CUSTOMER.email, origin, request: page.request })
    await expectHiddenLesson()
  })
})

test.describe("the chapters and lessons of a course", () => {
  test("an administrator renames a chapter, and the course page shows its new title", async ({
    adminPage: page,
    appPage,
    browser,
    courses,
  }) => {
    const course = await courses.build({
      chapters: [
        { lessons: [NEW_LESSON], title: CHAPTER },
        { lessons: [SECOND_LESSON], title: "Going further" },
      ],
      title: "A chapter that changes",
    })
    await openCourseEditor({ appPage, course, page })

    await chooseRowAction({
      item: "Edit",
      menu: `Actions for ${CHAPTER}`,
      row: page.getByRole("row", { name: new RegExp(CHAPTER, "u") }).first(),
    })
    const dialog = page.getByRole("dialog", { name: "Edit chapter" })
    await dialog.getByLabel("Chapter title").fill("Where it begins")
    await dialog.getByRole("button", { name: "Save chapter" }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByRole("heading", { level: 3, name: "Where it begins" })).toBeVisible()

    const visitor = await browser.newPage()
    await visit({ page: visitor, path: coursePath(course.slug) })
    await expect(visitor.getByRole("button", { name: /Where it begins/u })).toBeVisible()
    await expect(visitor.getByRole("button", { name: new RegExp(CHAPTER, "u") })).toHaveCount(0)
    await visitor.close()
  })

  test("an administrator deletes a lesson, whose page then answers 404 while the lesson beside it stays", async ({
    adminPage: page,
    appPage,
    browser,
    courses,
  }) => {
    const course = await courses.build({
      chapters: [{ lessons: [NEW_LESSON, SECOND_LESSON], title: CHAPTER }],
      title: "A lesson that goes",
    })
    await openCourseEditor({ appPage, course, page })

    await chooseRowAction({
      item: "Delete",
      menu: `Actions for ${SECOND_LESSON.title}`,
      row: page.getByRole("row", { name: SECOND_LESSON.title }),
    })
    await page.getByRole("alertdialog", { name: "Delete this lesson?" }).getByRole("button", { name: "Delete" }).click()
    await expect(page.getByRole("row", { name: SECOND_LESSON.title })).toHaveCount(0)

    const visitor = await browser.newPage()
    expect(await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: SECOND_LESSON.slug }) })).toBe(
      HTTP.STATUS.NOT_FOUND,
    )
    await visit({ page: visitor, path: coursePath(course.slug) })
    await expect(visitor.getByRole("link", { name: new RegExp(SECOND_LESSON.title, "u") })).toHaveCount(0)
    expect(await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: NEW_LESSON.slug }) })).toBe(HTTP.STATUS.OK)
    await visitor.close()
  })

  test("an administrator deletes a chapter with its lessons, and the course page keeps the other chapter", async ({
    adminPage: page,
    appPage,
    browser,
    courses,
  }) => {
    const later = { slug: "later-look", title: "A later look" }
    const course = await courses.build({
      chapters: [
        { lessons: [NEW_LESSON], title: CHAPTER },
        { lessons: [later], title: "Going further" },
      ],
      title: "A chapter that goes",
    })
    await openCourseEditor({ appPage, course, page })

    await chooseRowAction({
      item: "Delete",
      menu: `Actions for ${CHAPTER}`,
      row: page.getByRole("row", { name: new RegExp(CHAPTER, "u") }).first(),
    })
    await page.getByRole("alertdialog", { name: "Delete this chapter?" }).getByRole("button", { name: "Delete" }).click()
    await expect(page.getByRole("heading", { level: 3, name: CHAPTER })).toHaveCount(0)
    await expect(page.getByRole("row", { name: NEW_LESSON.title })).toHaveCount(0)

    const visitor = await browser.newPage()
    expect(await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: NEW_LESSON.slug }) })).toBe(HTTP.STATUS.NOT_FOUND)
    await visit({ page: visitor, path: coursePath(course.slug) })
    await expect(visitor.getByRole("button", { name: new RegExp(CHAPTER, "u") })).toHaveCount(0)
    await expect(visitor.getByRole("link", { name: new RegExp(NEW_LESSON.title, "u") })).toHaveCount(0)
    await expect(visitor.getByRole("link", { name: new RegExp(later.title, "u") })).toBeVisible()
    await visitor.close()
  })
})

test.describe("the materials of a lesson", () => {
  test("an administrator renames a material, and the lesson page shows its new title", async ({
    adminPage: page,
    appPage,
    browser,
    courses,
  }) => {
    const lesson = lessonToBuild({ ...NEW_LESSON, materials: ["Workbook"] })
    const course = await courses.build({ chapters: [{ lessons: [lesson], title: CHAPTER }], title: "A material that changes" })
    await openLessonEditor({ appPage, course, lesson, page })

    await chooseRowAction({ item: "Edit", menu: "Actions for Workbook", row: materialRow({ page, title: "Workbook" }) })
    const rename = page.getByRole("dialog", { name: "Rename file" })
    await rename.getByLabel("Title", { exact: true }).fill("Module workbook")
    await rename.getByRole("button", { name: "Save material" }).click()
    await expect(rename).toBeHidden()

    const visitor = await browser.newPage()
    await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: lesson.slug }) })
    await expect(visitor.getByRole("region", { name: "Materials" }).getByRole("link")).toHaveText(["Module workbook"])
    await visitor.close()
  })

  test("an administrator deletes a material, and the lesson page and the download path follow", async ({
    adminPage: page,
    appPage,
    browser,
    courses,
  }) => {
    const lesson = lessonToBuild({ ...NEW_LESSON, materials: ["Workbook", "Cheat sheet"] })
    const course = await courses.build({ chapters: [{ lessons: [lesson], title: CHAPTER }], title: "A material that goes" })
    const visitor = await browser.newPage()
    await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: lesson.slug }) })
    const materials = visitor.getByRole("region", { name: "Materials" })
    const download = (await materials.getByRole("link", { name: "Cheat sheet" }).getAttribute("href")) ?? ""
    const served = await visitor.request.get(download)
    expect(served.status()).toBe(HTTP.STATUS.OK)

    await openLessonEditor({ appPage, course, lesson, page })
    await chooseRowAction({ item: "Delete", menu: "Actions for Cheat sheet", row: materialRow({ page, title: "Cheat sheet" }) })
    await page.getByRole("alertdialog", { name: "Delete this material?" }).getByRole("button", { name: "Delete" }).click()
    await expect(materialRow({ page, title: "Cheat sheet" })).toHaveCount(0)

    await visitor.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(materials.getByRole("link")).toHaveText(["Workbook"])
    const deleted = await visitor.request.get(download)
    expect(deleted.status()).toBe(HTTP.STATUS.NOT_FOUND)
    await visitor.close()
  })

  test("a material over the size limit or of a type outside the list is refused before it is uploaded", async ({
    adminPage: page,
    appPage,
    courses,
  }) => {
    const lesson = lessonToBuild(NEW_LESSON)
    const course = await courses.build({ chapters: [{ lessons: [lesson], title: CHAPTER }], title: "Materials with limits" })
    const oversized = test.info().outputPath("oversized.pdf")
    const unsupported = test.info().outputPath(`installer.${UNSUPPORTED_EXTENSION}`)
    await writeFile(oversized, Buffer.alloc(LESSON_ATTACHMENT.MAX_MEGABYTES * FILE_SIZE.BYTES_PER_MEGABYTE + 1))
    await writeFile(unsupported, "not a lesson material")
    expect(LESSON_ATTACHMENT.EXTENSIONS).not.toContain(UNSUPPORTED_EXTENSION)
    await openLessonEditor({ appPage, course, lesson, page })

    const uploads: Request[] = []
    page.on("request", (request) => {
      if (isServerFunction(request) && (request.headers()["content-type"] ?? "").startsWith("multipart/form-data")) {
        uploads.push(request)
      }
    })
    const dialog = await uploadDialog(page)
    await dialog.getByLabel("Title", { exact: true }).fill("Too much")
    for (const [file, message] of [
      [oversized, t("fileTooLarge", COURSE.LIMITS)],
      [unsupported, t("fileTypeUnsupported")],
    ] as const) {
      await dialog.locator("input[type=file]").setInputFiles(file)
      await dialog.getByRole("button", { name: "Save material" }).click()
      await expect(dialog.getByText(message)).toBeVisible()
    }

    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    expect(uploads).toStrictEqual([])
  })

  test("a material past the per-minute limit is refused, and the lesson keeps the ones uploaded before it", async ({
    adminPage: page,
    appPage,
    courses,
    origin,
  }) => {
    const lesson = lessonToBuild(NEW_LESSON)
    const course = await courses.build({ chapters: [{ lessons: [lesson], title: CHAPTER }], title: "Materials in a hurry" })
    const titles = Array.from({ length: LESSON_ATTACHMENT.UPLOAD_RATE_LIMIT.max - 1 }, (_, index) => `Workbook ${index + 1}`)
    await uploadThroughTheApi({ lesson, origin, page, titles })
    await openLessonEditor({ appPage, course, lesson, page })
    const materials = page.getByRole("grid", { name: "Materials" }).getByRole("row")
    await expect(materials).toHaveCount(titles.length)

    const last = await submitMaterial({ file: TEST_WORKBOOK.file, page, title: `Workbook ${LESSON_ATTACHMENT.UPLOAD_RATE_LIMIT.max}` })
    await expect(last).toBeHidden()
    await expect(materials).toHaveCount(LESSON_ATTACHMENT.UPLOAD_RATE_LIMIT.max)

    const refused = await submitMaterial({ file: TEST_WORKBOOK.file, page, title: "One too many" })
    await expect(page.getByText(errors.codes.TOO_MANY_REQUESTS)).toBeVisible()
    await expect(refused).toBeVisible()
    await page.keyboard.press("Escape")
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect(materials).toHaveCount(LESSON_ATTACHMENT.UPLOAD_RATE_LIMIT.max)
  })
})

test.describe("a slug already in use", () => {
  test("a new course with a slug already in use is refused with a field error", async ({ adminPage: page, appPage }) => {
    await page.goto(ROUTES.ADMIN.COURSES.CREATE, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await page.getByLabel("Title", { exact: true }).fill("A course that wants a taken slug")
    await page.getByLabel("Summary", { exact: true }).fill("Its slug belongs to another course.")
    await page.getByLabel("URL slug").fill(TEST_COURSE.slug)
    await page.getByRole("button", { name: "Create course" }).click()
    await expect(page.getByLabel("URL slug")).toHaveAttribute("aria-invalid", "true")
    await expect(page.getByLabel("URL slug")).toBeFocused()
    await expect(page.getByText(t("courseSlugTaken"))).toBeVisible()
    await expect(page).toHaveURL(ROUTES.ADMIN.COURSES.CREATE)
  })

  test("a course edited to a slug already in use is refused and keeps its own", async ({ adminPage: page, appPage, courses }) => {
    const course = await courses.build({ chapters: [], title: "A course with its own slug" })
    await openCourseEditor({ appPage, course, page })
    await page.getByLabel("URL slug").fill(TEST_COURSE.slug)
    await page.getByRole("button", { name: "Save details" }).click()
    await expect(page.getByText(t("courseSlugTaken"))).toBeVisible()
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect(page.getByLabel("URL slug")).toHaveValue(course.slug)
  })

  test("a new lesson with a slug its course already uses is refused with a field error", async ({ adminPage: page, appPage, courses }) => {
    const title = "A lesson that wants a taken slug"
    const course = await courses.build({ chapters: [{ lessons: [NEW_LESSON], title: CHAPTER }], title: "Lesson slugs in use" })
    await openCourseEditor({ appPage, course, page })
    const dialog = await addLesson({ chapter: CHAPTER, draftLesson: { slug: NEW_LESSON.slug, title }, page })
    await expect(dialog.getByText(t("lessonSlugTaken"))).toBeVisible()
    await expect(dialog.getByLabel("URL slug")).toHaveAttribute("aria-invalid", "true")
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect(page.getByRole("row", { name: title })).toHaveCount(0)
  })

  test("a lesson edited to a slug its course already uses is refused with a field error", async ({ adminPage: page, appPage, courses }) => {
    const second = lessonToBuild(SECOND_LESSON)
    const course = await courses.build({ chapters: [{ lessons: [NEW_LESSON, second], title: CHAPTER }], title: "Two lessons, one slug" })
    await openLessonEditor({ appPage, course, lesson: second, page })
    await page.getByLabel("URL slug").fill(NEW_LESSON.slug)
    await page.getByRole("button", { name: "Save lesson" }).click()
    await expect(page.getByText(t("lessonSlugTaken"))).toBeVisible()
    await expect(page.getByLabel("URL slug")).toHaveAttribute("aria-invalid", "true")
  })
})

test.describe("the file of a course", () => {
  test("an administrator exports every course in one file", async ({ adminPage: page, appPage, courses }) => {
    const course = await courses.build({ chapters: [{ lessons: [NEW_LESSON], title: CHAPTER }], title: "A course among others" })
    await page.goto(ROUTES.ADMIN.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    const everything = page.waitForEvent("download")
    await page.getByRole("button", { name: "Export all" }).click()
    const archive = await everything
    const exported = await readFile(await archive.path(), "utf8")
    const all = courseZodSchemas.courseDocument.parse(JSON.parse(exported))
    expect(all.courses.map(({ slug }) => slug)).toEqual(expect.arrayContaining([TEST_COURSE.slug, course.slug]))
  })

  test("an administrator exports one course, and its file brings the deleted course back and then changes nothing", async ({
    adminPage: page,
    appPage,
    browser,
    courses,
  }) => {
    const course = await courses.build({ chapters: [{ lessons: [NEW_LESSON], title: CHAPTER }], title: "A course that travels" })
    await openCourseEditor({ appPage, course, page })

    const courseFile = await test.step("export the course as a file", async () => {
      const single = page.waitForEvent("download")
      await page.getByRole("button", { exact: true, name: "Export" }).click()
      const download = await single
      expect(download.suggestedFilename()).toMatch(new RegExp(`^${course.slug}-\\d{4}-\\d{2}-\\d{2}\\.json$`, "u"))
      const file = test.info().outputPath(download.suggestedFilename())
      await download.saveAs(file)
      const one = readJson({ path: file, schema: courseZodSchemas.courseDocument })
      expect(one.courses.map(({ slug }) => slug)).toStrictEqual([course.slug])

      return file
    })

    const visitor = await browser.newPage()
    await test.step("delete the course, whose page then answers 404", async () => {
      await courses.remove(course.slug)
      expect(await visit({ page: visitor, path: coursePath(course.slug) })).toBe(HTTP.STATUS.NOT_FOUND)
    })

    await page.goto(ROUTES.ADMIN.COURSES.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    const dialog = page.getByRole("dialog", { name: "Import courses" })
    const checkFile = async (): Promise<void> => {
      await page.getByRole("button", { exact: true, name: "Import" }).click()
      await dialog.locator("input[type=file]").setInputFiles(courseFile)
      await dialog.getByRole("button", { name: "Check file" }).click()
    }

    await test.step("import the file, which brings the course back", async () => {
      await checkFile()
      await dialog.getByRole("button", { exact: true, name: "Import" }).click()
      await expect(page.getByText("Courses imported")).toBeVisible()
      await expect(dialog).toBeHidden()
    })

    await test.step("check the same file again, which finds nothing to change", async () => {
      await checkFile()
      await expect(dialog.getByText(NO_CHANGES)).toBeVisible()
      await expect(dialog.getByRole("button", { exact: true, name: "Import" })).toBeDisabled()
    })

    await test.step("a visitor opens the lesson again", async () => {
      expect(await visit({ page: visitor, path: lessonPath({ course: course.slug, lesson: NEW_LESSON.slug }) })).toBe(HTTP.STATUS.OK)
      await expect(visitor.getByRole("heading", { level: 1, name: NEW_LESSON.title })).toBeVisible()
    })

    await visitor.close()
  })
})
