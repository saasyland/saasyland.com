import { mkdtempDisposable } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseArgs } from "node:util"
import { v7 } from "uuid"
import * as zod from "zod"

import { d1Database } from "~/src/integrations/cloudflare-d1/d1.database"
import { bucketName } from "~/src/integrations/cloudflare-workers/workers.config"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { BYTES_PER_MEGABYTE } from "~/src/modules/_core/constants/file-size"
import { MILLISECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import { localeField } from "~/src/modules/_core/utils/zod-fields"
import { MEDIA_BINDING, VIDEO_SIZE_FORMAT } from "~/src/modules/video/video.constants"
import { encodeRecording, encodingSummary, planEncoding, removeVideoFiles, uploadVideoFiles } from "~/src/modules/video/video.pipeline"
import { video } from "~/src/modules/video/video.schema"
import { videoZodSchemas } from "~/src/modules/video/video.zod"

import { attemptAsync } from "~/src/lib/errors/result"
import { scriptArguments } from "~/src/lib/programs/executables"

import { APP_SLUG } from "~/src/presentation/branding"

const LOCALE_SEPARATOR = "="
const SEPARATOR_LENGTH = LOCALE_SEPARATOR.length

const USAGE = `Usage: bun run video:publish:<preview|production> <video> --title "Title" [--poster image] [--captions en-US=file.vtt ...]`

const environmentSchema = zod.enum([ENVIRONMENT.PREVIEW, ENVIRONMENT.PRODUCTION])

const captionSchema = zod.string().transform((value, context) => {
  const separator = value.indexOf(LOCALE_SEPARATOR)

  const locale = localeField.safeParse(value.slice(0, Math.max(separator, 0)))
  if (locale.success) {
    return { file: value.slice(separator + SEPARATOR_LENGTH), locale: locale.data }
  }

  context.addIssue({ code: "custom", message: `Expected <locale>=<file.vtt>, got ${value}` })

  return zod.NEVER
})

const { positionals, values } = parseArgs({
  allowPositionals: true,
  args: scriptArguments(),
  options: {
    captions: { multiple: true, type: "string" },
    poster: { type: "string" },
    title: { type: "string" },
  },
})

const [environmentArgument, input = ""] = positionals
const { poster = "", title = "" } = values
const environment = environmentSchema.parse(environmentArgument)
if (input === "" || title === "") {
  throw new Error(USAGE)
}

const captions = zod.array(captionSchema).parse(values.captions ?? [])
const bucket = bucketName({ binding: MEDIA_BINDING, mode: environment })
const videoId = v7()
await using output = await mkdtempDisposable(join(tmpdir(), `${APP_SLUG}-video-`))

const plan = await planEncoding(input)
console.log(encodingSummary(plan))
const { files, media, sizeBytes, source } = await encodeRecording({ captions, input, output: output.path, plan, poster })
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
    `Published ${row.title} (${videoId}) to ${bucket}: ${(source.durationMs / MILLISECONDS_PER_MINUTE).toFixed(1)} min, ${files.length} files, ${new Intl.NumberFormat(I18N.DEFAULT_LOCALE, VIDEO_SIZE_FORMAT).format(sizeBytes / BYTES_PER_MEGABYTE)}`,
  )
} else {
  await removeVideoFiles({ bucket, environment, files, videoId })
  throw registered.error
}
