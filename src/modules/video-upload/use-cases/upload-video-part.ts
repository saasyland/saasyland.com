import { env } from "cloudflare:workers"

import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq, sql } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { AppError } from "~/src/modules/_core/utils/errors"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"
import { uploadPartCount, uploadPartLength } from "~/src/modules/video-upload/video-upload.utils"
import { videoUploadZodSchemas } from "~/src/modules/video-upload/video-upload.zod"

const jsonPartPath = (partNumber: number): string => `$."${partNumber}"`

export const uploadVideoPart = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: VideoUpload["uploadVideoPart"]) => videoUploadZodSchemas.uploadVideoPart.parse(input))
  .handler(async ({ data: { part, partNumber, uploadId } }) => {
    const uploading = and(eq(videoUpload.id, uploadId), eq(videoUpload.status, VIDEO_UPLOAD.STATUS.UPLOADING))
    const upload = foundRow(await db.select().from(videoUpload).where(uploading).limit(1))

    const isInPlan = partNumber <= uploadPartCount(upload)
    if (isInPlan && part.size === uploadPartLength({ ...upload, partNumber })) {
      const uploaded = await env.MEDIA.resumeMultipartUpload(upload.objectKey, upload.multipartId).uploadPart(partNumber, part)
      await db
        .update(videoUpload)
        .set({ parts: sql`json_set(${videoUpload.parts}, ${jsonPartPath(partNumber)}, ${uploaded.etag})` })
        .where(uploading)

      return { partNumber }
    }

    throw new AppError(ERROR_CODES.VALIDATION_ERROR)
  })

export const uploadVideoPartMutation = mutationOptions({
  mutationFn: (data: VideoUpload["uploadVideoPart"]) => uploadVideoPart({ data }),
  mutationKey: VIDEO_UPLOAD.MUTATION_KEYS.UPLOAD_PART,
})
