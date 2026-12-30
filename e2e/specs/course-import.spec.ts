import type { Page } from "@playwright/test"
import assert from "node:assert/strict"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSE } from "~/src/modules/course/course.constants"
import { courseZodSchemas } from "~/src/modules/course/course.zod"

import { readJson } from "~/src/lib/programs/read-json"

import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { courseRow, openCatalogueOrder } from "~/e2e/fixtures/course-admin"
import { gridMessages } from "~/e2e/fixtures/data-grid"
import type { BasePage } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

const PLAN_TITLE = "Importing this file will make these changes:"
const NO_CHANGES = "Nothing to import: the courses here already match the file."

const curriculum = readJson({ path: COURSE.CURRICULUM_FILE, schema: courseZodSchemas.courseDocument })
const [firstCourse] = curriculum.courses
const DELETE_CURRICULUM = `Delete ${curriculum.courses.length} courses`

const checkCurriculum = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }) => {
  await appPage.open(ROUTES.ADMIN.COURSES.INDEX)
  await page.getByRole("button", { exact: true, name: "Import" }).click()
  const dialog = page.getByRole("dialog", { name: "Import courses" })
  await expect(dialog.getByText("Uploaded materials do not travel in it", { exact: false })).toBeVisible()
  await dialog.locator("input[type=file]").setInputFiles(COURSE.CURRICULUM_FILE)
  await expect(dialog.getByText("saasy-land-courses.json")).toBeVisible()
  await dialog.getByRole("button", { name: "Check file" }).click()
  await expect(dialog.getByText(PLAN_TITLE).or(dialog.getByText(NO_CHANGES))).toBeVisible()

  return dialog
}

const deleteImportedCourses = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await openCatalogueOrder({ appPage, page })
  const rows = curriculum.courses.map(({ slug }) => courseRow({ page, slug }))

  const counts = await Promise.all(rows.map((row) => row.count()))
  if (counts.every((count) => count === 0)) {
    return
  }

  for (const row of rows) {
    await row.getByRole("checkbox", { name: gridMessages.selection.selectRow }).focus()
    await page.keyboard.press("Space")
  }

  await page.getByRole("region", { name: gridMessages.selection.region }).getByRole("button", { name: DELETE_CURRICULUM }).click()
  await page
    .getByRole("alertdialog", { name: `${DELETE_CURRICULUM}?` })
    .getByRole("button", { name: DELETE_CURRICULUM })
    .click()
  for (const row of rows) {
    await expect(row).toHaveCount(0)
  }
}

test("an administrator imports the curriculum, visitors see it being recorded, and a second import changes nothing", async ({
  appPage,
  page,
}) => {
  assert.ok(firstCourse)
  await signInAsAdmin(page)

  const dialog = await checkCurriculum({ appPage, page })
  const imports = await dialog.getByText(PLAN_TITLE).isVisible()
  await using cleanUp = new AsyncDisposableStack()
  if (imports) {
    cleanUp.defer(() => deleteImportedCourses({ appPage, page }))
    await expect(dialog.getByText(/^5\sto add, 0\sto update, 0\sunchanged, 0\sto remove, \d+\snot in the file and kept$/u)).toBeVisible()
    await expect(dialog.getByText("74 to add, 0 to update, 0 unchanged, 0 to remove, 0 not in the file and kept")).toBeVisible()
    await dialog.getByRole("button", { exact: true, name: "Import" }).click()
    await expect(page.getByText("Courses imported")).toBeVisible()
    await expect(dialog).toBeHidden()
  }

  await test.step("visitors see the imported courses, the first of them still being recorded", async () => {
    await appPage.open(ROUTES.COURSES.INDEX)
    for (const course of curriculum.courses) {
      await expect(page.getByRole("link", { name: new RegExp(course.title[I18N.SUPPORTED_LOCALE.EN_US] ?? "", "u") })).toBeVisible()
    }

    await page.getByRole("link", { name: new RegExp(firstCourse.title[I18N.SUPPORTED_LOCALE.EN_US] ?? "", "u") }).click()
    await expect(page).toHaveURL(`/courses/${firstCourse.slug}`)
    await expect(page.getByText("This course is being recorded.", { exact: false })).toBeVisible()
    await expect(page.getByRole("link", { name: "Start the course" })).toHaveCount(0)
    await expect(page.getByText(/free lesson/iu)).toHaveCount(0)
    await expect(page.getByText("Free preview", { exact: true })).toHaveCount(0)
    await expect(page.getByRole("link", { name: "Get Complete" })).toHaveCount(0)
  })

  await test.step("check the same file again, which has nothing left to import", async () => {
    const again = await checkCurriculum({ appPage, page })
    await expect(again.getByText(NO_CHANGES)).toBeVisible()
    await expect(again.getByRole("button", { exact: true, name: "Import" })).toBeDisabled()
  })
})
