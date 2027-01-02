import { env } from "cloudflare:workers"

import { asc, eq } from "drizzle-orm"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { IDS, LESSON_IDS, USERS, recordProgress, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { lessonProgress } from "~/src/modules/lesson-progress/lesson-progress.schema"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { createLessonMutation } from "~/src/modules/lesson/use-cases/create-lesson"
import { deleteLessonMutation } from "~/src/modules/lesson/use-cases/delete-lesson"
import { removeLessonVideoMutation } from "~/src/modules/lesson/use-cases/remove-lesson-video"
import { replaceLessonVideoMutation } from "~/src/modules/lesson/use-cases/replace-lesson-video"
import { setLessonFormatMutation } from "~/src/modules/lesson/use-cases/set-lesson-format"
import { updateLessonMutation } from "~/src/modules/lesson/use-cases/update-lesson"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import { VIDEO } from "~/src/modules/video/video.constants"
import { video } from "~/src/modules/video/video.schema"
import { videoDirectory, videoObjectKey } from "~/src/modules/video/video.utils"

import { watchStatements } from "~/src/lib/testing/lib/d1"
import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const MISSING_ID = "01960000-0000-7000-8000-00000000dead"

const EDITABLE = {
  access: LESSON.ACCESS.ACCOUNT,
  slug: "webhooks",
  status: LESSON.STATUS.PUBLISHED,
  summary: { [I18N.SUPPORTED_LOCALE.EN_US]: "Webhooks." },
  title: { [I18N.SUPPORTED_LOCALE.EN_US]: "Webhooks", [I18N.SUPPORTED_LOCALE.PL_PL]: "Webhooki" },
}

const FIELDS = { ...EDITABLE, format: LESSON.FORMAT.VIDEO }

const CONTENT = {
  ...EDITABLE,
  description: {
    [I18N.SUPPORTED_LOCALE.EN_US]: "Run `bun run dev`.\n\nThen open the site.",
    [I18N.SUPPORTED_LOCALE.PL_PL]: "Uruchom `bun run dev`.",
  },
  keyMoments: [
    { at: "1:02:03", label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Deploy", [I18N.SUPPORTED_LOCALE.PL_PL]: "Wdrożenie" } },
    { at: "1:15", label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Install" } },
  ],
}

const UPLOAD_ROW = {
  contentType: "video/mp4",
  fileName: "take.mp4",
  id: "01960000-0000-7000-8000-00000000e001",
  lastModified: 1,
  lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO,
  multipartId: "multipart",
  objectKey: "uploads/01960000-0000-7000-8000-00000000e001/source.mp4",
  partBytes: VIDEO_UPLOAD.PART.BYTES,
  sizeBytes: 1,
}

const lessonRow = async (lessonId: string) => {
  const [row] = await db.select().from(lesson).where(eq(lesson.id, lessonId))

  return row
}

const lessonOrder = async (chapterId: string): Promise<string[]> => {
  const rows = await db.select({ id: lesson.id }).from(lesson).where(eq(lesson.chapterId, chapterId)).orderBy(asc(lesson.position))

  return rows.map(({ id }) => id)
}

beforeEach(async () => {
  await seedCatalogue()
})

describe("createLesson", () => {
  it("adds the lesson at the end of its chapter, in the chapter's course", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const { id } = await executeMutation({ options: createLessonMutation, variables: { ...FIELDS, chapterId: IDS.CHAPTER_ONE } })

    await expect(lessonRow(id)).resolves.toMatchObject({
      ...FIELDS,
      chapterId: IDS.CHAPTER_ONE,
      courseId: IDS.COURSE,
      position: 3,
      videoId: null,
    })
  })

  it("creates a text lesson", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const { id } = await executeMutation({
      options: createLessonMutation,
      variables: { ...FIELDS, chapterId: IDS.CHAPTER_TWO, format: LESSON.FORMAT.TEXT },
    })

    await expect(lessonRow(id)).resolves.toMatchObject({ format: LESSON.FORMAT.TEXT, position: 4, videoId: null })
  })

  it("refuses a slug another lesson of the course uses", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(
      executeMutation({ options: createLessonMutation, variables: { ...FIELDS, chapterId: IDS.CHAPTER_ONE, slug: "billing" } }),
    ).rejects.toThrow(ERROR_CODES.CONFLICT.code)
  })

  it("looks for the chapter and its lessons in one batch, and writes nothing for a missing chapter", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const sent = watchStatements()

    await expect(executeMutation({ options: createLessonMutation, variables: { ...FIELDS, chapterId: MISSING_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
    expect(sent()).toStrictEqual({ alone: 0, batches: [2] })
  })

  it("is for staff only", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: createLessonMutation, variables: { ...FIELDS, chapterId: IDS.CHAPTER_ONE } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
  })
})

describe("updateLesson", () => {
  it("saves the fields, the description and the key moments in time order, and keeps the video", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await executeMutation({ options: updateLessonMutation, variables: { ...CONTENT, lessonId: LESSON_IDS.PAID } })

    await expect(lessonRow(LESSON_IDS.PAID)).resolves.toMatchObject({
      ...FIELDS,
      description: CONTENT.description,
      keyMoments: [
        { label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Install" }, seconds: 75 },
        { label: { [I18N.SUPPORTED_LOCALE.EN_US]: "Deploy", [I18N.SUPPORTED_LOCALE.PL_PL]: "Wdrożenie" }, seconds: 3723 },
      ],
      videoId: IDS.VIDEO,
    })
  })

  it("refuses a slug another lesson of the course uses", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(
      executeMutation({ options: updateLessonMutation, variables: { ...CONTENT, lessonId: LESSON_IDS.PAID, slug: "sessions" } }),
    ).rejects.toThrow(ERROR_CODES.CONFLICT.code)
  })

  it("rejects a missing lesson", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: updateLessonMutation, variables: { ...CONTENT, lessonId: MISSING_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })
})

describe("replaceLessonVideo", () => {
  it("puts another video on the lesson in one step", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await executeMutation({
      options: replaceLessonVideoMutation,
      variables: { lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO, videoId: IDS.SPARE_VIDEO },
    })

    await expect(lessonRow(LESSON_IDS.PAID_WITHOUT_VIDEO)).resolves.toMatchObject({ videoId: IDS.SPARE_VIDEO })

    await executeMutation({
      options: replaceLessonVideoMutation,
      variables: { lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO, videoId: IDS.VIDEO },
    })

    await expect(lessonRow(LESSON_IDS.PAID_WITHOUT_VIDEO)).resolves.toMatchObject({ videoId: IDS.VIDEO })
  })

  it.each([
    { input: { lessonId: LESSON_IDS.PAID, videoId: MISSING_ID }, name: "a missing video" },
    { input: { lessonId: MISSING_ID, videoId: IDS.VIDEO }, name: "a missing lesson" },
  ])("rejects $name", async ({ input }) => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: replaceLessonVideoMutation, variables: input })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    await expect(lessonRow(LESSON_IDS.PAID)).resolves.toMatchObject({ videoId: IDS.VIDEO })
  })

  it("is for staff only", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(
      executeMutation({ options: replaceLessonVideoMutation, variables: { lessonId: LESSON_IDS.PAID, videoId: IDS.VIDEO } }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("setLessonFormat", () => {
  it("makes a lesson without a video a text lesson and back", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(
      executeMutation({
        options: setLessonFormatMutation,
        variables: { format: LESSON.FORMAT.TEXT, lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO },
      }),
    ).resolves.toStrictEqual({ format: LESSON.FORMAT.TEXT, id: LESSON_IDS.PAID_WITHOUT_VIDEO })
    await expect(lessonRow(LESSON_IDS.PAID_WITHOUT_VIDEO)).resolves.toMatchObject({ format: LESSON.FORMAT.TEXT })

    await executeMutation({
      options: setLessonFormatMutation,
      variables: { format: LESSON.FORMAT.VIDEO, lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO },
    })

    await expect(lessonRow(LESSON_IDS.PAID_WITHOUT_VIDEO)).resolves.toMatchObject({ format: LESSON.FORMAT.VIDEO })
  })

  it("refuses to drop the video of a lesson that has one or is uploading one", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await db.insert(videoUpload).values(UPLOAD_ROW)

    await expect(
      executeMutation({ options: setLessonFormatMutation, variables: { format: LESSON.FORMAT.TEXT, lessonId: LESSON_IDS.PAID } }),
    ).rejects.toThrow(ERROR_CODES.CONFLICT.code)
    await expect(
      executeMutation({
        options: setLessonFormatMutation,
        variables: { format: LESSON.FORMAT.TEXT, lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO },
      }),
    ).rejects.toThrow(ERROR_CODES.CONFLICT.code)
    await expect(lessonRow(LESSON_IDS.PAID)).resolves.toMatchObject({ format: LESSON.FORMAT.VIDEO })
  })

  it("rejects a missing lesson", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(
      executeMutation({ options: setLessonFormatMutation, variables: { format: LESSON.FORMAT.VIDEO, lessonId: MISSING_ID } }),
    ).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })

  it("is for staff only", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(
      executeMutation({ options: setLessonFormatMutation, variables: { format: LESSON.FORMAT.TEXT, lessonId: LESSON_IDS.PAID } }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("removeLessonVideo", () => {
  it("takes a shared video off the lesson and keeps it for the others", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: removeLessonVideoMutation, variables: { lessonId: LESSON_IDS.PAID } })).resolves.toStrictEqual({
      deleted: false,
      lessonId: LESSON_IDS.PAID,
    })
    await expect(lessonRow(LESSON_IDS.PAID)).resolves.toMatchObject({ videoId: null })
    await expect(db.select({ id: video.id }).from(video).where(eq(video.id, IDS.VIDEO))).resolves.toHaveLength(1)
  })

  it("deletes a video no other lesson uses, with its files", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await executeMutation({
      options: replaceLessonVideoMutation,
      variables: { lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO, videoId: IDS.SPARE_VIDEO },
    })
    await env.MEDIA.put(videoObjectKey({ file: VIDEO.FILES.MASTER_PLAYLIST, videoId: IDS.SPARE_VIDEO }), "#EXTM3U")
    await env.MEDIA.put(videoObjectKey({ file: VIDEO.FILES.MASTER_PLAYLIST, videoId: IDS.VIDEO }), "#EXTM3U")

    await expect(
      executeMutation({ options: removeLessonVideoMutation, variables: { lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO } }),
    ).resolves.toStrictEqual({
      deleted: true,
      lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO,
    })
    await expect(db.select({ id: video.id }).from(video).where(eq(video.id, IDS.SPARE_VIDEO))).resolves.toHaveLength(0)
    await expect(env.MEDIA.list({ prefix: videoDirectory(IDS.SPARE_VIDEO) })).resolves.toMatchObject({ objects: [] })
    await expect(env.MEDIA.list({ prefix: videoDirectory(IDS.VIDEO) })).resolves.toMatchObject({ objects: [{}] })
  })

  it.each([
    { lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO, name: "a lesson without a video" },
    { lessonId: MISSING_ID, name: "a missing lesson" },
  ])("rejects $name", async ({ lessonId }) => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: removeLessonVideoMutation, variables: { lessonId } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })

  it("needs the video delete permission", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(executeMutation({ options: removeLessonVideoMutation, variables: { lessonId: LESSON_IDS.PAID } })).rejects.toThrow(
      ERROR_CODES.FORBIDDEN.code,
    )
  })
})

describe("deleteLesson", () => {
  it("removes the lesson and the progress in it", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await recordProgress({ lessonId: LESSON_IDS.ACCOUNT, positionMs: 1000, userId: USERS.ENTITLED })

    await executeMutation({ options: deleteLessonMutation, variables: { lessonId: LESSON_IDS.ACCOUNT } })

    await expect(lessonOrder(IDS.CHAPTER_ONE)).resolves.toStrictEqual([LESSON_IDS.PREVIEW])
    await expect(db.select().from(lessonProgress)).resolves.toHaveLength(0)
  })

  it("rejects a missing lesson", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: deleteLessonMutation, variables: { lessonId: MISSING_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })
})
