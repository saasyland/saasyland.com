import type { Page } from "@playwright/test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"

import { courseZodSchemas } from "~/src/modules/course/course.zod"

import { COURSE_CURRICULUM_FILE } from "~/src/modules/course/course.constants"
import { TEST_ACCOUNTS, TEST_PASSWORD } from "~/e2e/data/accounts"
import { expect, test } from "~/e2e/fixtures/auth"
import { courseRow, openCatalogueOrder } from "~/e2e/fixtures/course-admin"
import { gridMessages } from "~/e2e/fixtures/data-grid"
import type { AuthPage, BasePage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"

const PLAN_TITLE = "Importing this file will make these changes:"
const NO_CHANGES = "Nothing to import: the courses here already match the file."

const [admin] = TEST_ACCOUNTS
const curriculum = courseZodSchemas.courseDocument.parse(JSON.parse(readFileSync(COURSE_CURRICULUM_FILE, "utf8")))
const [firstCourse] = curriculum.courses
const DELETE_CURRICULUM = `Delete ${String(curriculum.courses.length)} courses`

const signInAsAdmin = async ({ authPage, page }: { readonly authPage: AuthPage; readonly page: Page }): Promise<void> => {
  await page.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })
  await authPage.gotoSignIn()
  await authPage.emailField().fill(admin.email)
  await authPage.passwordField().fill(TEST_PASSWORD)
  await authPage.signInSubmitButton().click()
  await authPage.completeTwoFactor()
  await expect(page).toHaveURL(/\/admin\/?$/u)
}

const checkCurriculum = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }) => {
  await page.goto("/admin/courses", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("button", { name: "Import", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Import courses" })
  await expect(dialog.getByText("Uploaded materials do not travel in it", { exact: false })).toBeVisible()
  await dialog.locator("input[type=file]").setInputFiles(COURSE_CURRICULUM_FILE)
  await expect(dialog.getByText("saasy-land-courses.json")).toBeVisible()
  await dialog.getByRole("button", { name: "Check file" }).click()
  await expect(dialog.getByText(PLAN_TITLE).or(dialog.getByText(NO_CHANGES))).toBeVisible()
  return dialog
}

const deleteImportedCourses = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await openCatalogueOrder({ page, appPage })
  const rows = curriculum.courses.map(({ slug }) => courseRow({ page, slug }))
  const counts = await Promise.all(rows.map(async (row) => row.count()))
  if (counts.every((count) => count === 0)) {
    return
  }

  for (const row of rows) {
    await row.getByRole("checkbox", { name: gridMessages.selection.selectRow }).focus()
    await page.keyboard.press("Space")
  }
  await page.getByRole("region", { name: gridMessages.selection.region }).getByRole("button", { name: DELETE_CURRICULUM }).click()
  await page.getByRole("alertdialog", { name: `${DELETE_CURRICULUM}?` }).getByRole("button", { name: DELETE_CURRICULUM }).click()
  for (const row of rows) {
    await expect(row).toHaveCount(0)
  }
}

test("an administrator imports the curriculum, visitors see it being recorded, and a second import changes nothing", async ({
  appPage,
  authPage,
  page,
}) => {
  assert(firstCourse)
  await signInAsAdmin({ page, authPage })

  const dialog = await checkCurriculum({ page, appPage })
  const imports = await dialog.getByText(PLAN_TITLE).isVisible()
  try {
    if (imports) {
      await expect(dialog.getByText(/^5\sto add, 0\sto update, 0\sunchanged, 0\sto remove, \d+\snot in the file and kept$/u)).toBeVisible()
      await expect(dialog.getByText("74 to add, 0 to update, 0 unchanged, 0 to remove, 0 not in the file and kept")).toBeVisible()
      await dialog.getByRole("button", { name: "Import", exact: true }).click()
      await expect(page.getByText("Courses imported")).toBeVisible()
      await expect(dialog).toBeHidden()
    }

    await page.goto("/courses", { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    for (const course of curriculum.courses) {
      await expect(page.getByRole("link", { name: new RegExp(course.title["en-US"] ?? "", "u") })).toBeVisible()
    }
    await page.getByRole("link", { name: new RegExp(firstCourse.title["en-US"] ?? "", "u") }).click()
    await expect(page).toHaveURL(`/courses/${firstCourse.slug}`)
    await expect(page.getByText("This course is being recorded.", { exact: false })).toBeVisible()
    await expect(page.getByRole("link", { name: "Start the course" })).toHaveCount(0)
    await expect(page.getByText(/free lesson/iu)).toHaveCount(0)
    await expect(page.getByText("Free preview", { exact: true })).toHaveCount(0)
    await expect(page.getByRole("link", { name: "Get Complete" })).toHaveCount(0)

    const again = await checkCurriculum({ page, appPage })
    await expect(again.getByText(NO_CHANGES)).toBeVisible()
    await expect(again.getByRole("button", { name: "Import", exact: true })).toBeDisabled()
  } finally {
    if (imports) {
      await deleteImportedCourses({ page, appPage })
    }
  }
})
