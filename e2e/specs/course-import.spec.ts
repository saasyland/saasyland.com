import type { Locator, Page } from "@playwright/test"
import assert from "node:assert/strict"
import { writeFile } from "node:fs/promises"
import { basename } from "node:path"
import { createTranslator } from "use-intl"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"

import { jsonFileText } from "~/src/lib/encoding/json-file"
import { readJson } from "~/src/lib/programs/read-json"

import { signInAsAdmin } from "~/e2e/fixtures/auth"
import { expect, test } from "~/e2e/fixtures/course"
import { newSlug } from "~/e2e/fixtures/course-admin"
import type { BasePage } from "~/e2e/pages/base-page"
import lessonMeta from "~/messages/en-US/components.custom.lesson-meta.json" with { type: "json" }
import pricing from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }
import adminCourses from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import coursePages from "~/messages/en-US/pages.courses.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { transfer } = adminCourses
const t = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: transfer })

const curriculum = readJson({ path: COURSE.CURRICULUM_FILE, schema: courseZodSchemas.courseDocument })
const chapters = curriculum.courses.flatMap((course) => course.chapters)
const lessons = chapters.flatMap((chapter) => chapter.lessons)
const links = lessons.flatMap((lesson) => lesson.links)

const COURSES_OF_THE_SITE = 999

const additions = ({ create, keep = 0 }: { readonly create: number; readonly keep?: number }): string =>
  t("plan.tally", { create, keep, remove: 0, unchanged: 0, update: 0 })

const coursesTally = additions({ create: curriculum.courses.length, keep: COURSES_OF_THE_SITE }).replace(
  String(COURSES_OF_THE_SITE),
  String.raw`\d+`,
)

const PLAN = [
  new RegExp(`^${coursesTally}$`, "u"),
  additions({ create: chapters.length }),
  additions({ create: lessons.length }),
  additions({ create: links.length }),
]

const checkFile = async ({
  appPage,
  file,
  page,
}: {
  readonly appPage: BasePage
  readonly file: string
  readonly page: Page
}): Promise<Locator> => {
  await appPage.open(ROUTES.ADMIN.COURSES.INDEX)
  await page.getByRole("button", { exact: true, name: transfer.import }).click()
  const dialog = page.getByRole("dialog", { name: transfer.dialog.title })
  await expect(dialog.getByText(transfer.dialog.files)).toBeVisible()
  await dialog.locator("input[type=file]").setInputFiles(file)
  await expect(dialog.getByText(basename(file))).toBeVisible()
  await dialog.getByRole("button", { name: transfer.dialog.check }).click()

  return dialog
}

const courseLink = ({ course: { slug, title }, page }: { readonly course: Course["documentCourse"]; readonly page: Page }): Locator =>
  page
    .getByRole("link", { name: localize({ locale: I18N.SUPPORTED_LOCALE.EN_US, text: title }) })
    .and(page.locator(`[href="${ROUTES.COURSES.INDEX}/${slug}"]`))

test("an administrator imports the curriculum, visitors see it being recorded, and a second import changes nothing", async ({
  appPage,
  courses,
  page,
}, testInfo) => {
  const imported = curriculum.courses.map((course) => ({ ...course, slug: `${newSlug()}-${course.slug}` }))
  const [firstCourse] = imported
  assert.ok(firstCourse)
  const file = testInfo.outputPath(basename(COURSE.CURRICULUM_FILE))
  await writeFile(file, jsonFileText({ ...curriculum, courses: imported }))
  await using cleanUp = new AsyncDisposableStack()
  cleanUp.defer(async () => {
    await Promise.all(imported.map(({ slug }) => courses.remove(slug)))
  })
  await signInAsAdmin(page)

  await test.step("check the file, whose plan adds the whole curriculum, and import it", async () => {
    const dialog = await checkFile({ appPage, file, page })
    await expect(dialog.getByText(transfer.plan.title)).toBeVisible()
    await expect(dialog.getByRole("definition")).toHaveText(PLAN)
    await dialog.getByRole("button", { exact: true, name: transfer.dialog.confirm }).click()
    await expect(page.getByText(transfer.dialog.imported)).toBeVisible()
    await expect(dialog).toBeHidden()
  })

  await test.step("visitors see the imported courses, the first of them still being recorded", async () => {
    await appPage.open(ROUTES.COURSES.INDEX)
    for (const course of imported) {
      await expect(courseLink({ course, page })).toBeVisible()
    }

    await courseLink({ course: firstCourse, page }).click()
    await expect(page).toHaveURL(`${ROUTES.COURSES.INDEX}/${firstCourse.slug}`)
    await expect(page.getByText(coursePages.course.recording)).toBeVisible()
    await expect(page.getByRole("link", { name: coursePages.course.start })).toHaveCount(0)
    await expect(page.getByText(/free lesson/iu)).toHaveCount(0)
    await expect(page.getByText(lessonMeta.access.preview, { exact: true })).toHaveCount(0)
    await expect(page.getByRole("link", { name: pricing.tiers.complete.cta })).toHaveCount(0)
  })

  await test.step("check the same file again, which has nothing left to import", async () => {
    const dialog = await checkFile({ appPage, file, page })
    await expect(dialog.getByText(transfer.plan.noChanges)).toBeVisible()
    await expect(dialog.getByRole("button", { exact: true, name: transfer.dialog.confirm })).toBeDisabled()
  })
})
