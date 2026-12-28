import { COURSE } from "~/src/modules/course/course.constants"
import { LESSON } from "~/src/modules/lesson/lesson.constants"

export const COURSES_LABELS = [
  { keys: Object.values(COURSE.KIND), labels: "pages.admin.courses.form.kinds" },
  { keys: Object.values(COURSE.STATUS), labels: "pages.admin.courses.form.statuses" },
  { keys: Object.values(COURSE.LEVEL), labels: "pages.admin.courses.form.levels" },
  { keys: Object.values(COURSE.ICON), labels: "pages.admin.courses.form.icons" },
  { keys: Object.values(LESSON.ACCESS), labels: "pages.admin.courses.lesson.accessLevels" },
  { keys: Object.values(LESSON.STATUS), labels: "pages.admin.courses.lesson.statuses" },
  { keys: Object.values(LESSON.ACCESS), labels: "components.custom.lesson-meta.access" },
  { keys: [LESSON.ACCESS.ACCOUNT, LESSON.ACCESS.PAID], labels: "components.custom.lesson-meta.locked" },
  { keys: Object.values(COURSE.KIND), labels: "pages.courses.kinds" },
]
