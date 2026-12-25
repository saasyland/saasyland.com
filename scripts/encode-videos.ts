import { mkdtempDisposable } from "node:fs/promises"
import { tmpdir } from "node:os"
import { extname, join } from "node:path"
import * as zod from "zod"

import { bucketName } from "~/src/platform/cloudflare-config"
import { D1_ENVIRONMENTS, executeD1, inline, sqlBuilder } from "~/src/platform/d1-execute"
import { scriptArguments } from "~/src/platform/executables"
import { deleteObject, downloadObject } from "~/src/platform/r2-objects"
import {
  type EncodingPlan,
  UnreadableVideoError,
  encodeRecording,
  encodingSummary,
  planEncoding,
  removeVideoFiles,
  uploadVideoFiles,
} from "~/src/platform/video-pipeline"

import { VIDEO_UPLOAD_FAILURE, VIDEO_UPLOAD_STATUS } from "~/src/modules/video-upload/video-upload.constants"
import {
  encodingStatusQuery,
  failEncodingQuery,
  finishEncodingQueries,
  queuedUploadsQuery,
  startEncodingQuery,
} from "~/src/modules/video-upload/video-upload.encoder"
import { videoTitle } from "~/src/modules/video-upload/video-upload.files"
import { MEDIA_BINDING } from "~/src/modules/video/video.constants"
import { videoZodSchemas } from "~/src/modules/video/video.zod"

import { attemptAsync } from "~/src/lib/result"

const environmentSchema = zod.enum(D1_ENVIRONMENTS)

const uploadSchema = zod.object({ file_name: zod.string(), id: zod.string(), lesson_id: zod.string(), object_key: zod.string() })

const statusSchema = zod.object({ status: zod.enum([VIDEO_UPLOAD_STATUS.ENCODING]) })

const [environmentArgument] = scriptArguments()
const environment = environmentSchema.parse(environmentArgument)
const bucket = bucketName({ binding: MEDIA_BINDING, mode: environment })

const execute = (query: { toSQL: () => { params: unknown[]; sql: string } }): Promise<unknown[][]> =>
  executeD1({ environment, statements: [inline(query.toSQL())] })

const plannedEncoding = async (input: string): Promise<EncodingPlan> => {
  const plan = await planEncoding(input)
  console.log(encodingSummary(plan))

  return plan
}

const isStillWanted = async (uploadId: string): Promise<boolean> => {
  const [[upload] = []] = await execute(encodingStatusQuery({ database: sqlBuilder, uploadId }))

  return statusSchema.safeParse(upload).success
}

const encodeUpload = async (upload: zod.output<typeof uploadSchema>): Promise<void> => {
  await using output = await mkdtempDisposable(join(tmpdir(), "saasyland-encode-"))
  const input = join(output.path, `source${extname(upload.object_key)}`)

  await downloadObject({ bucket, environment, file: input, key: upload.object_key })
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
      title: videoTitle(upload.file_name),
      width: source.width,
    })
    const statements = finishEncodingQueries({ database: sqlBuilder, lessonId: upload.lesson_id, row }).map(
      (query) => `${inline(query.toSQL())};`,
    )
    await executeD1({ environment, statements })
    await deleteObject({ bucket, environment, key: upload.object_key })
    console.log(`Encoded ${upload.file_name} (${upload.id}): ${String(files.length)} files`)

    return
  }

  console.log(`${upload.file_name} was cancelled or replaced while it was encoding; its files were removed`)
  await removeVideoFiles({ bucket, environment, files, videoId: upload.id })
}

const encode = async (upload: zod.output<typeof uploadSchema>): Promise<void> => {
  await execute(startEncodingQuery({ database: sqlBuilder, uploadId: upload.id }))
  const encoded = await attemptAsync(() => encodeUpload(upload))

  if (encoded.ok) {
    return
  }

  const failure = encoded.error instanceof UnreadableVideoError ? VIDEO_UPLOAD_FAILURE.UNREADABLE : VIDEO_UPLOAD_FAILURE.ENCODING
  console.error(`Could not encode ${upload.file_name}`, encoded.error)
  await execute(failEncodingQuery({ database: sqlBuilder, failure, uploadId: upload.id }))
}

const [queued = []] = await execute(queuedUploadsQuery(sqlBuilder))
const uploads = zod.array(uploadSchema).parse(queued)

console.log(`${String(uploads.length)} upload(s) waiting for the encoder in ${environment}`)
await Array.fromAsync(uploads, (upload) => encode(upload))
