import type { Page } from "@playwright/test"
import type * as zod from "zod"

import { TEST_ADMIN } from "~/e2e/data/accounts"
import { BUILT_COURSE_PATH } from "~/e2e/data/courses"
import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { clientHeaders } from "~/e2e/fixtures/address"
import { test as base, expect, signInThroughTheApi } from "~/e2e/fixtures/auth"
import { deleteLeftoverCourse, newSlug } from "~/e2e/fixtures/course-admin"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

interface EditorVisit {
  readonly appPage: BasePage
  readonly course: E2e["builtCourse"]
  readonly page: Page
}

export const lessonToBuild = (lesson: zod.input<typeof e2eZodSchemas.builtLesson>): E2e["builtLesson"] =>
  e2eZodSchemas.builtLesson.parse(lesson)

const openWhenHydrated = async ({
  appPage,
  page,
  path,
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly path: string
}): Promise<void> => {
  await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await waitForHydration(page.getByRole("main"))
}

const editorPath = ({ id }: E2e["builtCourse"]): string => `${ROUTES.ADMIN.COURSES.INDEX}/${id}`

export const openCourseEditor = async ({ appPage, course, page }: EditorVisit): Promise<void> => {
  await openWhenHydrated({ appPage, page, path: editorPath(course) })
}

export const openLessonEditor = async ({
  appPage,
  course,
  lesson,
  page,
}: EditorVisit & { readonly lesson: E2e["builtLesson"] }): Promise<void> => {
  await openWhenHydrated({ appPage, page, path: `${editorPath(course)}/lessons/${lesson.id}` })
}

export const test = base.extend<{
  readonly adminPage: Page
  readonly courseSlug: string
  readonly courses: {
    readonly build: (course: Omit<zod.input<typeof e2eZodSchemas.builtCourse>, "slug">) => Promise<E2e["builtCourse"]>
    readonly remove: (slug: string) => Promise<void>
  }
}>({
  adminPage: async ({ context, origin, page }, runWith) => {
    await context.setExtraHTTPHeaders(clientHeaders())
    await signInThroughTheApi({ email: TEST_ADMIN.email, origin, request: page.request })
    await runWith(page)
  },

  courseSlug: async ({ appPage, page }, runWith) => {
    const slug = newSlug()
    await runWith(slug)
    await deleteLeftoverCourse({ appPage, page, pick: { slug } })
  },

  courses: async ({ request }, runWith) => {
    const built = new Set<string>()
    const remove = async (slug: string): Promise<void> => {
      const removed = await request.get(BUILT_COURSE_PATH.REMOVE, { params: { slug } })
      expect(removed.ok()).toBe(true)
    }

    await runWith({
      build: async (courseToBuild) => {
        const course = e2eZodSchemas.builtCourse.parse({ ...courseToBuild, slug: newSlug() })
        built.add(course.slug)
        const response = await request.get(BUILT_COURSE_PATH.BUILD, { params: { course: JSON.stringify(course) } })
        expect(response.ok()).toBe(true)

        return course
      },

      remove,
    })

    await Promise.all([...built].map((slug) => remove(slug)))
  },
})

export { expect } from "~/e2e/fixtures/auth"
