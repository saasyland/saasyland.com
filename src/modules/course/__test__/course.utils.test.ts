import { describe, expect, it } from "vite-plus/test"

import { COURSE_ICON, COURSE_KIND, COURSE_LEVEL, COURSE_STATUS } from "~/src/modules/course/course.constants"
import { courseFormValues } from "~/src/modules/course/course.form"
import type { Course } from "~/src/modules/course/course.types"
import { courseLessons, findEditorLesson } from "~/src/modules/course/course.utils"
import { pageLesson } from "~/src/modules/lesson/__test__/fixtures/page-lesson"
import { LESSON_ACCESS, LESSON_FORMAT, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"

describe("course utils", () => {
  it("flattens chapters in order", () => {
    const page = {
      chapters: [
        { id: "one", lessons: [pageLesson({ slug: "a" }), pageLesson({ slug: "b" })], summary: "", title: "One" },
        { id: "two", lessons: [pageLesson({ slug: "c" })], summary: "", title: "Two" },
      ],
    } satisfies Pick<Course["page"], "chapters">

    expect(
      courseLessons({
        ...page,
        course: {
          cover: null,
          icon: COURSE_ICON.BOOK_OPEN,
          id: "c",
          kind: COURSE_KIND.COURSE,
          level: COURSE_LEVEL.BEGINNER,
          materials: 0,
          outcomes: [],
          prerequisites: [],
          slug: "c",
          summary: "",
          title: "",
        },
        viewer: { mustConfirmEmail: false, signedIn: false },
      }).map(({ slug }) => slug),
    ).toStrictEqual(["a", "b", "c"])
  })
})

const UPDATED_AT = new Date("2026-11-01T12:00:00Z")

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

describe("findEditorLesson", () => {
  it("finds a lesson of the course in any chapter", () => {
    const editor: Course["editor"] = {
      chapters: [
        { id: "one", lessons: [editorLesson("a")], position: 1, summary: {}, title: { "en-US": "One" } },
        { id: "two", lessons: [editorLesson("b")], position: 2, summary: {}, title: { "en-US": "Two" } },
      ],
      course: {
        cover: null,
        createdAt: UPDATED_AT,
        icon: COURSE_ICON.ROCKET,
        id: "course",
        kind: COURSE_KIND.COURSE,
        level: COURSE_LEVEL.BEGINNER,
        outcomes: {},
        position: 1,
        prerequisites: {},
        slug: "course",
        status: COURSE_STATUS.DRAFT,
        summary: { "en-US": "Course" },
        title: { "en-US": "Course" },
        updatedAt: UPDATED_AT,
      },
    }

    expect(findEditorLesson({ editor, lessonId: "b" })?.id).toBe("b")
    expect(findEditorLesson({ editor, lessonId: "missing" })).toBeUndefined()
  })
})

describe("form values", () => {
  it("gives each outcome and prerequisite of a course an id by its place in its locale's list", () => {
    const course: Course["select"] = {
      cover: null,
      createdAt: UPDATED_AT,
      icon: COURSE_ICON.ROCKET,
      id: "course",
      kind: COURSE_KIND.COURSE,
      level: COURSE_LEVEL.BEGINNER,
      outcomes: { "en-US": ["Ship it", "Deploy"], "pl-PL": ["Wdróż"] },
      position: 1,
      prerequisites: { "en-US": ["Bun"] },
      slug: "course",
      status: COURSE_STATUS.DRAFT,
      summary: { "en-US": "Course" },
      title: { "en-US": "Course" },
      updatedAt: UPDATED_AT,
    }

    expect(courseFormValues(course)).toStrictEqual({
      icon: COURSE_ICON.ROCKET,
      kind: COURSE_KIND.COURSE,
      level: COURSE_LEVEL.BEGINNER,
      outcomes: {
        "en-US": [
          { id: "0", text: "Ship it" },
          { id: "1", text: "Deploy" },
        ],
        "pl-PL": [{ id: "0", text: "Wdróż" }],
      },
      prerequisites: { "en-US": [{ id: "0", text: "Bun" }] },
      slug: "course",
      status: COURSE_STATUS.DRAFT,
      summary: { "en-US": "Course" },
      title: { "en-US": "Course" },
    })
  })
})
