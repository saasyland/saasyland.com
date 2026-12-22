import { describe, expect, it } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { COURSE_SHOWCASE } from "~/src/modules/course/course.constants"

import { showcaseLessonItem, showcaseLessonList } from "~/src/lib/course-showcase"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/components/custom/landing-page/components/course-showcase-styles"

describe("course showcase layout", () => {
  it("hides on a phone every lesson after the ones a phone shows", () => {
    expect(showcaseLessonItem(COURSE_SHOWCASE.PHONE_LESSONS - 1)).toBe(COURSE_SHOWCASE_CLASSES.LESSON_ITEM)
    expect(showcaseLessonItem(COURSE_SHOWCASE.PHONE_LESSONS)).toBe(`${COURSE_SHOWCASE_CLASSES.LESSON_ITEM} max-md:hidden`)
  })

  it("gives the lessons as many rows as it takes to fill every column", () => {
    const { LESSONS, LESSON_ROWS } = COURSE_SHOWCASE_CLASSES

    expect(showcaseLessonList(COURSE_SHOWCASE.LESSON_COLUMNS)).toBe(`${LESSONS} grid-rows-[auto]`)
    expect(showcaseLessonList(COURSE_SHOWCASE.LESSON_COLUMNS + 1)).toBe(`${LESSONS} grid-rows-[repeat(2,auto)]`)

    const [mostRows] = LESSON_ROWS.toReversed()

    expect(showcaseLessonList(COURSE_SHOWCASE.LESSONS)).toBe(`${LESSONS} ${present(mostRows)}`)
    expect(LESSON_ROWS).toHaveLength(COURSE_SHOWCASE.LESSONS / COURSE_SHOWCASE.LESSON_COLUMNS)
  })
})
