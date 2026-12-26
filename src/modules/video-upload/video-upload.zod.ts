import * as zod from "zod"

import { MIN_FIELD_LENGTH } from "~/src/modules/_core/constants/zod-fields"
import { idField } from "~/src/modules/_core/utils/zod-fields"
import { attachmentFileName } from "~/src/modules/lesson-attachment/lesson-attachment.files"
import {
  VIDEO_UPLOAD_FORMATS,
  VIDEO_UPLOAD_MAX_BYTES,
  VIDEO_UPLOAD_MAX_PARTS,
  VIDEO_UPLOAD_PART_BYTES,
} from "~/src/modules/video-upload/video-upload.constants"
import { partEntries } from "~/src/modules/video-upload/video-upload.files"

import { formatOfFile } from "~/src/lib/files/file-format"

const uploadIdInput = zod.object({
  uploadId: idField,
})

const videoFileName = zod
  .string()
  .trim()
  .min(MIN_FIELD_LENGTH, { error: "fileRequired" })
  .transform((name, context) => {
    const format = formatOfFile({ formats: VIDEO_UPLOAD_FORMATS, name })
    if (format) {
      return { ...format, fileName: attachmentFileName(name) }
    }

    context.addIssue({ code: "custom", input: name, message: "videoTypeUnsupported" })

    return zod.NEVER
  })

const startVideoUpload = zod.object({
  fileName: videoFileName,
  lastModified: zod.int().nonnegative(),
  lessonId: idField,
  sizeBytes: zod.int().min(MIN_FIELD_LENGTH, { error: "fileRequired" }).max(VIDEO_UPLOAD_MAX_BYTES, { error: "videoTooLarge" }),
})

const videoPart = zod.object({
  part: zod.file().min(MIN_FIELD_LENGTH).max(VIDEO_UPLOAD_PART_BYTES),
  partNumber: zod.coerce.number().int().min(MIN_FIELD_LENGTH).max(VIDEO_UPLOAD_MAX_PARTS),
  uploadId: idField,
})

const uploadVideoPart = zod.instanceof(FormData).transform((form) => videoPart.parse(partEntries(form)))

const completeVideoUpload = uploadIdInput

const uploadedParts = zod.array(zod.object({ etag: zod.string(), partNumber: zod.int() }))

const cancelVideoUpload = uploadIdInput

const retryVideoUpload = uploadIdInput

export const videoUploadZodSchemas = {
  cancelVideoUpload,
  completeVideoUpload,
  retryVideoUpload,
  startVideoUpload,
  uploadVideoPart,
  uploadedParts,
}
