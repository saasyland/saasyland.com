import type { Locator, Page } from "@playwright/test"

import coursesNavigation from "~/messages/en-US/navigation.courses.json" with { type: "json" }
import adminMessages from "~/messages/en-US/pages.admin.json" with { type: "json" }
import blogMessages from "~/messages/en-US/pages.admin.blog.json" with { type: "json" }
import coursesMessages from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import composeMessages from "~/messages/en-US/pages.admin.newsletter.compose.json" with { type: "json" }
import settingsMessages from "~/messages/en-US/pages.admin.settings.json" with { type: "json" }
import adminSidebar from "~/messages/en-US/pages.admin.sidebar.json" with { type: "json" }
import { SETTINGS_TAB } from "~/src/data/auth"
import { ROUTES } from "~/src/routes"
import { expect, test } from "~/e2e/fixtures/auth"
import { addChapter, addLesson, createCourse, deleteCourse, newSlug, saveLesson, signInAsAdmin } from "~/e2e/fixtures/course-admin"
import { chooseRowAction } from "~/e2e/fixtures/data-grid"
import type { BasePage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"

const unsaved = adminMessages.components.unsavedChanges
const CHAPTER = "Unsaved chapter"
const LESSON = { slug: "unsaved-lesson", title: "An unsaved lesson" } as const
const EDITED = "Changed but not saved"

const pathOf = (path: string): RegExp => new RegExp(`${path}$`, "u")

const open = async ({ appPage, page, path }: { readonly appPage: BasePage; readonly page: Page; readonly path: string }): Promise<void> => {
  await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const coursesLink = (page: Page): Locator =>
  page.getByRole("navigation", { exact: true, name: adminSidebar.navigationLabel }).getByRole("link", { exact: true, name: coursesNavigation.admin.courses })

const backLink = ({ label, page }: { readonly label: string; readonly page: Page }): Locator =>
  page.locator("header", { has: page.getByRole("heading", { level: 1 }) }).getByRole("link", { exact: true, name: label })

const unsavedDialog = (page: Page): Locator => page.getByRole("alertdialog", { name: unsaved.title })

const keepEditing = async ({ leave, page }: { readonly leave: Locator; readonly page: Page }): Promise<void> => {
  const address = page.url()
  await leave.click()
  await unsavedDialog(page).getByRole("button", { name: unsaved.stay }).click()
  await expect(unsavedDialog(page)).toBeHidden()
  await expect(page).toHaveURL(address)
}

const discardChanges = async ({ leave, page }: { readonly leave: Locator; readonly page: Page }): Promise<void> => {
  await leave.click()
  await unsavedDialog(page).getByRole("button", { name: unsaved.leave }).click()
}

test("the post editor lets the admin leave untouched, and asks before unsaved changes are lost, when the tab closes too", async ({
  appPage,
  authPage,
  page,
}) => {
  const path = `${ROUTES.ADMIN.BLOG}/e2e-unsaved-${crypto.randomUUID().slice(0, 8)}`
  const back = backLink({ label: blogMessages.editor.back, page })
  const title = page.getByRole("textbox", { exact: true, name: blogMessages.editor.fields.title })
  await signInAsAdmin({ authPage, page })

  await open({ appPage, page, path })
  await back.click()
  await expect(page).toHaveURL(pathOf(ROUTES.ADMIN.BLOG))

  await open({ appPage, page, path })
  await title.fill(EDITED)
  const closing = page.waitForEvent("dialog")
  await page.close({ runBeforeUnload: true })
  const prompt = await closing
  expect(prompt.type()).toBe("beforeunload")
  await prompt.dismiss()

  await keepEditing({ leave: back, page })
  await expect(title).toHaveValue(EDITED)
  await discardChanges({ leave: back, page })
  await expect(page).toHaveURL(pathOf(ROUTES.ADMIN.BLOG))
})

test("the course editor asks before unsaved details are lost, and lets the admin leave once they are saved", async ({ appPage, authPage, page }) => {
  const course = { slug: newSlug(), title: "Unsaved details" }
  const title = page.getByLabel(coursesMessages.form.courseTitle, { exact: true })
  await signInAsAdmin({ authPage, page })
  await createCourse({ appPage, course, page })

  await title.fill(EDITED)
  await keepEditing({ leave: coursesLink(page), page })
  await expect(title).toHaveValue(EDITED)

  await page.getByRole("button", { name: coursesMessages.form.save }).click()
  await expect(page.getByText(coursesMessages.form.saved)).toBeVisible()
  await coursesLink(page).click()
  await expect(page).toHaveURL(pathOf(ROUTES.ADMIN.COURSES.INDEX))
  await expect(unsavedDialog(page)).toHaveCount(0)
  await deleteCourse({ appPage, page, pick: course })
})

test("the lesson editor asks before unsaved changes are lost, and lets the admin leave once the lesson is saved", async ({ appPage, authPage, page }) => {
  const course = { slug: newSlug(), title: "Unsaved lessons" }
  const summary = page.getByLabel(coursesMessages.lesson.summary, { exact: true })
  await signInAsAdmin({ authPage, page })
  const courseId = await createCourse({ appPage, course, page })
  await addChapter({ page, title: CHAPTER })
  await expect(await addLesson({ chapter: CHAPTER, draftLesson: LESSON, page })).toBeHidden()
  await chooseRowAction({
    item: coursesMessages.curriculum.edit,
    menu: coursesMessages.curriculum.menu.replace("{name}", LESSON.title),
    row: page.getByRole("row", { name: LESSON.title }),
  })
  await expect(page.getByRole("heading", { level: 1, name: LESSON.title })).toBeVisible()
  await appPage.waitForAppReady()
  const back = backLink({ label: course.title, page })
  const saveButton = page.getByRole("button", { name: coursesMessages.lesson.save })

  await summary.fill(EDITED)
  await keepEditing({ leave: back, page })
  await expect(summary).toHaveValue(EDITED)

  await saveLesson({ page, save: async () => saveButton.click() })
  await expect(saveButton).toBeEnabled()
  await back.click()
  await expect(page).toHaveURL(pathOf(`${ROUTES.ADMIN.COURSES.INDEX}/${courseId}`))
  await expect(unsavedDialog(page)).toHaveCount(0)
  await deleteCourse({ appPage, page, pick: course })
})

test("the newsletter composer asks before an unsent issue is lost, and leaves when the admin discards it", async ({ appPage, authPage, page }) => {
  const subject = page.getByRole("textbox", { name: composeMessages.form.subject })
  const back = backLink({ label: composeMessages.back, page })
  await signInAsAdmin({ authPage, page })
  await open({ appPage, page, path: ROUTES.ADMIN.NEWSLETTER.COMPOSE })

  await subject.fill(EDITED)
  await keepEditing({ leave: back, page })
  await expect(subject).toHaveValue(EDITED)
  await discardChanges({ leave: back, page })
  await expect(page).toHaveURL(pathOf(ROUTES.ADMIN.NEWSLETTER.ISSUES))
})

test("the business profile asks before unsaved changes are lost, and leaves when the admin discards them", async ({ appPage, authPage, page }) => {
  const name = page.getByRole("textbox", { name: settingsMessages.business.name })
  await signInAsAdmin({ authPage, page })
  await open({ appPage, page, path: `${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS_TAB.BUSINESS}` })

  await name.fill(EDITED)
  await keepEditing({ leave: coursesLink(page), page })
  await expect(name).toHaveValue(EDITED)
  await discardChanges({ leave: coursesLink(page), page })
  await expect(page).toHaveURL(pathOf(ROUTES.ADMIN.COURSES.INDEX))
})
