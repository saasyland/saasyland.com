import { eq } from "drizzle-orm"
import { assert, beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { IDS, LESSON_IDS, USERS, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { exportCoursesMutation } from "~/src/modules/course/use-cases/export-courses"
import { importCoursesMutation } from "~/src/modules/course/use-cases/import-courses"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"

import { jsonFileText } from "~/src/lib/encoding/json-file"
import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const MISSING_ID = "01960000-0000-7000-8000-00000000dead"
const KEY_MOMENT_SECONDS = 135

const exportCourses = (input: Course["exportCourses"] = {}) => executeMutation({ options: exportCoursesMutation, variables: input })

const check = (document: string) =>
  executeMutation({ options: importCoursesMutation, variables: { document, dryRun: true, removeMissing: false } })

const documentOf = ({ courses, header = {} }: { readonly courses: readonly object[]; readonly header?: object }): string =>
  jsonFileText({ courses, format: COURSE.DOCUMENT.FORMAT, version: COURSE.DOCUMENT.VERSION, ...header })

const IMPORTED_LESSON = {
  access: LESSON.ACCESS.PAID,
  description: {},
  keyMoments: [],
  links: [],
  slug: "first",
  status: LESSON.STATUS.DRAFT,
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "First." },
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "First" },
}

const IMPORTED_COURSE = {
  chapters: [{ lessons: [IMPORTED_LESSON], summary: {}, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Start" } }],
  icon: COURSE.ICON.ROCKET,
  kind: COURSE.KIND.COURSE,
  level: COURSE.LEVEL.BEGINNER,
  outcomes: {},
  prerequisites: {},
  slug: "new-course",
  status: COURSE.STATUS.DRAFT,
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "New." },
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "New course" },
}

const problemsOf = async (document: string) => {
  const result = await check(document)
  assert(result.outcome === COURSE.IMPORT.INVALID, "The document passed the check")

  return result
}

beforeEach(async () => {
  await seedCatalogue()
})

describe("exportCourses", () => {
  it("writes every course with its chapters, lessons, key moments, links and video, and leaves uploaded files out", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await db
      .update(lesson)
      .set({
        description: { [I18N.SUPPORTED_LOCALE.EN_US]: "Read me." },
        keyMoments: [{ label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Setup" }, seconds: KEY_MOMENT_SECONDS }],
      })
      .where(eq(lesson.id, LESSON_IDS.ACCOUNT))
    await db.insert(lessonAttachment).values([
      {
        id: "attachment-link",
        kind: LESSON_ATTACHMENT.KIND.LINK,
        lessonId: LESSON_IDS.PREVIEW,
        position: 2,
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Docs" },
        url: "/docs/features/courses",
      },
      {
        contentType: LESSON_ATTACHMENT.FILE_TYPES.pdf,
        id: "attachment-file",
        kind: LESSON_ATTACHMENT.KIND.FILE,
        lessonId: LESSON_IDS.PREVIEW,
        objectKey: "attachments/attachment-file/slides.pdf",
        position: 1,
        sizeBytes: 1,
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Slides" },
      },
    ])

    const document = await exportCourses()

    expect(document.format).toBe(COURSE.DOCUMENT.FORMAT)
    expect(document.version).toBe(COURSE.DOCUMENT.VERSION)
    expect(document.courses.map(({ slug }) => slug)).toStrictEqual(["unreleased", "the-walkthrough", "one-off"])

    const [, walkthrough] = document.courses

    expect(walkthrough?.chapters.map(({ title }) => title)).toStrictEqual([
      { [I18N.SUPPORTED_LOCALE.EN_US]: "First", [I18N.SUPPORTED_LOCALE.PL_PL]: "Pierwszy" },
      { [I18N.SUPPORTED_LOCALE.EN_US]: "Second" },
    ])
    expect(walkthrough?.chapters[1]?.lessons.map(({ slug }) => slug)).toStrictEqual(["billing", "coverage", "unfinished"])
    expect(walkthrough?.chapters[0]?.lessons[0]).toStrictEqual({
      access: LESSON.ACCESS.PREVIEW,
      description: {},
      keyMoments: [],
      links: [{ title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Docs" }, url: "/docs/features/courses" }],
      slug: "boundaries",
      status: LESSON.STATUS.PUBLISHED,
      summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Start here." },
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Boundaries", [I18N.SUPPORTED_LOCALE.PL_PL]: "Granice" },
      videoId: IDS.VIDEO,
    })
    expect(walkthrough?.chapters[0]?.lessons[1]).toMatchObject({
      description: { [I18N.SUPPORTED_LOCALE.EN_US]: "Read me." },
      keyMoments: [{ at: "2:15", label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Setup" } }],
    })
    expect(walkthrough?.chapters[1]?.lessons[1]).not.toHaveProperty("videoId")
  })

  it("writes one course on its own", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const document = await exportCourses({ courseId: IDS.TUTORIAL })

    expect(document.courses).toStrictEqual([
      {
        chapters: [],
        icon: COURSE.ICON.BOOK_OPEN,
        kind: COURSE.KIND.TUTORIAL,
        level: COURSE.LEVEL.BEGINNER,
        outcomes: {},
        prerequisites: {},
        slug: "one-off",
        status: COURSE.STATUS.PUBLISHED,
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "A short one." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "One-off tutorial" },
      },
    ])
  })

  it("reports a course that does not exist", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(exportCourses({ courseId: MISSING_ID })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })

  it("is for staff who may read courses", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(exportCourses()).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("importCourses checks the file", () => {
  it("reads a file that is not JSON as one problem", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(check("{ not json")).resolves.toStrictEqual({
      outcome: COURSE.IMPORT.INVALID,
      problemCount: 1,
      problems: [{ message: "documentInvalid", path: "" }],
    })
  })

  it("names the format and version it reads", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const result = await problemsOf(documentOf({ courses: [], header: { format: "lessons", version: 2 } }))

    expect(result.problems).toStrictEqual([
      { message: "documentFormat", path: "format" },
      { message: "documentVersion", path: "version" },
    ])
  })

  it("points at each field that breaks a rule, with the module's own messages", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const lessons = [
      { ...IMPORTED_LESSON, keyMoments: [{ at: "soon", label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Setup" } }], titel: "typo" },
      { ...IMPORTED_LESSON, slug: "Bad Slug" },
    ]

    const result = await problemsOf(documentOf({ courses: [{ ...IMPORTED_COURSE, chapters: [{ lessons, summary: {}, title: {} }] }] }))

    expect(result.problems).toStrictEqual([
      { message: "defaultLocaleRequired", path: "courses.0.chapters.0.title.en-US" },
      { message: "timeInvalid", path: "courses.0.chapters.0.lessons.0.keyMoments.0.at" },
      { message: "keyUnknown", path: "courses.0.chapters.0.lessons.0.titel" },
      { message: "slugInvalid", path: "courses.0.chapters.0.lessons.1.slug" },
    ])
  })

  it("refuses a slug used twice for courses, or for lessons in one course", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const twoChapters = { ...IMPORTED_COURSE, chapters: [...IMPORTED_COURSE.chapters, ...IMPORTED_COURSE.chapters] }

    const result = await problemsOf(documentOf({ courses: [twoChapters, IMPORTED_COURSE] }))

    expect(result.problems).toStrictEqual([
      { message: "slugDuplicate", path: "courses.0.chapters.1.lessons.0.slug" },
      { message: "slugDuplicate", path: "courses.1.slug" },
    ])
  })

  it("lists the first problems and counts the rest", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const broken = Array.from({ length: COURSE.IMPORT_PROBLEMS_MAX + 1 }, (_, index) => ({
      ...IMPORTED_COURSE,
      slug: `Not a slug ${index}`,
    }))

    const result = await problemsOf(documentOf({ courses: broken }))

    expect(result.problems).toHaveLength(COURSE.IMPORT_PROBLEMS_MAX)
    expect(result.problemCount).toBe(COURSE.IMPORT_PROBLEMS_MAX + 1)
  })

  it("refuses an empty or oversized file before reading it", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(check("")).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
    await expect(check(" ".repeat(COURSE.DOCUMENT_MAX_LENGTH + 1))).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
  })

  it("is for staff who may create, update and delete courses", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(check(documentOf({ courses: [] }))).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })

  it("limits how often one address imports", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await Array.fromAsync({ length: COURSE.IMPORT_RATE_LIMIT.max }, () => check(documentOf({ courses: [] })))

    await expect(check(documentOf({ courses: [] }))).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS.code)
  })
})
