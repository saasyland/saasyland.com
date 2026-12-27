import "@tanstack/react-start/server-only"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { COURSE_DOCUMENT } from "~/src/modules/course/course.constants"
import { readCourseRows } from "~/src/modules/course/course.rows"
import type { Course } from "~/src/modules/course/course.types"
import { attachedLinks } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { LESSON_FORMAT } from "~/src/modules/lesson/lesson.constants"

import { formatClock } from "~/src/lib/time/duration"

const exportedLesson = (
  row: Course["savedLesson"],
): Course["courseDocument"]["courses"][number]["chapters"][number]["lessons"][number] => ({
  access: row.access,
  description: row.description,
  keyMoments: row.keyMoments.map(({ label, seconds }) => ({ at: formatClock(seconds * MILLISECONDS_PER_SECOND), label })),
  links: attachedLinks(row.attachments).map(({ title, url }) => ({ title, url })),
  slug: row.slug,
  status: row.status,
  summary: row.summary,
  title: row.title,
  ...(row.format === LESSON_FORMAT.TEXT && { format: row.format }),
  ...(row.videoId && { videoId: row.videoId }),
})

const exportedCourse = (row: Course["savedCourse"]): Course["courseDocument"]["courses"][number] => ({
  chapters: row.chapters.map(({ lessons, summary, title }) => ({
    lessons: lessons.map((lesson) => exportedLesson(lesson)),
    summary,
    title,
  })),
  icon: row.icon,
  kind: row.kind,
  level: row.level,
  outcomes: row.outcomes,
  prerequisites: row.prerequisites,
  slug: row.slug,
  status: row.status,
  summary: row.summary,
  title: row.title,
})

const requestedCourses = ({
  courseId,
  courses,
}: {
  readonly courseId: Course["select"]["id"]
  readonly courses: Course["savedCourse"][]
}): Course["savedCourse"][] => {
  if (courseId === "") {
    return courses
  }

  return [foundRow(courses.filter(({ id }) => id === courseId))]
}

export const exportCourseDocument = async ({ courseId = "" }: Course["exportCourses"]): Promise<Course["courseDocument"]> => {
  const { courses } = await readCourseRows()

  return {
    courses: requestedCourses({ courseId, courses }).map((row) => exportedCourse(row)),
    format: COURSE_DOCUMENT.FORMAT,
    version: COURSE_DOCUMENT.VERSION,
  }
}
