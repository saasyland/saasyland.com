import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { COURSE } from "~/src/modules/course/course.constants"
import { courseFormValues } from "~/src/modules/course/course.form"
import type { Course } from "~/src/modules/course/course.types"
import { courseLessons, findEditorLesson, lastOpenedCourse } from "~/src/modules/course/course.utils"
import { editorLesson } from "~/src/modules/lesson/__test__/fixtures/editor-lesson"
import { pageLesson } from "~/src/modules/lesson/__test__/fixtures/page-lesson"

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
          icon: COURSE.ICON.BOOK_OPEN,
          id: "c",
          kind: COURSE.KIND.COURSE,
          level: COURSE.LEVEL.BEGINNER,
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

describe(findEditorLesson, () => {
  it("finds a lesson of the course in any chapter", () => {
    const editor: Course["editor"] = {
      chapters: [
        { id: "one", lessons: [editorLesson("a")], position: 1, summary: {}, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "One" } },
        { id: "two", lessons: [editorLesson("b")], position: 2, summary: {}, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Two" } },
      ],
      course: {
        cover: null,
        createdAt: UPDATED_AT,
        icon: COURSE.ICON.ROCKET,
        id: "course",
        kind: COURSE.KIND.COURSE,
        level: COURSE.LEVEL.BEGINNER,
        outcomes: {},
        position: 1,
        prerequisites: {},
        slug: "course",
        status: COURSE.STATUS.DRAFT,
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Course" },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Course" },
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
      icon: COURSE.ICON.ROCKET,
      id: "course",
      kind: COURSE.KIND.COURSE,
      level: COURSE.LEVEL.BEGINNER,
      outcomes: { [I18N.SUPPORTED_LOCALE.EN_US]: ["Ship it", "Deploy"], [I18N.SUPPORTED_LOCALE.PL_PL]: ["Wdróż"] },
      position: 1,
      prerequisites: { [I18N.SUPPORTED_LOCALE.EN_US]: ["Bun"] },
      slug: "course",
      status: COURSE.STATUS.DRAFT,
      summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Course" },
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Course" },
      updatedAt: UPDATED_AT,
    }

    expect(courseFormValues(course)).toStrictEqual({
      icon: COURSE.ICON.ROCKET,
      kind: COURSE.KIND.COURSE,
      level: COURSE.LEVEL.BEGINNER,
      outcomes: {
        [I18N.SUPPORTED_LOCALE.EN_US]: [
          { id: "0", text: "Ship it" },
          { id: "1", text: "Deploy" },
        ],
        [I18N.SUPPORTED_LOCALE.PL_PL]: [{ id: "0", text: "Wdróż" }],
      },
      prerequisites: { [I18N.SUPPORTED_LOCALE.EN_US]: [{ id: "0", text: "Bun" }] },
      slug: "course",
      status: COURSE.STATUS.DRAFT,
      summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Course" },
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Course" },
    })
  })
})

const courseOf = (overrides: Partial<Course["currentCourse"]>): Course["currentCourse"] => ({
  completed: 0,
  cover: null,
  createdAt: new Date("2026-10-01T09:00:00.000Z"),
  icon: COURSE.ICON.BOOK_OPEN,
  id: "course",
  kind: COURSE.KIND.COURSE,
  lastOpenedAt: undefined,
  lessons: 6,
  level: COURSE.LEVEL.BEGINNER,
  locked: 0,
  next: undefined,
  slug: "the-walkthrough",
  summary: "How it works.",
  title: "The walkthrough",
  ...overrides,
})

describe(lastOpenedCourse, () => {
  it("picks the course opened most recently and skips the ones never opened", () => {
    const older = courseOf({ id: "older", lastOpenedAt: new Date("2026-12-01T09:00:00.000Z") })
    const latest = courseOf({ id: "latest", lastOpenedAt: new Date("2026-12-11T09:00:00.000Z") })

    expect(lastOpenedCourse([older, courseOf({ id: "untouched" }), latest])).toStrictEqual({
      course: latest,
      openedAt: latest.lastOpenedAt,
    })
  })

  it("finds none when no course has been opened", () => {
    expect(lastOpenedCourse([courseOf({})])).toBeUndefined()
  })
})
