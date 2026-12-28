import type { Locator, Page } from "@playwright/test"

import { signInAsAdmin } from "~/e2e/fixtures/auth"
import { expect, test } from "~/e2e/fixtures/course"
import { COURSE_EDITOR_PATH, findCourse, importCourse, saveCurriculumMove } from "~/e2e/fixtures/course-admin"
import { chooseRowAction } from "~/e2e/fixtures/data-grid"
import { dragOnto } from "~/e2e/fixtures/drag"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import coursesMessages from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }

const COURSE_TITLE = "Ordered by hand"

const curriculum = (page: Page): Locator => page.getByRole("grid", { name: "Curriculum" })

const order = (page: Page): Promise<string[]> => curriculum(page).locator("[role=row] h3, [role=row] p.font-medium").allTextContents()

test("an administrator orders chapters and lessons by dragging them, a lesson into another chapter too, and visitors see the new order", async ({
  appPage,
  browser,
  courseSlug,
  page,
}) => {
  await signInAsAdmin(page)
  const chapters = [
    { lessons: ["Install", "Deploy"], title: "Basics" },
    { lessons: ["Monitor"], title: "Shipping" },
  ]
  await importCourse({
    appPage,
    course: { chapters, slug: courseSlug, title: COURSE_TITLE },
    file: test.info().outputPath("curriculum.json"),
    page,
  })
  await chooseRowAction({
    item: coursesMessages.actions.edit,
    menu: `Actions for ${COURSE_TITLE}`,
    row: await findCourse({ appPage, page, slug: courseSlug }),
  })
  await expect(page).toHaveURL(COURSE_EDITOR_PATH)
  await appPage.waitForAppReady()
  await expect.poll(() => order(page)).toStrictEqual(["Basics", "Install", "Deploy", "Shipping", "Monitor"])

  await test.step("drag a lesson into another chapter with the mouse", async () => {
    const deploy = curriculum(page).getByRole("row", { name: "Deploy" })
    const monitor = curriculum(page).getByRole("row", { name: "Monitor" })
    await saveCurriculumMove({
      move: () => dragOnto({ dragPoints: { from: { x: 24, y: 16 }, to: { x: 40, y: 4 } }, source: deploy, target: monitor }),
      page,
    })
    await expect.poll(() => order(page)).toStrictEqual(["Basics", "Install", "Shipping", "Deploy", "Monitor"])
  })

  await test.step("move a chapter to the top with the keyboard", async () => {
    await curriculum(page).getByRole("row", { name: "Shipping" }).focus()
    await page.keyboard.press("ArrowRight")
    await expect(page.getByRole("button", { name: "Drag Shipping" })).toBeFocused()
    const dropTarget = page.locator(":focus")
    await page.keyboard.press("Enter")
    await expect(dropTarget).toHaveAttribute("aria-label", "Insert after Monitor")
    await page.keyboard.press("ArrowUp")
    await expect(dropTarget).toHaveAttribute("aria-label", "Insert between Install and Shipping")
    await page.keyboard.press("ArrowUp")
    await expect(dropTarget).toHaveAttribute("aria-label", "Insert before Basics")
    await saveCurriculumMove({ move: () => page.keyboard.press("Enter"), page })
    await expect.poll(() => order(page)).toStrictEqual(["Shipping", "Deploy", "Monitor", "Basics", "Install"])
  })

  await test.step("the new order stays after a reload and leads visitors from lesson to lesson", async () => {
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect.poll(() => order(page)).toStrictEqual(["Shipping", "Deploy", "Monitor", "Basics", "Install"])

    const visitor = await browser.newPage()
    await visitor.goto(`/courses/${courseSlug}/install`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const neighbours = visitor.getByRole("navigation", { name: "Previous and next lessons" })
    await expect(neighbours.getByRole("link", { name: /Monitor/u })).toBeVisible()
    await visitor.close()
  })
})
