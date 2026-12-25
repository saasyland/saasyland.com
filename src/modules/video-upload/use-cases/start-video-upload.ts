import { env } from "cloudflare:workers"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { authorized, withRateLimit } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { saveUnique } from "~/src/integrations/drizzle-orm/drizzle.errors"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { SECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import { AppError } from "~/src/modules/_core/utils/errors"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { LESSON_FORMAT } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import {
  VIDEO_UPLOADS_PER_MINUTE,
  VIDEO_UPLOAD_MUTATION_KEYS,
  VIDEO_UPLOAD_PART_BYTES,
  VIDEO_UPLOAD_STATUS,
} from "~/src/modules/video-upload/video-upload.constants"
import { videoUploadObjectKey } from "~/src/modules/video-upload/video-upload.files"
import { removeUploadObjects } from "~/src/modules/video-upload/video-upload.objects"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"
import { videoUploadZodSchemas } from "~/src/modules/video-upload/video-upload.zod"

const START_RATE_LIMIT = { max: VIDEO_UPLOADS_PER_MINUTE, window: SECONDS_PER_MINUTE } as const

const uploadedParts = (parts: VideoUpload["select"]["parts"]): number[] => Object.keys(parts).map(Number)

const isSameFile = ({
  file,
  upload,
}: {
  readonly file: Pick<VideoUpload["select"], "fileName" | "lastModified" | "sizeBytes">
  readonly upload: VideoUpload["select"]
}): boolean =>
  upload.status === VIDEO_UPLOAD_STATUS.UPLOADING &&
  upload.fileName === file.fileName &&
  upload.sizeBytes === file.sizeBytes &&
  upload.lastModified === file.lastModified

export const startVideoUpload = createServerFn({ method: "POST" })
  .middleware([withRateLimit({ ...START_RATE_LIMIT, kind: "start-video-upload" }), authorized({ course: ["update"] })])
  .validator((input: VideoUpload["startVideoUpload"]) => videoUploadZodSchemas.startVideoUpload.parse(input))
  .handler(
    async ({
      data: {
        fileName: { contentType, extension, fileName },
        lastModified,
        lessonId,
        sizeBytes,
      },
    }) => {
      const owner = foundRow(await db.select({ format: lesson.format }).from(lesson).where(eq(lesson.id, lessonId)).limit(1))

      if (owner.format === LESSON_FORMAT.VIDEO) {
        const [existing] = await db.select().from(videoUpload).where(eq(videoUpload.lessonId, lessonId)).limit(1)
        const file = { fileName, lastModified, sizeBytes }

        if (existing) {
          if (isSameFile({ file, upload: existing })) {
            return { partBytes: existing.partBytes, parts: uploadedParts(existing.parts), uploadId: existing.id }
          }

          await db.delete(videoUpload).where(eq(videoUpload.id, existing.id))
          await removeUploadObjects([existing])
        }

        const id = v7()
        const objectKey = videoUploadObjectKey({ extension, uploadId: id })
        const multipart = await env.MEDIA.createMultipartUpload(objectKey, { httpMetadata: { contentType } })

        await saveUnique(() =>
          db.insert(videoUpload).values({
            ...file,
            contentType,
            id,
            lessonId,
            multipartId: multipart.uploadId,
            objectKey,
            partBytes: VIDEO_UPLOAD_PART_BYTES,
          }),
        )

        return { partBytes: VIDEO_UPLOAD_PART_BYTES, parts: [], uploadId: id }
      }

      throw new AppError(ERROR_CODES.CONFLICT)
    },
  )

export const startVideoUploadMutation = mutationOptions({
  mutationFn: (data: VideoUpload["startVideoUpload"]) => startVideoUpload({ data }),
  mutationKey: VIDEO_UPLOAD_MUTATION_KEYS.START,
})
