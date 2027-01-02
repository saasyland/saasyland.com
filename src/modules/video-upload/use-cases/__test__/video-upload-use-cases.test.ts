import { env } from "cloudflare:workers"

import { eq } from "drizzle-orm"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { deleteChapterMutation } from "~/src/modules/chapter/use-cases/delete-chapter"
import { IDS, LESSON_IDS, USERS, makeTextLesson, seedCatalogue } from "~/src/modules/course/__test__/fixtures/catalogue"
import { deleteCoursesMutation } from "~/src/modules/course/use-cases/delete-courses"
import { deleteLessonMutation } from "~/src/modules/lesson/use-cases/delete-lesson"
import { cancelVideoUploadMutation } from "~/src/modules/video-upload/use-cases/cancel-video-upload"
import { completeVideoUploadMutation } from "~/src/modules/video-upload/use-cases/complete-video-upload"
import { retryVideoUploadMutation } from "~/src/modules/video-upload/use-cases/retry-video-upload"
import { startVideoUploadMutation } from "~/src/modules/video-upload/use-cases/start-video-upload"
import { uploadVideoPartMutation } from "~/src/modules/video-upload/use-cases/upload-video-part"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"
import { partFormData, videoUploadObjectKey } from "~/src/modules/video-upload/video-upload.utils"

import { watchStatements } from "~/src/lib/testing/lib/d1"
import { present } from "~/src/lib/testing/lib/present"
import { executeMutation } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const MISSING_ID = "01960000-0000-7000-8000-00000000dead"
const LAST_MODIFIED = 1_763_856_000_000
const TAIL_BYTES = 3
const SIZE_BYTES = VIDEO_UPLOAD.PART.BYTES + TAIL_BYTES

const start = (overrides: Partial<VideoUpload["startVideoUpload"]> = {}) =>
  executeMutation({
    options: startVideoUploadMutation,
    variables: {
      fileName: "Lesson take 1.MP4",
      lastModified: LAST_MODIFIED,
      lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO,
      sizeBytes: SIZE_BYTES,
      ...overrides,
    },
  })

const sendPart = ({ bytes, partNumber, uploadId }: { readonly bytes: number; readonly partNumber: number; readonly uploadId: string }) => {
  const part = new Blob([new Uint8Array(bytes).fill(partNumber)])

  return executeMutation({ options: uploadVideoPartMutation, variables: partFormData({ part, partNumber, uploadId }) })
}

const uploadRow = async (uploadId: string) => {
  const [row] = await db.select().from(videoUpload).where(eq(videoUpload.id, uploadId))

  return row
}

const uploadWhole = async (): Promise<string> => {
  const { uploadId } = await start()
  await sendPart({ bytes: VIDEO_UPLOAD.PART.BYTES, partNumber: 1, uploadId })
  await sendPart({ bytes: TAIL_BYTES, partNumber: 2, uploadId })
  await executeMutation({ options: completeVideoUploadMutation, variables: { uploadId } })

  return uploadId
}

const sourceKey = (uploadId: string): string => videoUploadObjectKey({ extension: "mp4", uploadId })

beforeEach(async () => {
  await seedCatalogue()
  await db.delete(videoUpload)
})

describe("startVideoUpload", () => {
  it("opens a multipart upload in R2 for the lesson and records the file it expects", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const started = await start()

    expect(started).toMatchObject({ partBytes: VIDEO_UPLOAD.PART.BYTES, parts: [] })
    await expect(uploadRow(started.uploadId)).resolves.toMatchObject({
      contentType: "video/mp4",
      failure: null,
      fileName: "Lesson-take-1.MP4",
      lastModified: LAST_MODIFIED,
      lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO,
      objectKey: sourceKey(started.uploadId),
      parts: {},
      sizeBytes: SIZE_BYTES,
      status: VIDEO_UPLOAD.STATUS.UPLOADING,
    })
  })

  it("resumes the upload of the same file with the parts already stored", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const { uploadId } = await start()
    await sendPart({ bytes: TAIL_BYTES, partNumber: 2, uploadId })

    await expect(start()).resolves.toStrictEqual({ partBytes: VIDEO_UPLOAD.PART.BYTES, parts: [2], uploadId })
  })

  it("replaces an unfinished upload of another file and aborts its parts", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const first = await start()

    const second = await start({ lastModified: LAST_MODIFIED + 1 })

    expect(second.uploadId).not.toBe(first.uploadId)
    await expect(uploadRow(first.uploadId)).resolves.toBeUndefined()
    await expect(sendPart({ bytes: VIDEO_UPLOAD.PART.BYTES, partNumber: 1, uploadId: first.uploadId })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })

  it("replaces an upload waiting for the encoder and deletes its source", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const uploadId = await uploadWhole()

    await expect(env.MEDIA.head(sourceKey(uploadId))).resolves.not.toBeNull()

    await start()

    await expect(uploadRow(uploadId)).resolves.toBeUndefined()
    await expect(env.MEDIA.head(sourceKey(uploadId))).resolves.toBeNull()
  })

  it("refuses a lesson without a video", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await makeTextLesson(LESSON_IDS.PAID_WITHOUT_VIDEO)

    await expect(start()).rejects.toThrow(ERROR_CODES.CONFLICT.code)
  })

  it.each([
    { input: { fileName: "notes.pdf" }, name: "a file that is not a recording" },
    { input: { sizeBytes: VIDEO_UPLOAD.MAX_GIGABYTES * FILE_SIZE.BYTES_PER_GIGABYTE + 1 }, name: "a recording over the size limit" },
    { input: { fileName: " " }, name: "a file without a name" },
  ])("refuses $name", async ({ input }) => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(start(input)).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
  })

  it("counts the call, looks for the lesson and its upload in one batch, and opens nothing for a missing lesson", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const open = vi.spyOn(env.MEDIA, "createMultipartUpload")
    const sent = watchStatements()

    await expect(start({ lessonId: MISSING_ID })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
    expect(sent()).toStrictEqual({ alone: 0, batches: [expect.any(Number), 2] })
    expect(open).not.toHaveBeenCalled()
  })

  it("limits how often one address starts an upload", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    await Array.fromAsync({ length: VIDEO_UPLOAD.RATE_LIMIT.max }, () => start())

    await expect(start()).rejects.toThrow(ERROR_CODES.TOO_MANY_REQUESTS.code)
  })

  it("requires the course update permission", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(start()).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("uploadVideoPart", () => {
  it("stores each part in R2 and records its etag", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const { uploadId } = await start()

    await expect(sendPart({ bytes: VIDEO_UPLOAD.PART.BYTES, partNumber: 1, uploadId })).resolves.toStrictEqual({ partNumber: 1 })

    const row = await uploadRow(uploadId)

    expect(Object.keys(present(row?.parts))).toStrictEqual(["1"])
  })

  it.each([
    { bytes: TAIL_BYTES, name: "a part past the end of the file", partNumber: 3 },
    { bytes: TAIL_BYTES, name: "a middle part of the wrong size", partNumber: 1 },
    { bytes: TAIL_BYTES + 1, name: "a last part of the wrong size", partNumber: 2 },
  ])("refuses $name", async ({ bytes, partNumber }) => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const { uploadId } = await start()

    await expect(sendPart({ bytes, partNumber, uploadId })).rejects.toThrow(ERROR_CODES.VALIDATION_ERROR.code)
    await expect(uploadRow(uploadId)).resolves.toMatchObject({ parts: {} })
  })

  it("refuses a part for an upload that is no longer receiving parts", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const uploadId = await uploadWhole()

    await expect(sendPart({ bytes: TAIL_BYTES, partNumber: 2, uploadId })).rejects.toThrow(ERROR_CODES.NOT_FOUND.code)
  })

  it("requires the course update permission", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.CUSTOMER })

    await expect(sendPart({ bytes: TAIL_BYTES, partNumber: 1, uploadId: MISSING_ID })).rejects.toThrow(ERROR_CODES.FORBIDDEN.code)
  })
})

describe("completeVideoUpload", () => {
  it("joins the parts into the source and queues it for the encoder", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    const uploadId = await uploadWhole()

    await expect(uploadRow(uploadId)).resolves.toMatchObject({ status: VIDEO_UPLOAD.STATUS.QUEUED })
    await expect(env.MEDIA.head(sourceKey(uploadId))).resolves.toMatchObject({ size: SIZE_BYTES })
  })

  it("refuses an upload that misses a part", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const { uploadId } = await start()
    await sendPart({ bytes: VIDEO_UPLOAD.PART.BYTES, partNumber: 1, uploadId })

    await expect(executeMutation({ options: completeVideoUploadMutation, variables: { uploadId } })).rejects.toThrow(
      ERROR_CODES.VALIDATION_ERROR.code,
    )
    await expect(uploadRow(uploadId)).resolves.toMatchObject({ status: VIDEO_UPLOAD.STATUS.UPLOADING })
  })

  it("rejects a missing upload", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: completeVideoUploadMutation, variables: { uploadId: MISSING_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })
})

describe("cancelVideoUpload", () => {
  it("aborts an unfinished upload and forgets it", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const { uploadId } = await start()
    const row = await uploadRow(uploadId)

    await expect(executeMutation({ options: cancelVideoUploadMutation, variables: { uploadId } })).resolves.toStrictEqual({ uploadId })

    await expect(uploadRow(uploadId)).resolves.toBeUndefined()
    await expect(env.MEDIA.resumeMultipartUpload(sourceKey(uploadId), present(row?.multipartId)).uploadPart(1, "take")).rejects.toThrow(
      "NoSuchUpload",
    )
  })

  it("deletes the source of an upload waiting for the encoder", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const uploadId = await uploadWhole()

    await executeMutation({ options: cancelVideoUploadMutation, variables: { uploadId } })

    await expect(env.MEDIA.head(sourceKey(uploadId))).resolves.toBeNull()
  })

  it("forgets an upload whose parts R2 already discarded", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const consoleError = vi.spyOn(console, "error").mockReturnValue()
    const { uploadId } = await start()
    const row = await uploadRow(uploadId)
    await env.MEDIA.resumeMultipartUpload(sourceKey(uploadId), present(row?.multipartId)).abort()

    await executeMutation({ options: cancelVideoUploadMutation, variables: { uploadId } })

    await expect(uploadRow(uploadId)).resolves.toBeUndefined()
    expect(consoleError).toHaveBeenCalledExactlyOnceWith(
      { event: LOG_EVENT.VIDEO_UPLOAD.ABORT, objectKey: sourceKey(uploadId) },
      expect.any(Error),
    )
  })

  it("rejects a missing upload", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })

    await expect(executeMutation({ options: cancelVideoUploadMutation, variables: { uploadId: MISSING_ID } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })
})

describe("retryVideoUpload", () => {
  it("queues a failed upload for the encoder again", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const uploadId = await uploadWhole()
    await db
      .update(videoUpload)
      .set({ failure: VIDEO_UPLOAD.FAILURE.ENCODING, status: VIDEO_UPLOAD.STATUS.FAILED })
      .where(eq(videoUpload.id, uploadId))

    await expect(executeMutation({ options: retryVideoUploadMutation, variables: { uploadId } })).resolves.toStrictEqual({ uploadId })

    await expect(uploadRow(uploadId)).resolves.toMatchObject({ failure: null, status: VIDEO_UPLOAD.STATUS.QUEUED })
  })

  it("rejects an upload that has not failed", async () => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const uploadId = await uploadWhole()

    await expect(executeMutation({ options: retryVideoUploadMutation, variables: { uploadId } })).rejects.toThrow(
      ERROR_CODES.NOT_FOUND.code,
    )
  })
})

describe("deleting what an upload belongs to", () => {
  it.each([
    {
      name: "its lesson",
      remove: () => executeMutation({ options: deleteLessonMutation, variables: { lessonId: LESSON_IDS.PAID_WITHOUT_VIDEO } }),
    },
    { name: "its chapter", remove: () => executeMutation({ options: deleteChapterMutation, variables: { chapterId: IDS.CHAPTER_TWO } }) },
    { name: "its course", remove: () => executeMutation({ options: deleteCoursesMutation, variables: { courseIds: [IDS.COURSE] } }) },
  ])("removes the upload and its source with $name", async ({ remove }) => {
    signInAs({ id: USERS.VISITOR, role: AUTH.ROLE.ADMIN })
    const uploadId = await uploadWhole()

    await remove()

    await expect(uploadRow(uploadId)).resolves.toBeUndefined()
    await expect(env.MEDIA.head(sourceKey(uploadId))).resolves.toBeNull()
  })
})
