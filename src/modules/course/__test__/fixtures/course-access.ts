import { linkOptions } from "@tanstack/react-router"
import { vi } from "vite-plus/test"

import { USERS } from "~/src/modules/course/__test__/fixtures/catalogue"
import type { CourseAccessGrant, CourseAccessUse } from "~/src/modules/lesson/lesson.access"

import { ROUTES } from "~/src/routes"

const TEST_GRANT = {
  holders: "coursePassHolders",
  holds: (userId: string) => Promise.resolve(userId === USERS.ENTITLED),
  includedWith: ["coursePass"],
  key: "test",
  offer: "coursePass",
  price: 100,
  recordUse: vi.fn<(use: CourseAccessUse) => Promise<void>>(() => Promise.resolve()),
  unlock: () => linkOptions({ to: ROUTES.COURSES }),
} as const satisfies CourseAccessGrant

export const TEST_COURSE_ACCESS = [TEST_GRANT] as const

export const withTestCourseAccess = async <Access extends object>(importOriginal: () => Promise<Access>) => ({
  ...(await importOriginal()),
  COURSE_ACCESS_GRANTS: TEST_COURSE_ACCESS,
  holdsCourseAccess: TEST_GRANT.holds,
  recordCourseAccessUse: TEST_GRANT.recordUse,
})
