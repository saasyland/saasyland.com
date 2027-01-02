import { env } from "cloudflare:workers"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"
import { uploadPartCount } from "~/src/modules/video-upload/video-upload.utils"
import { videoUploadZodSchemas } from "~/src/modules/video-upload/video-upload.zod"

export const completeVideoUpload = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: VideoUpload["uploadIdInput"]) => videoUploadZodSchemas.uploadIdInput.parse(input))
  .handler(async ({ data: { uploadId } }) => {
    const uploading = and(eq(videoUpload.id, uploadId), eq(videoUpload.status, VIDEO_UPLOAD.STATUS.UPLOADING))
    const upload = foundRow(await db.select().from(videoUpload).where(uploading).limit(1))

    const parts = Array.from({ length: uploadPartCount(upload) }, (_, index) => {
      const partNumber = index + VIDEO_UPLOAD.PART.FIRST_NUMBER

      return { etag: upload.parts[String(partNumber)], partNumber }
    })
    const uploaded = videoUploadZodSchemas.uploadedParts.safeParse(parts)

    if (uploaded.success) {
      await env.MEDIA.resumeMultipartUpload(upload.objectKey, upload.multipartId).complete(uploaded.data)
      await db.update(videoUpload).set({ status: VIDEO_UPLOAD.STATUS.QUEUED }).where(uploading)

      return { uploadId }
    }

    throw new AppError(ERROR_CODES.VALIDATION_ERROR)
  })

export const completeVideoUploadMutation = mutationOptions({
  mutationFn: (data: VideoUpload["uploadIdInput"]) => completeVideoUpload({ data }),
  mutationKey: VIDEO_UPLOAD.MUTATION_KEYS.COMPLETE,
})
