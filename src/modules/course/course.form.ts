import { editableList } from "~/src/modules/_core/utils/localized-text"
import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

export const courseFormValues = (course: Course["select"]): Course["courseForm"] => ({
  icon: course.icon,
  kind: course.kind,
  level: course.level,
  outcomes: editableList(course.outcomes),
  prerequisites: editableList(course.prerequisites),
  slug: course.slug,
  status: course.status,
  summary: course.summary,
  title: course.title,
})

export const newCourseValues = (): Course["courseForm"] => ({
  icon: COURSE.ICON.BOOK_OPEN,
  kind: COURSE.KIND.COURSE,
  level: COURSE.LEVEL.BEGINNER,
  outcomes: {},
  prerequisites: {},
  slug: "",
  status: COURSE.STATUS.DRAFT,
  summary: {},
  title: {},
})
