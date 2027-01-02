import { env } from "cloudflare:workers"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"
import { v7 } from "uuid"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { saveUnique } from "~/src/integrations/drizzle-orm/drizzle.errors"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { withRateLimit } from "~/src/modules/rate-limit/rate-limit.middleware"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import { removeUploadObjects } from "~/src/modules/video-upload/video-upload.server"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"
import { videoUploadObjectKey } from "~/src/modules/video-upload/video-upload.utils"
import { videoUploadZodSchemas } from "~/src/modules/video-upload/video-upload.zod"

const uploadedParts = (parts: VideoUpload["select"]["parts"]): number[] => Object.keys(parts).map(Number)

const isSameFile = ({
  file,
  upload,
}: {
  readonly file: Pick<VideoUpload["select"], "fileName" | "lastModified" | "sizeBytes">
  readonly upload: VideoUpload["select"]
}): boolean =>
  upload.status === VIDEO_UPLOAD.STATUS.UPLOADING &&
  upload.fileName === file.fileName &&
  upload.sizeBytes === file.sizeBytes &&
  upload.lastModified === file.lastModified

export const startVideoUpload = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([
    withRateLimit({ ...VIDEO_UPLOAD.RATE_LIMIT, mutationKey: VIDEO_UPLOAD.MUTATION_KEYS.START }),
    authorized({ course: ["update"] }),
  ])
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
      const [lessons, [existing]] = await db.batch([
        db.select({ format: lesson.format }).from(lesson).where(eq(lesson.id, lessonId)),
        db.select().from(videoUpload).where(eq(videoUpload.lessonId, lessonId)),
      ])

      if (foundRow(lessons).format !== LESSON.FORMAT.VIDEO) {
        throw new AppError(ERROR_CODES.CONFLICT)
      }

      const file = { fileName, lastModified, sizeBytes }

      if (existing && isSameFile({ file, upload: existing })) {
        return { partBytes: existing.partBytes, parts: uploadedParts(existing.parts), uploadId: existing.id }
      }

      if (existing) {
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
          partBytes: VIDEO_UPLOAD.PART.BYTES,
        }),
      )

      return { partBytes: VIDEO_UPLOAD.PART.BYTES, parts: [], uploadId: id }
    },
  )

export const startVideoUploadMutation = mutationOptions({
  mutationFn: (data: VideoUpload["startVideoUpload"]) => startVideoUpload({ data }),
  mutationKey: VIDEO_UPLOAD.MUTATION_KEYS.START,
})
