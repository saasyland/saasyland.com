import { mkdtempDisposable } from "node:fs/promises"
import { tmpdir } from "node:os"
import { extname, join } from "node:path"

import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"
import { deleteObject, downloadObject } from "~/src/integrations/cloudflare-r2/r2.objects"
import { bucketName } from "~/src/integrations/cloudflare-workers/workers.config"

import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"
import {
  encodingStatusQuery,
  failEncodingQuery,
  finishEncodingQueries,
  queuedUploadsQuery,
  startEncodingQuery,
} from "~/src/modules/video-upload/video-upload.encoder"
import type { VideoUpload } from "~/src/modules/video-upload/video-upload.types"
import { videoTitle } from "~/src/modules/video-upload/video-upload.utils"
import { VIDEO } from "~/src/modules/video/video.constants"
import {
  UnreadableVideoError,
  encodeRecording,
  encodingSummary,
  planEncoding,
  removeVideoFiles,
  uploadVideoFiles,
} from "~/src/modules/video/video.pipeline"
import type { Video } from "~/src/modules/video/video.types"
import { videoZodSchemas } from "~/src/modules/video/video.zod"

import { attemptAsync } from "~/src/lib/errors/result"
import { scriptArguments } from "~/src/lib/programs/executables"

import { scriptsZodSchemas } from "~/scripts/scripts.zod"
import { APP_SLUG } from "~/src/presentation/branding"

const [environment] = scriptsZodSchemas.environmentArgument.parse(scriptArguments())
const bucket = bucketName({ binding: VIDEO.MEDIA.BINDING, mode: environment })
const database = d1Database(environment)
const uploads = await queuedUploadsQuery(database)

const plannedEncoding = async (input: string): Promise<Video["encodingPlan"]> => {
  const plan = await planEncoding(input)
  console.log(encodingSummary(plan))

  return plan
}

const isStillWanted = async (uploadId: VideoUpload["select"]["id"]): Promise<boolean> => {
  const [upload] = await encodingStatusQuery({ database, uploadId })

  return upload?.status === VIDEO_UPLOAD.STATUS.ENCODING
}

const encodeUpload = async (upload: (typeof uploads)[number]): Promise<void> => {
  await using output = await mkdtempDisposable(join(tmpdir(), `${APP_SLUG}-encode-`))
  const input = join(output.path, `source${extname(upload.objectKey)}`)

  await downloadObject({ bucket, environment, file: input, key: upload.objectKey })
  const { files, media, sizeBytes, source } = await encodeRecording({
    captions: [],
    input,
    output: output.path,
    plan: await plannedEncoding(input),
  })
  await uploadVideoFiles({ bucket, environment, files, media, videoId: upload.id })

  if (await isStillWanted(upload.id)) {
    const row = videoZodSchemas.registerVideo.parse({
      captionLocales: [],
      durationMs: source.durationMs,
      height: source.height,
      id: upload.id,
      sizeBytes,
      title: videoTitle(upload.fileName),
      width: source.width,
    })
    await database.batch(finishEncodingQueries({ database, lessonId: upload.lessonId, row }))
    await deleteObject({ bucket, environment, key: upload.objectKey })
    console.log(`Encoded ${upload.fileName} (${upload.id}): ${files.length} files`)

    return
  }

  console.log(`${upload.fileName} was cancelled or replaced while it was encoding; its files were removed`)
  await removeVideoFiles({ bucket, environment, files, videoId: upload.id })
}

const encode = async (upload: (typeof uploads)[number]): Promise<void> => {
  await startEncodingQuery({ database, uploadId: upload.id })
  const encoded = await attemptAsync(() => encodeUpload(upload))

  if (encoded.ok) {
    return
  }

  const failure = encoded.error instanceof UnreadableVideoError ? VIDEO_UPLOAD.FAILURE.UNREADABLE : VIDEO_UPLOAD.FAILURE.ENCODING
  console.error(`Could not encode ${upload.fileName}`, encoded.error)
  await failEncodingQuery({ database, failure, uploadId: upload.id })
}

console.log(`${uploads.length} upload(s) waiting for the encoder in ${environment}`)
await Array.fromAsync(uploads, (upload) => encode(upload))
