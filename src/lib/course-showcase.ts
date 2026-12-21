import { COURSE_SHOWCASE } from "~/src/modules/course/course.constants"

import { cn } from "~/src/lib/cn"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/components/custom/landing-page/components/course-showcase-styles"

export const showcaseLessonItem = (index: number): string =>
  cn(COURSE_SHOWCASE_CLASSES.LESSON_ITEM, { "max-md:hidden": index >= COURSE_SHOWCASE.PHONE_LESSONS })

export const showcaseLessonList = (lessons: number): string =>
  cn(COURSE_SHOWCASE_CLASSES.LESSONS, COURSE_SHOWCASE_CLASSES.LESSON_ROWS[Math.ceil(lessons / COURSE_SHOWCASE.LESSON_COLUMNS) - 1])
