import { TEST_GRANT } from "~/src/modules/course/__test__/fixtures/course-access"

export { TEST_COURSE_ACCESS as COURSE_ACCESS_GRANTS } from "~/src/modules/course/__test__/fixtures/course-access"
export { GUEST, hasLessonAccess } from "~/src/modules/lesson/lesson.access"

export const holdsCourseAccess = TEST_GRANT.holds

export const recordCourseAccessUse = TEST_GRANT.recordUse
