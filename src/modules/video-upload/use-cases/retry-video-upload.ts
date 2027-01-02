import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq, sql } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"
import { videoUploadZodSchemas } from "~/src/modules/video-upload/video-upload.zod"

export const retryVideoUpload = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: VideoUpload["uploadIdInput"]) => videoUploadZodSchemas.uploadIdInput.parse(input))
  .handler(async ({ data: { uploadId } }) => {
    const rows = await db
      .update(videoUpload)
      .set({ failure: sql`null`, status: VIDEO_UPLOAD.STATUS.QUEUED })
      .where(and(eq(videoUpload.id, uploadId), eq(videoUpload.status, VIDEO_UPLOAD.STATUS.FAILED)))
      .returning({ id: videoUpload.id })
    const row = foundRow(rows)

    return { uploadId: row.id }
  })

export const retryVideoUploadMutation = mutationOptions({
  mutationFn: (data: VideoUpload["uploadIdInput"]) => retryVideoUpload({ data }),
  mutationKey: VIDEO_UPLOAD.MUTATION_KEYS.RETRY,
})
