import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { COURSE_SHOWCASE } from "~/src/modules/course/course.constants"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/styles/classes/landing-page"

export const showcaseLessonItem = (index: number): string =>
  cn(COURSE_SHOWCASE_CLASSES.LESSON_ITEM, { "max-md:hidden": index >= COURSE_SHOWCASE.PHONE_LESSONS })

export const showcaseLessonList = (lessons: number): string =>
  cn(COURSE_SHOWCASE_CLASSES.LESSONS, COURSE_SHOWCASE_CLASSES.LESSON_ROWS[Math.ceil(lessons / COURSE_SHOWCASE.LESSON_COLUMNS) - 1])
