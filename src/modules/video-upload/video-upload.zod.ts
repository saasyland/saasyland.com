import * as zod from "zod"

import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import type { ColumnFields } from "~/src/modules/_core/types/column-fields"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { attachmentFileName } from "~/src/modules/lesson-attachment/lesson-attachment.utils"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import type { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import { partEntries } from "~/src/modules/video-upload/video-upload.utils"

import { formatOfFile } from "~/src/lib/files/file-format"

const uploadIdInput = zod.object({
  uploadId: fieldsZodSchemas.id,
})

const videoFileName = zod
  .string()
  .trim()
  .min(ZOD_FIELDS.MIN_LENGTH, { error: "fileRequired" })
  .transform((name, context) => {
    const format = formatOfFile({ formats: VIDEO_UPLOAD.FORMATS, name })
    if (format) {
      return { ...format, fileName: attachmentFileName(name) }
    }

    context.addIssue({ code: "custom", input: name, message: "videoTypeUnsupported" })

    return zod.NEVER
  })

const videoFile = zod.object({
  fileName: videoFileName,
  sizeBytes: zod
    .int()
    .min(ZOD_FIELDS.MIN_LENGTH, { error: "fileRequired" })
    .max(VIDEO_UPLOAD.MAX_GIGABYTES * FILE_SIZE.BYTES_PER_GIGABYTE, { error: "videoTooLarge" }),
})

const startVideoUpload = videoFile.extend({
  lastModified: zod.int().nonnegative(),
  lessonId: fieldsZodSchemas.id,
} satisfies ColumnFields<typeof videoUpload>)

const videoPart = zod.object({
  part: zod.file().min(ZOD_FIELDS.MIN_LENGTH).max(VIDEO_UPLOAD.PART.BYTES),
  partNumber: zod.coerce
    .number()
    .int()
    .min(ZOD_FIELDS.MIN_LENGTH)
    .max((VIDEO_UPLOAD.MAX_GIGABYTES * FILE_SIZE.BYTES_PER_GIGABYTE) / VIDEO_UPLOAD.PART.BYTES),
  uploadId: fieldsZodSchemas.id,
})

const uploadVideoPart = zod.instanceof(FormData).transform((form) => videoPart.parse(partEntries(form)))

const uploadedParts = zod.array(zod.object({ etag: zod.string(), partNumber: zod.int() }))

export const videoUploadZodSchemas = {
  startVideoUpload,
  uploadIdInput,
  uploadVideoPart,
  uploadedParts,
  videoFile,
}
