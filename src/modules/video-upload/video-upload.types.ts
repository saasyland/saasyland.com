import type * as zod from "zod"

import type { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import type { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import type { videoUploadZodSchemas } from "~/src/modules/video-upload/video-upload.zod"

export interface VideoUpload {
  select: typeof videoUpload.$inferSelect
  insert: typeof videoUpload.$inferInsert
  local: {
    readonly file: File
    readonly uploadId?: VideoUpload["select"]["id"]
    readonly uploadedBytes: number
  } & (
    | { readonly error: Error; readonly phase: typeof VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.FAILED }
    | { readonly phase: typeof VIDEO_UPLOAD.LOCAL_UPLOAD_PHASE.UPLOADING }
  )
  startVideoUpload: zod.input<typeof videoUploadZodSchemas.startVideoUpload>
  uploadedParts: zod.output<typeof videoUploadZodSchemas.uploadedParts>
  uploadIdInput: zod.input<typeof videoUploadZodSchemas.uploadIdInput>
  uploadVideoPart: zod.input<typeof videoUploadZodSchemas.uploadVideoPart>
  videoFile: zod.input<typeof videoUploadZodSchemas.videoFile>
}
