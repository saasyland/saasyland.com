import { describe, expect, it } from "vite-plus/test"

import { MILLISECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import type { Course } from "~/src/modules/course/course.types"
import { pageLesson } from "~/src/modules/lesson/__test__/fixtures/page-lesson"
import { LESSON_ACCESS, LESSON_FORMAT, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import { lessonFormValues } from "~/src/modules/lesson/lesson.form"
import {
  isAvailable,
  isFreePreview,
  isPlayable,
  lessonNumber,
  lessonTotals,
  locateLesson,
  nextLessonToWatch,
} from "~/src/modules/lesson/lesson.utils"

const editorLesson = (id: string): Course["editorLesson"] => ({
  access: LESSON_ACCESS.PAID,
  attachments: [],
  chapterId: "chapter",
  description: {},
  format: LESSON_FORMAT.VIDEO,
  id,
  keyMoments: [],
  position: 1,
  slug: id,
  status: LESSON_STATUS.DRAFT,
  summary: { "en-US": id },
  title: { "en-US": id },
  video: null,
})

describe("lesson utils", () => {
  it("continues with the first unlocked lesson that is not completed", () => {
    expect(
      nextLessonToWatch([
        pageLesson({ overrides: { completed: true }, slug: "a" }),
        pageLesson({ overrides: { locked: true }, slug: "b" }),
        pageLesson({ slug: "c" }),
      ])?.slug,
    ).toBe("c")
  })

  it("restarts from the first unlocked lesson when every one is completed", () => {
    expect(
      nextLessonToWatch([pageLesson({ overrides: { locked: true }, slug: "a" }), pageLesson({ overrides: { completed: true }, slug: "b" })])
        ?.slug,
    ).toBe("b")
  })

  it("skips lessons that are being recorded", () => {
    expect(
      nextLessonToWatch([pageLesson({ overrides: { durationMs: null, recording: true }, slug: "a" }), pageLesson({ slug: "b" })])?.slug,
    ).toBe("b")
    expect(nextLessonToWatch([pageLesson({ overrides: { durationMs: null, recording: true }, slug: "a" })])).toBeUndefined()
  })

  it("offers a text lesson as the next one to take", () => {
    const text = pageLesson({ overrides: { durationMs: null, format: LESSON_FORMAT.TEXT }, slug: "a" })

    expect(nextLessonToWatch([pageLesson({ overrides: { locked: true }, slug: "b" }), text])?.slug).toBe("a")
  })

  it("plays only an open video lesson that is not being recorded", () => {
    const text = pageLesson({ overrides: { durationMs: null, format: LESSON_FORMAT.TEXT }, slug: "a" })

    expect(isAvailable(text)).toBe(true)
    expect(isPlayable(text)).toBe(false)
    expect(isPlayable(pageLesson({ slug: "b" }))).toBe(true)
    expect(isPlayable(pageLesson({ overrides: { locked: true }, slug: "c" }))).toBe(false)
    expect(isPlayable(pageLesson({ overrides: { durationMs: null, recording: true }, slug: "d" }))).toBe(false)
  })

  it("has nothing to watch when every lesson is locked", () => {
    expect(nextLessonToWatch([pageLesson({ overrides: { locked: true }, slug: "a" })])).toBeUndefined()
  })

  it("numbers a lesson by its place in the course, counting from one", () => {
    const lessons = [pageLesson({ slug: "a" }), pageLesson({ slug: "b" }), pageLesson({ slug: "c" })]

    expect(lessons.map(({ slug }) => lessonNumber({ lessons, slug }))).toStrictEqual([1, 2, 3])
  })

  it("finds a lesson with its neighbours", () => {
    const lessons = [pageLesson({ slug: "a" }), pageLesson({ slug: "b" }), pageLesson({ slug: "c" })]

    expect(locateLesson({ lessons, slug: "b" })).toStrictEqual({ lesson: lessons[1], next: lessons[2], previous: lessons[0] })
    expect(locateLesson({ lessons, slug: "a" })).toStrictEqual({ lesson: lessons[0], next: lessons[1], previous: undefined })
    expect(locateLesson({ lessons, slug: "missing" }).lesson).toBeUndefined()
  })
})

describe("isFreePreview", () => {
  it("counts as a free preview only a preview lesson that is not being recorded", () => {
    expect(isFreePreview(pageLesson({ slug: "a" }))).toBe(true)
    expect(isFreePreview(pageLesson({ overrides: { recording: true }, slug: "b" }))).toBe(false)
    expect(isFreePreview(pageLesson({ overrides: { access: LESSON_ACCESS.ACCOUNT }, slug: "c" }))).toBe(false)
    expect(isFreePreview(pageLesson({ overrides: { access: LESSON_ACCESS.PAID }, slug: "d" }))).toBe(false)
  })
})

describe("lessonTotals", () => {
  it("adds up the lengths and counts the lessons, the recorded ones and the free previews", () => {
    const lessons = [
      pageLesson({ overrides: { durationMs: MILLISECONDS_PER_MINUTE }, slug: "a" }),
      pageLesson({ overrides: { access: LESSON_ACCESS.PAID, durationMs: 30_000 }, slug: "b" }),
      pageLesson({ overrides: { durationMs: null, recording: true }, slug: "c" }),
    ]

    expect(lessonTotals(lessons)).toStrictEqual({ durationMs: 90_000, lessons: 3, previews: 1, recorded: 2 })
  })

  it("counts nothing in a course without lessons", () => {
    expect(lessonTotals([])).toStrictEqual({ durationMs: 0, lessons: 0, previews: 0, recorded: 0 })
  })
})

describe("lessonFormValues", () => {
  it("writes each key moment of a lesson as a clock time with an id by its place", () => {
    const install = { "en-US": "Install" }
    const deploy = { "en-US": "Deploy" }
    const setup: Course["editorLesson"] = {
      ...editorLesson("setup"),
      keyMoments: [
        { label: install, seconds: 75 },
        { label: deploy, seconds: 3725 },
      ],
    }

    expect(lessonFormValues(setup)).toStrictEqual({
      access: LESSON_ACCESS.PAID,
      description: {},
      keyMoments: [
        { at: "1:15", id: "0", label: install },
        { at: "1:02:05", id: "1", label: deploy },
      ],
      slug: "setup",
      status: LESSON_STATUS.DRAFT,
      summary: { "en-US": "setup" },
      title: { "en-US": "setup" },
    })
  })
})
