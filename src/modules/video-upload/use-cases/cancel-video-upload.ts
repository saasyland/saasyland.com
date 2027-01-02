import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { foundRow } from "~/src/modules/_core/utils/rows"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import { removeUploadObjects } from "~/src/modules/video-upload/video-upload.server"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"
import { videoUploadZodSchemas } from "~/src/modules/video-upload/video-upload.zod"

export const cancelVideoUpload = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ course: ["update"] })])
  .validator((input: VideoUpload["uploadIdInput"]) => videoUploadZodSchemas.uploadIdInput.parse(input))
  .handler(async ({ data: { uploadId } }) => {
    const row = foundRow(
      await db.delete(videoUpload).where(eq(videoUpload.id, uploadId)).returning({
        id: videoUpload.id,
        multipartId: videoUpload.multipartId,
        objectKey: videoUpload.objectKey,
        status: videoUpload.status,
      }),
    )

    await removeUploadObjects([row])

    return { uploadId: row.id }
  })

export const cancelVideoUploadMutation = mutationOptions({
  mutationFn: (data: VideoUpload["uploadIdInput"]) => cancelVideoUpload({ data }),
  mutationKey: VIDEO_UPLOAD.MUTATION_KEYS.CANCEL,
})
