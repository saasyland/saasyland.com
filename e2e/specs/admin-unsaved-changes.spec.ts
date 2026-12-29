import type { Locator, Page } from "@playwright/test"

import { SETTINGS } from "~/src/modules/_core/constants/settings"

import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { addChapter, addLesson, createCourse, deleteCourse, newSlug, saveLesson } from "~/e2e/fixtures/course-admin"
import { chooseRowAction } from "~/e2e/fixtures/data-grid"
import coursesNavigation from "~/messages/en-US/navigation.courses.json" with { type: "json" }
import blogMessages from "~/messages/en-US/pages.admin.blog.json" with { type: "json" }
import coursesMessages from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import adminMessages from "~/messages/en-US/pages.admin.json" with { type: "json" }
import composeMessages from "~/messages/en-US/pages.admin.newsletter.compose.json" with { type: "json" }
import settingsMessages from "~/messages/en-US/pages.admin.settings.json" with { type: "json" }
import adminSidebar from "~/messages/en-US/pages.admin.sidebar.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const unsaved = adminMessages.components.unsavedChanges
const CHAPTER = "Unsaved chapter"
const LESSON = { slug: "unsaved-lesson", title: "An unsaved lesson" } as const
const EDITED = "Changed but not saved"

// A busy page closes unasked: https://github.com/WebKit/WebKit/blob/b6a60731206a14276683ac6c3a45db3e984cce9e/Source/WebKit/UIProcess/WebPageProxy.cpp#L581
const WEBKIT_CLOSE_ANSWER_MS = 50

const pathOf = (path: string): RegExp => new RegExp(`${path}$`, "u")

const coursesLink = (page: Page): Locator =>
  page
    .getByRole("navigation", { exact: true, name: adminSidebar.navigationLabel })
    .getByRole("link", { exact: true, name: coursesNavigation.admin.courses })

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
  page,
}) => {
  const path = `${ROUTES.ADMIN.BLOG.INDEX}/e2e-unsaved-${crypto.randomUUID().slice(0, 8)}`
  const back = backLink({ label: blogMessages.editor.back, page })
  const title = page.getByRole("textbox", { exact: true, name: blogMessages.editor.fields.title })
  await signInAsAdmin(page)

  await appPage.open(path)
  await back.click()
  await expect(page).toHaveURL(pathOf(ROUTES.ADMIN.BLOG.INDEX))

  await appPage.open(path)
  await expect(page.getByRole("group", { name: blogMessages.editor.fields.body }).getByRole("textbox")).toBeVisible()
  await title.fill(EDITED)
  await page.waitForFunction(async (limit) => {
    const asked = performance.now()
    const task = Promise.withResolvers<void>()
    setTimeout(() => {
      task.resolve()
    }, 0)
    await task.promise

    return performance.now() - asked < limit
  }, WEBKIT_CLOSE_ANSWER_MS)
  const closing = page.waitForEvent("dialog")
  await page.close({ runBeforeUnload: true })
  const prompt = await closing
  expect(prompt.type()).toBe("beforeunload")
  await prompt.dismiss()

  await keepEditing({ leave: back, page })
  await expect(title).toHaveValue(EDITED)
  await discardChanges({ leave: back, page })
  await expect(page).toHaveURL(pathOf(ROUTES.ADMIN.BLOG.INDEX))
})

test("the course editor asks before unsaved details are lost, and lets the admin leave once they are saved", async ({ appPage, page }) => {
  const course = { slug: newSlug(), title: "Unsaved details" }
  const title = page.getByLabel(coursesMessages.form.courseTitle, { exact: true })
  await signInAsAdmin(page)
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

test("the lesson editor asks before unsaved changes are lost, and lets the admin leave once the lesson is saved", async ({
  appPage,
  page,
}) => {
  const course = { slug: newSlug(), title: "Unsaved lessons" }
  const summary = page.getByLabel(coursesMessages.lesson.summary, { exact: true })
  await signInAsAdmin(page)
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

  await saveLesson({ page, save: () => saveButton.click() })
  await expect(saveButton).toBeEnabled()
  await back.click()
  await expect(page).toHaveURL(pathOf(`${ROUTES.ADMIN.COURSES.INDEX}/${courseId}`))
  await expect(unsavedDialog(page)).toHaveCount(0)
  await deleteCourse({ appPage, page, pick: course })
})

test("the newsletter composer asks before an unsent issue is lost, and leaves when the admin discards it", async ({ appPage, page }) => {
  const subject = page.getByRole("textbox", { name: composeMessages.form.subject })
  const back = backLink({ label: composeMessages.back, page })
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.NEWSLETTER.COMPOSE)

  await subject.fill(EDITED)
  await keepEditing({ leave: back, page })
  await expect(subject).toHaveValue(EDITED)
  await discardChanges({ leave: back, page })
  await expect(page).toHaveURL(pathOf(ROUTES.ADMIN.NEWSLETTER.ISSUES))
})

test("the business profile asks before unsaved changes are lost, and leaves when the admin discards them", async ({ appPage, page }) => {
  const name = page.getByRole("textbox", { name: settingsMessages.business.name })
  await signInAsAdmin(page)
  await appPage.open(`${ROUTES.ADMIN.SETTINGS}?tab=${SETTINGS.TAB.BUSINESS}`)

  await name.fill(EDITED)
  await keepEditing({ leave: coursesLink(page), page })
  await expect(name).toHaveValue(EDITED)
  await discardChanges({ leave: coursesLink(page), page })
  await expect(page).toHaveURL(pathOf(ROUTES.ADMIN.COURSES.INDEX))
})
