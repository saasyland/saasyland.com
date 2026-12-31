import { QueryClient, QueryObserver } from "@tanstack/react-query"
import { isNotFound } from "@tanstack/react-router"
import { asc, eq } from "drizzle-orm"
import { assert, beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { chapter } from "~/src/modules/chapter/chapter.schema"
import { IDS, LESSON_IDS, USERS, recordProgress, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { COURSE } from "~/src/modules/course/course.constants"
import { course } from "~/src/modules/course/course.schema"
import type { Course } from "~/src/modules/course/course.types"
import { createCourseMutation } from "~/src/modules/course/use-cases/create-course"
import { deleteCoursesMutation } from "~/src/modules/course/use-cases/delete-courses"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"
import { getCoursesPageQuery } from "~/src/modules/course/use-cases/get-courses"
import { moveCourseMutation } from "~/src/modules/course/use-cases/move-course"
import { updateCourseMutation } from "~/src/modules/course/use-cases/update-course"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.schema"
import { attachmentObjectKey } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import { video } from "~/src/modules/video/video.schema"

import { executeMutation, executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

import { ROUTES } from "~/src/routes"

const MISSING_ID = "01960000-0000-7000-8000-00000000dead"
const UPLOAD_ID = "01960000-0000-7000-8000-00000000e001"

const NEW_COURSE = {
  icon: COURSE.ICON.ROCKET,
  kind: COURSE.KIND.PROJECT,
  level: COURSE.LEVEL.INTERMEDIATE,
  outcomes: {
    [I18N.SUPPORTED_LOCALE.EN_US]: ["Deploy to Cloudflare", "Sell a licence"],
    [I18N.SUPPORTED_LOCALE.PL_PL]: ["Wdróż na Cloudflare"],
  },
  prerequisites: { [I18N.SUPPORTED_LOCALE.EN_US]: ["TypeScript"] },
  slug: "build-a-saas",
  status: COURSE.STATUS.DRAFT,
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "From zero." },
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Build a SaaS", [I18N.SUPPORTED_LOCALE.PL_PL]: "Zbuduj SaaS" },
}

const idsOf = async (input: Course["getCourses"]): Promise<string[]> => {
  const { rows } = await executeQuery(getCoursesPageQuery(input))

  return rows.map(({ id }) => id)
}

const courseOrder = async (): Promise<string[]> => {
  const rows = await db.select({ id: course.id }).from(course).orderBy(asc(course.position), asc(course.id))

  return rows.map(({ id }) => id)
}

beforeEach(async () => {
  await seedCatalogue()
})

describe("getCourses", () => {
  it("lists every course with its lesson count, drafts included", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const page = await executeQuery(getCoursesPageQuery())

    expect(page.total).toBe(3)
    expect(page.rows.map(({ id, lessons, status }) => [id, lessons, status])).toStrictEqual([
      [IDS.DRAFT_COURSE, 0, COURSE.STATUS.DRAFT],
      [IDS.COURSE, 5, COURSE.STATUS.PUBLISHED],
      [IDS.TUTORIAL, 0, COURSE.STATUS.PUBLISHED],
    ])
  })

  it("pages the list", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const page = await executeQuery(getCoursesPageQuery({ pageIndex: 1, pageSize: 2 }))

    expect(page).toMatchObject({ rows: [{ id: IDS.TUTORIAL }], total: 3 })
  })

  it("numbers each course by its place in the catalogue, whatever the list shows", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const page = await executeQuery(getCoursesPageQuery({ sorting: [{ desc: true, id: "lessons" }] }))

    expect(page.rows.map(({ id, position }) => [id, position])).toStrictEqual([
      [IDS.COURSE, 2],
      [IDS.DRAFT_COURSE, 1],
      [IDS.TUTORIAL, 3],
    ])
  })

  it("searches the titles in every language and the slugs, and filters by kind, status, lessons and the day it changed", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await db
      .update(course)
      .set({ updatedAt: new Date("2026-11-01T12:00:00Z") })
      .where(eq(course.id, IDS.TUTORIAL))

    await expect(idsOf({ search: "przewodnik" })).resolves.toStrictEqual([IDS.COURSE])
    await expect(idsOf({ search: "one-off" })).resolves.toStrictEqual([IDS.TUTORIAL])
    await expect(idsOf({ filters: { course: "unrel" } })).resolves.toStrictEqual([IDS.DRAFT_COURSE])
    await expect(idsOf({ filters: { kind: [COURSE.KIND.TUTORIAL] } })).resolves.toStrictEqual([IDS.TUTORIAL])
    await expect(idsOf({ pageSize: 1, sorting: [{ desc: false, id: "kind" }] })).resolves.toStrictEqual([IDS.DRAFT_COURSE])
    await expect(idsOf({ filters: { status: [COURSE.STATUS.DRAFT] } })).resolves.toStrictEqual([IDS.DRAFT_COURSE])
    await expect(idsOf({ filters: { lessons: { min: 1 } } })).resolves.toStrictEqual([IDS.COURSE])
    await expect(idsOf({ filters: { updatedAt: { to: new Date("2026-11-02T00:00:00Z").getTime() } } })).resolves.toStrictEqual([
      IDS.TUTORIAL,
    ])

    const lessonless = await executeQuery(getCoursesPageQuery({ filters: { lessons: { max: 0 } } }))

    expect(lessonless.total).toBe(2)
  })

  it("is for staff only", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(getCoursesPageQuery())).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })

  it("lists the courses for an editor", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.EDITOR })

    await expect(executeQuery(getCoursesPageQuery())).resolves.toHaveProperty("total", 3)
  })
})

describe("getCourseEditor", () => {
  it("returns the course with every chapter and lesson in order and each lesson's video", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const editor = await executeQuery(courseEditorQuery({ courseId: IDS.COURSE }))

    expect(editor.course).toMatchObject({ id: IDS.COURSE, slug: "the-walkthrough" })
    expect(editor.chapters.map(({ id, lessons }) => [id, lessons.map(({ slug }) => slug)])).toStrictEqual([
      [IDS.CHAPTER_ONE, ["boundaries", "sessions"]],
      [IDS.CHAPTER_TWO, ["billing", "coverage", "unfinished"]],
    ])
    expect(editor.chapters[1]?.lessons[0]?.video).toStrictEqual({
      captionLocales: [I18N.SUPPORTED_LOCALE.EN_US],
      durationMs: 125_000,
      height: 1080,
      id: IDS.VIDEO,
      lessonCount: 4,
      sizeBytes: 1,
      title: "Lesson",
      width: 1920,
    })
    expect(editor.chapters[1]?.lessons[1]).toMatchObject({ format: LESSON.FORMAT.VIDEO, video: null })
    expect(editor.chapters[1]?.lessons[1]).not.toHaveProperty("upload")
  })

  it("returns a lesson's upload with the bytes received so far", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await db.insert(videoUpload).values({
      contentType: "video/mp4",
      fileName: "take.mp4",
      id: UPLOAD_ID,
      lastModified: 1,
      lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO,
      multipartId: "multipart",
      objectKey: `uploads/${UPLOAD_ID}/source.mp4`,
      partBytes: VIDEO_UPLOAD.PART.BYTES,
      parts: { "2": "etag" },
      sizeBytes: VIDEO_UPLOAD.PART.BYTES + 7,
    })

    const editor = await executeQuery(courseEditorQuery({ courseId: IDS.COURSE }))

    expect(editor.chapters[1]?.lessons[1]?.upload?.createdAt).toBeInstanceOf(Date)
    expect(editor.chapters[1]?.lessons[1]?.upload).toMatchObject({
      failure: null,
      fileName: "take.mp4",
      id: UPLOAD_ID,
      sizeBytes: VIDEO_UPLOAD.PART.BYTES + 7,
      status: VIDEO_UPLOAD.STATUS.UPLOADING,
      uploadedBytes: 7,
    })
  })

  it("returns each lesson's text, key moments and materials for editing", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const description = { [I18N.SUPPORTED_LOCALE.EN_US]: "Read the code.", [I18N.SUPPORTED_LOCALE.PL_PL]: "Przeczytaj kod." }
    const keyMoments = [{ label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Start" }, seconds: 3 }]
    const fileId = "01960000-0000-7000-8000-00000000d001"
    await db.update(lesson).set({ description, keyMoments }).where(eq(lesson.id, LESSON_IDS.PAID))
    await db.insert(lessonAttachment).values([
      {
        id: "01960000-0000-7000-8000-00000000d101",
        kind: LESSON_ATTACHMENT.KIND.LINK,
        lessonId: LESSON_IDS.PAID,
        position: 2,
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Docs" },
        url: ROUTES.DOCS.INDEX,
      },
      {
        contentType: LESSON_ATTACHMENT.FILE_TYPES.zip,
        id: fileId,
        kind: LESSON_ATTACHMENT.KIND.FILE,
        lessonId: LESSON_IDS.PAID,
        objectKey: attachmentObjectKey({ attachmentId: fileId, fileName: "starter.zip" }),
        position: 1,
        sizeBytes: 2048,
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Starter" },
      },
    ])

    const editor = await executeQuery(courseEditorQuery({ courseId: IDS.COURSE }))

    expect(editor.chapters[1]?.lessons[0]).toMatchObject({
      attachments: [
        { fileName: "starter.zip", id: fileId, kind: LESSON_ATTACHMENT.KIND.FILE, lessonId: LESSON_IDS.PAID, position: 1, sizeBytes: 2048 },
        { kind: LESSON_ATTACHMENT.KIND.LINK, position: 2, title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Docs" }, url: ROUTES.DOCS.INDEX },
      ],
      description,
      keyMoments,
    })
    expect(editor.chapters[0]?.lessons[0]?.attachments).toStrictEqual([])
  })

  it("returns an empty curriculum for a course without chapters", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(courseEditorQuery({ courseId: IDS.TUTORIAL }))).resolves.toMatchObject({ chapters: [] })
  })

  it("keeps a chapter that has no lessons yet", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await db.insert(chapter).values({
      courseId: IDS.TUTORIAL,
      id: MISSING_ID,
      position: 1,
      summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Soon." },
      title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Empty" },
    })

    const editor = await executeQuery(courseEditorQuery({ courseId: IDS.TUTORIAL }))

    expect(editor.chapters).toStrictEqual([
      {
        id: MISSING_ID,
        lessons: [],
        position: 1,
        summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Soon." },
        title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Empty" },
      },
    ])
  })

  it("rejects a missing course", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeQuery(courseEditorQuery({ courseId: MISSING_ID }))).rejects.toSatisfy(isNotFound)
  })

  it("is for staff only", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(executeQuery(courseEditorQuery({ courseId: IDS.COURSE }))).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("createCourse", () => {
  it("creates the course after the last one", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const { id } = await executeMutation({ options: createCourseMutation, variables: NEW_COURSE })

    const [row] = await db.select().from(course).where(eq(course.id, id))

    expect(row).toMatchObject({ ...NEW_COURSE, position: 3 })
  })

  it("refuses a slug another course uses", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: createCourseMutation, variables: { ...NEW_COURSE, slug: "the-walkthrough" } })).rejects.toThrow(
      ERROR_CODES.CONFLICT.code,
    )
  })

  it.each([
    { input: { ...NEW_COURSE, slug: "Not a slug" }, name: "an invalid slug" },
    { input: { ...NEW_COURSE, outcomes: { [I18N.SUPPORTED_LOCALE.EN_US]: [" "] } }, name: "an empty outcome" },
    { input: { ...NEW_COURSE, title: { [I18N.SUPPORTED_LOCALE.PL_PL]: "Tylko po polsku" } }, name: "a title without English" },
  ])("rejects $name", async ({ input }) => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: createCourseMutation, variables: input })).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
    await expect(db.select().from(course)).resolves.toHaveLength(3)
  })

  it("is for staff only", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: createCourseMutation, variables: NEW_COURSE })).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("updateCourse", () => {
  it("saves the details and returns the saved course", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const saved = await executeMutation({ options: updateCourseMutation, variables: { ...NEW_COURSE, courseId: IDS.TUTORIAL } })

    const [row] = await db.select().from(course).where(eq(course.id, IDS.TUTORIAL))

    expect(row).toMatchObject({ ...NEW_COURSE, position: 2 })
    expect(saved).toStrictEqual(row)
  })

  it("refuses a slug another course uses and a missing course", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(
      executeMutation({ options: updateCourseMutation, variables: { ...NEW_COURSE, courseId: IDS.TUTORIAL, slug: "the-walkthrough" } }),
    ).rejects.toThrow(ERROR_CODES.CONFLICT.code)
    await expect(executeMutation({ options: updateCourseMutation, variables: { ...NEW_COURSE, courseId: MISSING_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })
})

describe("deleteCourses", () => {
  it("removes each course, its curriculum and its progress but keeps the videos", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await recordProgress({ lessonId: LESSON_IDS.PAID, positionMs: 1000, userId: USERS.ENTITLED })

    await expect(
      executeMutation({ options: deleteCoursesMutation, variables: { courseIds: [IDS.COURSE, IDS.TUTORIAL, MISSING_ID] } }),
    ).resolves.toStrictEqual({
      ids: [IDS.COURSE, IDS.TUTORIAL],
    })

    await expect(courseOrder()).resolves.toStrictEqual([IDS.DRAFT_COURSE])
    await expect(db.select().from(chapter)).resolves.toHaveLength(0)
    await expect(db.select().from(lesson)).resolves.toHaveLength(0)
    await expect(db.select().from(lessonProgress)).resolves.toHaveLength(0)
    await expect(db.select().from(video)).resolves.toHaveLength(2)
  })

  it("rejects a list without a course it can find, and an empty list", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: deleteCoursesMutation, variables: { courseIds: [MISSING_ID] } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
    await expect(executeMutation({ options: deleteCoursesMutation, variables: { courseIds: [] } })).rejects.toThrow(
      ERROR_CODES.VALIDATION_ERROR.code,
    )
  })

  it("is for staff only", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: deleteCoursesMutation, variables: { courseIds: [IDS.COURSE] } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
  })
})

describe("moveCourse", () => {
  it("moves the course up or down by any number of places in the catalogue order", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await executeMutation({ options: moveCourseMutation, variables: { courseId: IDS.TUTORIAL, offset: -2 } })

    await expect(courseOrder()).resolves.toStrictEqual([IDS.TUTORIAL, IDS.DRAFT_COURSE, IDS.COURSE])

    await executeMutation({ options: moveCourseMutation, variables: { courseId: IDS.TUTORIAL, offset: 1 } })

    await expect(courseOrder()).resolves.toStrictEqual([IDS.DRAFT_COURSE, IDS.TUTORIAL, IDS.COURSE])
  })

  it("keeps a move past either end at that end, and leaves a course that moves by nothing alone", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await executeMutation({ options: moveCourseMutation, variables: { courseId: IDS.DRAFT_COURSE, offset: 40 } })

    await expect(courseOrder()).resolves.toStrictEqual([IDS.COURSE, IDS.TUTORIAL, IDS.DRAFT_COURSE])

    await executeMutation({ options: moveCourseMutation, variables: { courseId: IDS.DRAFT_COURSE, offset: 0 } })

    await expect(courseOrder()).resolves.toStrictEqual([IDS.COURSE, IDS.TUTORIAL, IDS.DRAFT_COURSE])

    await executeMutation({ options: moveCourseMutation, variables: { courseId: IDS.TUTORIAL, offset: -40 } })

    await expect(courseOrder()).resolves.toStrictEqual([IDS.TUTORIAL, IDS.COURSE, IDS.DRAFT_COURSE])
  })

  it("moves the course from where it is now, whatever was deleted since the admin loaded the list", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await executeMutation({ options: deleteCoursesMutation, variables: { courseIds: [IDS.DRAFT_COURSE] } })
    await executeMutation({ options: moveCourseMutation, variables: { courseId: IDS.TUTORIAL, offset: -1 } })

    await expect(courseOrder()).resolves.toStrictEqual([IDS.TUTORIAL, IDS.COURSE])
  })

  it("keeps the day every course was last updated, the moved one's too", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const updatedAt = new Date("2026-11-01T12:00:00Z")
    await db.update(course).set({ updatedAt })

    await executeMutation({ options: moveCourseMutation, variables: { courseId: IDS.TUTORIAL, offset: -2 } })

    await expect(courseOrder()).resolves.toStrictEqual([IDS.TUTORIAL, IDS.DRAFT_COURSE, IDS.COURSE])
    await expect(db.selectDistinct({ updatedAt: course.updatedAt }).from(course)).resolves.toStrictEqual([{ updatedAt }])
  })

  it("rejects a missing course and an offset that is not a whole number", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: moveCourseMutation, variables: { courseId: MISSING_ID, offset: -1 } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
    await expect(executeMutation({ options: moveCourseMutation, variables: { courseId: IDS.COURSE, offset: 0.5 } })).rejects.toThrow(
      ERROR_CODES.VALIDATION_ERROR.code,
    )
  })

  it("is for staff only", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: moveCourseMutation, variables: { courseId: IDS.COURSE, offset: 1 } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
  })
})

const editorQuery = courseEditorQuery({ courseId: IDS.COURSE })

const loadedWith = async (status: (typeof VIDEO_UPLOAD.STATUSES)[number]): Promise<QueryClient> => {
  await db.delete(videoUpload)
  await db.insert(videoUpload).values({
    contentType: "video/mp4",
    fileName: "take.mp4",
    id: UPLOAD_ID,
    lastModified: 1,
    lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO,
    multipartId: "multipart",
    objectKey: `uploads/${UPLOAD_ID}/source.mp4`,
    partBytes: VIDEO_UPLOAD.PART.BYTES,
    sizeBytes: 1,
    status,
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  await queryClient.query(editorQuery)

  return queryClient
}

const pollingOf = (queryClient: QueryClient) => {
  const query = new QueryObserver(queryClient, editorQuery).getCurrentQuery()

  const { refetchInterval } = editorQuery
  assert(typeof refetchInterval === "function", "courseEditorQuery polls with a function of the query")

  return refetchInterval(query)
}

describe(courseEditorQuery, () => {
  it("polls the editor while an upload waits for the encoder or is being encoded, and only then", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    expect(pollingOf(await loadedWith(VIDEO_UPLOAD.STATUS.QUEUED))).toBe(VIDEO_UPLOAD.POLL_MS)
    expect(pollingOf(await loadedWith(VIDEO_UPLOAD.STATUS.ENCODING))).toBe(VIDEO_UPLOAD.POLL_MS)
    expect(pollingOf(await loadedWith(VIDEO_UPLOAD.STATUS.FAILED))).toBe(false)
    expect(pollingOf(new QueryClient())).toBe(false)
  })
})
