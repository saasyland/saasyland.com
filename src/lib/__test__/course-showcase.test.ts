import { describe, expect, it } from "vite-plus/test"

import { COURSE_SHOWCASE } from "~/src/modules/course/course.constants"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/theme/course-showcase"

import { showcaseLessonItem, showcaseLessonRows } from "~/src/lib/course-showcase"

describe("course showcase layout", () => {
  it("hides on a phone every lesson after the ones a phone shows", () => {
    expect(showcaseLessonItem(COURSE_SHOWCASE.PHONE_LESSONS - 1)).toBe(COURSE_SHOWCASE_CLASSES.LESSON_ITEM)
    expect(showcaseLessonItem(COURSE_SHOWCASE.PHONE_LESSONS)).toBe(`${COURSE_SHOWCASE_CLASSES.LESSON_ITEM} max-md:hidden`)
  })

  it("gives the lessons as many rows as it takes to fill every column", () => {
    expect(showcaseLessonRows(COURSE_SHOWCASE.LESSON_COLUMNS)).toStrictEqual({ gridTemplateRows: "repeat(1, auto)" })
    expect(showcaseLessonRows(COURSE_SHOWCASE.LESSON_COLUMNS + 1)).toStrictEqual({ gridTemplateRows: "repeat(2, auto)" })
  })
})
