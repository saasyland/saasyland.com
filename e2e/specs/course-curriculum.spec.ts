import type { Locator, Page } from "@playwright/test"

import coursesMessages from "~/messages/en-US/pages.admin.courses.json" with { type: "json" }
import { expect, test } from "~/e2e/fixtures/auth"
import { deleteLeftoverCourse, findCourse, importCourse, newSlug, saveCurriculumMove, signInAsAdmin } from "~/e2e/fixtures/course-admin"
import { chooseRowAction } from "~/e2e/fixtures/data-grid"
import { dragOnto } from "~/e2e/fixtures/drag"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"

const COURSE_TITLE = "Ordered by hand"

const curriculum = (page: Page): Locator => page.getByRole("grid", { name: "Curriculum" })

const order = async (page: Page): Promise<string[]> => curriculum(page).locator("[role=row] h3, [role=row] p.font-medium").allTextContents()

test("an administrator orders chapters and lessons by dragging them, a lesson into another chapter too, and visitors see the new order", async ({
  appPage,
  authPage,
  browser,
  page,
}) => {
  const slug = newSlug()
  await signInAsAdmin({ page, authPage })
  try {
    const chapters = [
      { lessons: ["Install", "Deploy"], title: "Basics" },
      { lessons: ["Monitor"], title: "Shipping" },
    ]
    await importCourse({ page, appPage, course: { chapters, slug, title: COURSE_TITLE }, file: test.info().outputPath("curriculum.json") })
    await chooseRowAction({ row: await findCourse({ page, appPage, slug }), menu: `Actions for ${COURSE_TITLE}`, item: coursesMessages.actions.edit })
    await expect(page).toHaveURL(/\/admin\/courses\/[\da-f-]{36}$/u)
    await appPage.waitForAppReady()
    await expect.poll(() => order(page)).toStrictEqual(["Basics", "Install", "Deploy", "Shipping", "Monitor"])

    const deploy = curriculum(page).getByRole("row", { name: "Deploy" })
    const monitor = curriculum(page).getByRole("row", { name: "Monitor" })
    await saveCurriculumMove({ page, move: async () => dragOnto({ source: deploy, target: monitor, dragPoints: { from: { x: 24, y: 16 }, to: { x: 40, y: 4 } } }) })
    await expect.poll(() => order(page)).toStrictEqual(["Basics", "Install", "Shipping", "Deploy", "Monitor"])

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
    await saveCurriculumMove({ page, move: async () => page.keyboard.press("Enter") })
    await expect.poll(() => order(page)).toStrictEqual(["Shipping", "Deploy", "Monitor", "Basics", "Install"])

    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    await expect.poll(() => order(page)).toStrictEqual(["Shipping", "Deploy", "Monitor", "Basics", "Install"])

    const visitor = await browser.newPage()
    await visitor.goto(`/courses/${slug}/install`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const neighbours = visitor.getByRole("navigation", { name: "Previous and next lessons" })
    await expect(neighbours.getByRole("link", { name: /Monitor/u })).toBeVisible()
    await visitor.close()
  } finally {
    await deleteLeftoverCourse({ page, appPage, pick: { slug } })
  }
})
