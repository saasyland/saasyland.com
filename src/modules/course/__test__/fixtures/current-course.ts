import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

export const COURSES_READ_AT = new Date("2026-12-13T09:00:00.000Z")

export const currentCourse = (overrides: Partial<Course["currentCourse"]> = {}): Course["currentCourse"] => ({
  completed: 0,
  cover: null,
  createdAt: new Date("2026-10-01T09:00:00.000Z"),
  icon: COURSE.ICON.BOOK_OPEN,
  id: "course-1",
  kind: COURSE.KIND.COURSE,
  lastOpenedAt: undefined,
  lessons: 6,
  level: COURSE.LEVEL.BEGINNER,
  locked: 0,
  next: { slug: "first-lesson", title: "First lesson" },
  slug: "the-walkthrough",
  summary: "How it works.",
  title: "The walkthrough",
  ...overrides,
})
