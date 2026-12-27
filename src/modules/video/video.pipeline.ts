import { copyFile, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises"
import { extname, join, relative } from "node:path"
import sharp from "sharp"
import type * as zod from "zod"

import { deleteObject, uploadObject } from "~/src/integrations/cloudflare-r2/r2.objects"

import type { Environment } from "~/src/modules/_core/constants/api"
import type { localeField } from "~/src/modules/_core/utils/zod-fields"
import { IMAGE_QUALITY, POSTER_VARIANTS, VIDEO_FILES, WEBP_EFFORT, WEBVTT_SIGNATURE } from "~/src/modules/video/video.constants"
import {
  type Rendition,
  type SourceVideo,
  type Storyboard,
  encodeArguments,
  parseProbe,
  planRenditions,
  planStoryboard,
  posterFrameArguments,
  probeArguments,
  storyboardArguments,
  storyboardTrack,
} from "~/src/modules/video/video.encoding"
import { mediaContentType, videoObjectKey } from "~/src/modules/video/video.files"
import type { Video } from "~/src/modules/video/video.types"

import { attempt } from "~/src/lib/errors/result"
import {
  EXECUTABLE_VARIABLE,
  PROCESS_OUTPUT,
  SUCCESS_EXIT_CODE,
  configuredExecutable,
  runOrThrow,
  runProcess,
} from "~/src/lib/programs/executables"

export interface Caption {
  readonly file: string
  readonly locale: zod.output<typeof localeField>
}

export interface EncodedRecording {
  readonly files: string[]
  readonly media: string
  readonly sizeBytes: number
  readonly source: SourceVideo
}

export class UnreadableVideoError extends Error {
  public override name = "UnreadableVideoError"
}

const probe = async (videoPath: string): Promise<SourceVideo> => {
  const { status, stdout } = await runProcess({
    args: probeArguments(videoPath),
    command: configuredExecutable(EXECUTABLE_VARIABLE.FFPROBE),
    stdout: PROCESS_OUTPUT.CAPTURE,
  })
  if (status !== SUCCESS_EXIT_CODE) {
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
  if (extname(file) === ".vtt" && contents.startsWith(WEBVTT_SIGNATURE)) {
    await copyFile(file, join(output, "captions", `${locale}.vtt`))

    return
  }

  throw new Error(`${file} is not a WebVTT file`)
}

const contentTypeOf = (file: string): string => {
  const type = mediaContentType(file) ?? ""
  if (type === "") {
    throw new Error(`Unexpected output file ${file}`)
  }

  return type
}

export interface EncodingPlan {
  readonly renditions: readonly Rendition[]
  readonly source: SourceVideo
  readonly storyboard: Storyboard
}

export const planEncoding = async (input: string): Promise<EncodingPlan> => {
  const source = await probe(input)

  return { renditions: planRenditions(source), source, storyboard: planStoryboard(source) }
}

export const encodingSummary = ({ renditions, source }: EncodingPlan): string =>
  `Encoding ${renditions.map(({ name }) => name).join(", ")}${source.hasAudio ? " + audio" : ""}`

export const encodeRecording = async ({
  captions,
  input,
  output,
  plan: { renditions, source, storyboard },
  poster = "",
}: {
  readonly captions: readonly Caption[]
  readonly input: string
  readonly output: string
  readonly plan: EncodingPlan
  readonly poster?: string
}): Promise<EncodedRecording> => {
  const media = join(output, "media")

  await mkdir(join(media, "captions"), { recursive: true })
  await runOrThrow({
    args: encodeArguments({ input, output: media, renditions, source }),
    program: configuredExecutable(EXECUTABLE_VARIABLE.FFMPEG),
  })
  const isDrawn = poster === ""
  const frame = isDrawn ? join(output, "poster.png") : poster
  if (isDrawn) {
    await runOrThrow({ args: posterFrameArguments({ frame, input, source }), program: configuredExecutable(EXECUTABLE_VARIABLE.FFMPEG) })
  }

  await Promise.all(
    POSTER_VARIANTS.map(({ file, width }) =>
      sharp(frame)
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ effort: WEBP_EFFORT, quality: IMAGE_QUALITY.POSTER })
        .toFile(join(media, file)),
    ),
  )
  const sprite = join(output, "storyboard.png")
  await runOrThrow({ args: storyboardArguments({ input, sprite, storyboard }), program: configuredExecutable(EXECUTABLE_VARIABLE.FFMPEG) })
  await sharp(sprite).webp({ effort: WEBP_EFFORT, quality: IMAGE_QUALITY.STORYBOARD }).toFile(join(media, VIDEO_FILES.STORYBOARD_IMAGE))
  await writeFile(join(media, VIDEO_FILES.STORYBOARD_TRACK), storyboardTrack({ source, storyboard }))
  await Promise.all(captions.map((caption) => copyCaption({ ...caption, output: media })))

  const files = await listFiles(media)
  const stats = await Promise.all(files.map((path) => stat(join(media, path))))

  return { files, media, sizeBytes: stats.reduce((total, { size }) => total + size, 0), source }
}

interface VideoFiles {
  readonly bucket: string
  readonly environment: Environment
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
