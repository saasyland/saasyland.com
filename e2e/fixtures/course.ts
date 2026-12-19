import type { Page } from "@playwright/test"
import type * as zod from "zod"

import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"

import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { BUILT_COURSE_PATH, type BuiltCourse, type BuiltLesson, builtCourseSchema, builtLessonSchema } from "~/e2e/data/courses"
import { ownAddress } from "~/e2e/fixtures/address"
import { expect, test as base } from "~/e2e/fixtures/auth"
import { newSlug } from "~/e2e/fixtures/course-admin"
import { signInThroughTheApi } from "~/e2e/fixtures/two-factor"
import type { BasePage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

const [admin] = TEST_ACCOUNTS

type CourseToBuild = Omit<zod.input<typeof builtCourseSchema>, "slug">

interface CourseBuilder {
  readonly build: (course: CourseToBuild) => Promise<BuiltCourse>
  readonly remove: (slug: string) => Promise<void>
}

interface CourseFixtures {
  readonly adminPage: Page
  readonly courses: CourseBuilder
}

interface EditorVisit {
  readonly appPage: BasePage
  readonly course: BuiltCourse
  readonly page: Page
}

export const lessonToBuild = (lesson: zod.input<typeof builtLessonSchema>): BuiltLesson => builtLessonSchema.parse(lesson)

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
  await appPage.waitForHydration(page.getByRole("main"))
}

const editorPath = ({ id }: BuiltCourse): string => `${ROUTES.ADMIN.COURSES.INDEX}/${id}`

export const openCourseEditor = async ({ appPage, course, page }: EditorVisit): Promise<void> => {
  await openWhenHydrated({ appPage, page, path: editorPath(course) })
}

export const openLessonEditor = async ({
  appPage,
  course,
  lesson,
  page,
}: EditorVisit & { readonly lesson: BuiltLesson }): Promise<void> => {
  await openWhenHydrated({ appPage, page, path: `${editorPath(course)}/lessons/${lesson.id}` })
}

export const test = base.extend<CourseFixtures>({
  adminPage: async ({ baseURL, context, page }, runWith) => {
    await context.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })
    await signInThroughTheApi({ email: admin.email, origin: String(baseURL), request: page.request })
    await runWith(page)
  },
  courses: async ({ request }, runWith) => {
    const built = new Set<string>()
    const remove = async (slug: string): Promise<void> => {
      const removed = await request.get(BUILT_COURSE_PATH.REMOVE, { params: { slug } })
      expect(removed.ok()).toBe(true)
    }

    await runWith({
      build: async (courseToBuild) => {
        const course = builtCourseSchema.parse({ ...courseToBuild, slug: newSlug() })
        built.add(course.slug)
        const response = await request.get(BUILT_COURSE_PATH.BUILD, { params: { course: JSON.stringify(course) } })
        expect(response.ok()).toBe(true)

        return course
      },
      remove,
    })

    await Promise.all([...built].map(remove))
  },
})

export { expect } from "~/e2e/fixtures/auth"
