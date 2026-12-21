import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"

import { TEST_COURSE, TEST_LESSON_WITHOUT_VIDEO, TEST_PAID_LESSON, TEST_PREVIEW_LESSON } from "~/e2e/data/courses"
import type { PageEntry } from "~/e2e/data/pages"

export const COURSES_PAGES = [
  { path: "/courses" },
  { path: `/courses/${TEST_COURSE.slug}` },
  { path: `/courses/${TEST_COURSE.slug}/${TEST_PREVIEW_LESSON.slug}` },
  { path: `/courses/${TEST_COURSE.slug}/${TEST_PAID_LESSON.slug}` },
  { path: "/admin/courses", role: ROLE_CODES.ADMIN },
  { heading: "New course", path: "/admin/courses/create", role: ROLE_CODES.ADMIN },
  { path: `/admin/courses/${TEST_COURSE.id}`, role: ROLE_CODES.ADMIN },
  { path: `/admin/courses/${TEST_COURSE.id}/lessons/${TEST_PREVIEW_LESSON.id}`, role: ROLE_CODES.ADMIN },
  { path: `/admin/courses/${TEST_COURSE.id}/lessons/${TEST_LESSON_WITHOUT_VIDEO.id}`, role: ROLE_CODES.ADMIN },
] as const satisfies readonly PageEntry[]
