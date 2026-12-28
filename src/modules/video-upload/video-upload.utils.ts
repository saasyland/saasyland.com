import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"

import { totalOf } from "~/src/lib/collections/total"

export const videoTitle = (fileName: string): string => {
  const separator = fileName.lastIndexOf(".")

  return separator > 0 ? fileName.slice(0, separator) : fileName
}

export const videoUploadObjectKey = ({
  extension,
  uploadId,
}: {
  readonly extension: string
  readonly uploadId: VideoUpload["select"]["id"]
}): string => `${VIDEO_UPLOAD.KEY_PREFIX}/${uploadId}/${VIDEO_UPLOAD.SOURCE_NAME}.${extension}`

export const uploadPartCount = ({ partBytes, sizeBytes }: Pick<VideoUpload["select"], "partBytes" | "sizeBytes">): number =>
  Math.ceil(sizeBytes / partBytes)

export const uploadPartLength = ({
  partBytes,
  partNumber,
  sizeBytes,
}: Pick<VideoUpload["select"], "partBytes" | "sizeBytes"> & { readonly partNumber: number }): number =>
  Math.min(partBytes, sizeBytes - (partNumber - 1) * partBytes)

export const uploadedBytes = ({ partBytes, parts, sizeBytes }: Pick<VideoUpload["select"], "partBytes" | "parts" | "sizeBytes">): number =>
  totalOf({
    rows: Object.keys(parts),
    value: (partNumber) => uploadPartLength({ partBytes, partNumber: Number(partNumber), sizeBytes }),
  })

export const partFormData = ({
  part,
  partNumber,
  uploadId,
}: {
  readonly part: Blob
  readonly partNumber: number
  readonly uploadId: VideoUpload["select"]["id"]
}) => {
  const form = new FormData()
  form.set(VIDEO_UPLOAD.PART.FIELDS.UPLOAD_ID, uploadId)
  form.set(VIDEO_UPLOAD.PART.FIELDS.PART_NUMBER, String(partNumber))
  form.set(VIDEO_UPLOAD.PART.FIELDS.PART, part)

  return form
}

export const partEntries = (form: FormData) => ({
  part: form.get(VIDEO_UPLOAD.PART.FIELDS.PART),
  partNumber: form.get(VIDEO_UPLOAD.PART.FIELDS.PART_NUMBER),
  uploadId: form.get(VIDEO_UPLOAD.PART.FIELDS.UPLOAD_ID),
})
