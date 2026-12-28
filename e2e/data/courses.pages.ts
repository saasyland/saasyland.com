import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { TEST_COURSE, TEST_LESSON_WITHOUT_VIDEO, TEST_PAID_LESSON, TEST_PREVIEW_LESSON } from "~/e2e/data/courses"
import type { E2e } from "~/e2e/e2e.types"

export const COURSES_PAGES = [
  { path: "/courses" },
  { path: `/courses/${TEST_COURSE.slug}` },
  { path: `/courses/${TEST_COURSE.slug}/${TEST_PREVIEW_LESSON.slug}` },
  { path: `/courses/${TEST_COURSE.slug}/${TEST_PAID_LESSON.slug}` },
  { path: "/admin/courses", role: AUTH.ROLE.ADMIN },
  { heading: "New course", path: "/admin/courses/create", role: AUTH.ROLE.ADMIN },
  { path: `/admin/courses/${TEST_COURSE.id}`, role: AUTH.ROLE.ADMIN },
  { path: `/admin/courses/${TEST_COURSE.id}/lessons/${TEST_PREVIEW_LESSON.id}`, role: AUTH.ROLE.ADMIN },
  { path: `/admin/courses/${TEST_COURSE.id}/lessons/${TEST_LESSON_WITHOUT_VIDEO.id}`, role: AUTH.ROLE.ADMIN },
] as const satisfies readonly E2e["page"][]
