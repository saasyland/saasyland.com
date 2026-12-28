import { copyFile, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises"
import { extname, join, relative } from "node:path"
import sharp from "sharp"
import type * as zod from "zod"

import { deleteObject, uploadObject } from "~/src/integrations/cloudflare-r2/r2.objects"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Environment } from "~/src/modules/_core/types/environment"
import type { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"
import { VIDEO } from "~/src/modules/video/video.constants"
import {
  encodeArguments,
  parseProbe,
  planRenditions,
  planStoryboard,
  posterFrameArguments,
  probeArguments,
  storyboardArguments,
  storyboardTrack,
} from "~/src/modules/video/video.encoding"
import type { Video } from "~/src/modules/video/video.types"
import { mediaContentType, videoObjectKey } from "~/src/modules/video/video.utils"

import { totalOf } from "~/src/lib/collections/total"
import { attempt } from "~/src/lib/errors/result"
import { configuredExecutable, runOrThrow, runProcess } from "~/src/lib/programs/executables"

interface Caption {
  readonly file: string
  readonly locale: zod.output<typeof fieldsZodSchemas.locale>
}

export class UnreadableVideoError extends Error {
  public override name = "UnreadableVideoError"
}

const probe = async (videoPath: string): Promise<Video["source"]> => {
  const { status, stdout } = await runProcess({
    args: probeArguments(videoPath),
    command: configuredExecutable(PROGRAMS.VARIABLE.FFPROBE),
    stdout: PROGRAMS.OUTPUT.CAPTURE,
  })
  if (status !== PROGRAMS.EXIT_CODE.SUCCESS) {
    throw new UnreadableVideoError(`Could not read ${videoPath}. Install FFmpeg (brew install ffmpeg) or set FFMPEG and FFPROBE.`)
  }

  const source = attempt(() => parseProbe(stdout))
  if (source.ok) {
    return source.value
  }

  throw new UnreadableVideoError(`${videoPath} has no video stream`, { cause: source.error })
}

const listFiles = async (directory: string): Promise<string[]> => {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true })

  return entries.filter((entry) => entry.isFile()).map((entry) => relative(directory, join(entry.parentPath, entry.name)))
}

const copyCaption = async ({ file, locale, output }: Caption & { readonly output: string }): Promise<void> => {
  const contents = await readFile(file, "utf8")
  if (extname(file) === ".vtt" && contents.startsWith(VIDEO.VTT.SIGNATURE)) {
    await copyFile(file, join(output, "captions", `${locale}.vtt`))

    return
  }

  throw new Error(`${file} is not a WebVTT file`)
}

const contentTypeOf = (file: string): string => {
  const type = mediaContentType(file)
  if (type) {
    return type
  }

  throw new Error(`Unexpected output file ${file}`)
}

export const planEncoding = async (input: string) => {
  const source = await probe(input)

  return { renditions: planRenditions(source), source, storyboard: planStoryboard(source) }
}

export const encodingSummary = ({ renditions, source }: Video["encodingPlan"]): string =>
  `Encoding ${renditions.map(({ name }) => name).join(", ")}${source.hasAudio ? " + audio" : ""}`

export const encodeRecording = async ({
  captions,
  input,
  output,
  plan: { renditions, source, storyboard },
  poster,
}: {
  readonly captions: readonly Caption[]
  readonly input: string
  readonly output: string
  readonly plan: Video["encodingPlan"]
  readonly poster?: string
}): Promise<{
  readonly files: string[]
  readonly media: string
  readonly sizeBytes: number
  readonly source: Video["source"]
}> => {
  const media = join(output, "media")

  await mkdir(join(media, "captions"), { recursive: true })
  await runOrThrow({
    args: encodeArguments({ input, output: media, renditions, source }),
    program: configuredExecutable(PROGRAMS.VARIABLE.FFMPEG),
  })
  const isDrawn = !poster
  const frame = isDrawn ? join(output, "poster.png") : poster
  if (isDrawn) {
    await runOrThrow({ args: posterFrameArguments({ frame, input, source }), program: configuredExecutable(PROGRAMS.VARIABLE.FFMPEG) })
  }

  await Promise.all(
    VIDEO.POSTER.VARIANTS.map(({ file, width }) =>
      sharp(frame)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ effort: VIDEO.WEBP_EFFORT, quality: VIDEO.IMAGE_QUALITY.POSTER })
        .toFile(join(media, file)),
    ),
  )
  const sprite = join(output, "storyboard.png")
  await runOrThrow({ args: storyboardArguments({ input, sprite, storyboard }), program: configuredExecutable(PROGRAMS.VARIABLE.FFMPEG) })
  await sharp(sprite)
    .webp({ effort: VIDEO.WEBP_EFFORT, quality: VIDEO.IMAGE_QUALITY.STORYBOARD })
    .toFile(join(media, VIDEO.FILES.STORYBOARD_IMAGE))
  await writeFile(join(media, VIDEO.FILES.STORYBOARD_TRACK), storyboardTrack({ source, storyboard }))
  await Promise.all(captions.map((caption) => copyCaption({ ...caption, output: media })))

  const files = await listFiles(media)
  const stats = await Promise.all(files.map((path) => stat(join(media, path))))

  return { files, media, sizeBytes: totalOf({ rows: stats, value: ({ size }) => size }), source }
}

interface VideoFiles {
  readonly bucket: string
  readonly environment: Environment["name"]
  readonly files: readonly string[]
  readonly videoId: Video["select"]["id"]
}

export const uploadVideoFiles = async ({
  bucket,
  environment,
  files,
  media,
  videoId,
}: VideoFiles & { readonly media: string }): Promise<void> => {
  await Array.fromAsync(files, (file) =>
    uploadObject({ bucket, environment, file: join(media, file), key: videoObjectKey({ file, videoId }), type: contentTypeOf(file) }),
  )
}

export const removeVideoFiles = async ({ bucket, environment, files, videoId }: VideoFiles): Promise<void> => {
  await Array.fromAsync(files, (file) => deleteObject({ bucket, environment, key: videoObjectKey({ file, videoId }) }))
}
