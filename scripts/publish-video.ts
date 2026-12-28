import { mkdtempDisposable } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseArgs } from "node:util"
import { v7 } from "uuid"

import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"
import { bucketName } from "~/src/integrations/cloudflare-workers/workers.config"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { formatterFor } from "~/src/integrations/use-intl/i18n.format"

import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { TIME } from "~/src/modules/_core/constants/time"
import { VIDEO } from "~/src/modules/video/video.constants"
import { encodeRecording, encodingSummary, planEncoding, removeVideoFiles, uploadVideoFiles } from "~/src/modules/video/video.pipeline"
import { video } from "~/src/modules/video/video.schema"
import { videoZodSchemas } from "~/src/modules/video/video.zod"

import { attemptAsync } from "~/src/lib/errors/result"
import { scriptArguments } from "~/src/lib/programs/executables"

import { scriptsZodSchemas } from "~/scripts/scripts.zod"
import { APP_SLUG } from "~/src/presentation/branding"

const USAGE = `Usage: bun run video:publish:<preview|production> <video> --title "Title" [--poster image] [--captions en-US=file.vtt ...]`

const { positionals, values } = parseArgs({
  allowPositionals: true,
  args: scriptArguments(),
  options: {
    captions: { multiple: true, type: "string" },
    poster: { type: "string" },
    title: { type: "string" },
  },
})

const [environmentArgument, input] = positionals
const { poster, title } = values
const environment = scriptsZodSchemas.deployedEnvironment.parse(environmentArgument)
if (!input || !title) {
  throw new Error(USAGE)
}

const captions = scriptsZodSchemas.captions.parse(values.captions)
const bucket = bucketName({ binding: VIDEO.MEDIA.BINDING, mode: environment })
const videoId = v7()
await using output = await mkdtempDisposable(join(tmpdir(), `${APP_SLUG}-video-`))

const plan = await planEncoding(input)
console.log(encodingSummary(plan))
const { files, media, sizeBytes, source } = await encodeRecording({ captions, input, output: output.path, plan, ...(poster && { poster }) })
await uploadVideoFiles({ bucket, environment, files, media, videoId })

const row = videoZodSchemas.registerVideo.parse({
  captionLocales: captions.map(({ locale }) => locale),
  durationMs: source.durationMs,
  height: source.height,
  id: videoId,
  sizeBytes,
  title,
  width: source.width,
})

const registered = await attemptAsync(() => d1Database(environment).insert(video).values(row))
if (registered.ok) {
  console.log(
    `Published ${row.title} (${videoId}) to ${bucket}: ${(source.durationMs / TIME.MILLISECONDS_PER_MINUTE).toFixed(1)} min, ${files.length} files, ${formatterFor(I18N.DEFAULT_LOCALE).number(sizeBytes / FILE_SIZE.BYTES_PER_MEGABYTE, I18N.FORMATS.number.megabytes)}`,
  )
} else {
  await removeVideoFiles({ bucket, environment, files, videoId })
  throw registered.error
}
