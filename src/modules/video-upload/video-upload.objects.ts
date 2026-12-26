import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { type SQL, eq } from "drizzle-orm"

import { deleteObjectsOfDeletedRows } from "~/src/integrations/cloudflare-r2/r2.utils"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { lesson } from "~/src/modules/lesson/lesson.schema"
import { VIDEO_UPLOAD_STATUS } from "~/src/modules/video-upload/video-upload.constants"
import { videoUpload } from "~/src/modules/video-upload/video-upload.schema"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

type UploadObject = Pick<VideoUpload["select"], "multipartId" | "objectKey" | "status">

export const uploadObjects = (lessons: SQL): Promise<UploadObject[]> =>
  db
    .select({ multipartId: videoUpload.multipartId, objectKey: videoUpload.objectKey, status: videoUpload.status })
    .from(videoUpload)
    .innerJoin(lesson, eq(lesson.id, videoUpload.lessonId))
    .where(lessons)

const abortMultipart = async ({ multipartId, objectKey }: UploadObject): Promise<void> => {
  const aborted = await attemptAsync(() => env.MEDIA.resumeMultipartUpload(objectKey, multipartId).abort())

  if (aborted.ok) {
    return
  }

  logger.error({ details: { objectKey }, error: aborted.error, event: LOG_EVENT.VIDEO_UPLOAD.ABORT })
}

export const removeUploadObjects = async (uploads: readonly UploadObject[]): Promise<void> => {
  await Promise.all(uploads.filter(({ status }) => status === VIDEO_UPLOAD_STATUS.UPLOADING).map((upload) => abortMultipart(upload)))
  await deleteObjectsOfDeletedRows({ bucket: env.MEDIA, keys: uploads.map(({ objectKey }) => objectKey) })
}
