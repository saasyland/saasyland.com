import { copyFile, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises"
import { basename, extname, join, relative } from "node:path"
import sharp from "sharp"
import type * as zod from "zod"

import { localStateArguments } from "~/src/platform/cloudflare-config"
import type { D1Environment } from "~/src/platform/d1-execute"
import { EXECUTABLE_VARIABLE, PROCESS_OUTPUT, configuredExecutable, runProcess } from "~/src/platform/executables"

import { type localeField } from "~/src/modules/_core/utils/zod-fields"
import { VIDEO_FILES } from "~/src/modules/video/video.constants"
import {
  IMAGE_QUALITY,
  POSTER_VARIANTS,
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

import { mapInSequence } from "~/src/lib/sequence"

const WEBVTT_SIGNATURE = "WEBVTT"
const WEBP_EFFORT = 6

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

export const run = async (program: string, args: readonly string[]): Promise<void> => {
  const { status } = await runProcess(program, args)
  if (status !== 0) {
    throw new Error(`${basename(program)} failed: ${args.join(" ")}`)
  }
}

interface StoredObject {
  readonly bucket: string
  readonly environment: D1Environment
  readonly key: string
}

const r2Objects = (command: string, { bucket, environment, key }: StoredObject, args: readonly string[] = []): string[] => [
  "exec",
  "cf",
  "r2",
  "objects",
  command,
  key,
  "--bucket-name",
  bucket,
  ...args,
  ...localStateArguments(environment),
]

export const downloadObject = async ({ file, ...object }: StoredObject & { readonly file: string }): Promise<void> => {
  const { status } = await runProcess(configuredExecutable(EXECUTABLE_VARIABLE.VP), r2Objects("get", object), { stdout: { file } })
  if (status !== 0) {
    throw new Error(`cf r2 objects get failed: ${object.bucket}/${object.key}`)
  }
}

export const uploadObject = ({ file, type, ...object }: StoredObject & { readonly file: string; readonly type: string }): Promise<void> =>
  run(configuredExecutable(EXECUTABLE_VARIABLE.VP), r2Objects("put", object, ["--file", file, "--content-type", type]))

export const deleteObject = (object: StoredObject): Promise<void> =>
  run(configuredExecutable(EXECUTABLE_VARIABLE.VP), r2Objects("delete", object, ["--force"]))

const probe = async (videoPath: string): Promise<SourceVideo> => {
  const { status, stdout: output } = await runProcess(configuredExecutable(EXECUTABLE_VARIABLE.FFPROBE), probeArguments(videoPath), {
    stdout: PROCESS_OUTPUT.CAPTURE,
  })
  if (status !== 0) {
    throw new UnreadableVideoError(`Could not read ${videoPath}. Install FFmpeg (brew install ffmpeg) or set FFMPEG and FFPROBE.`)
  }

  try {
    return parseProbe(output)
  } catch (error) {
    throw new UnreadableVideoError(`${videoPath} has no video stream`, { cause: error })
  }
}

const listFiles = async (directory: string): Promise<string[]> => {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true })

  return entries.filter((entry) => entry.isFile()).map((entry) => relative(directory, join(entry.parentPath, entry.name)))
}

const copyCaption = async ({ locale, output, path }: { locale: string; output: string; path: string }): Promise<void> => {
  const contents = await readFile(path, "utf8")
  if (extname(path) !== ".vtt" || !contents.startsWith(WEBVTT_SIGNATURE)) {
    throw new Error(`${path} is not a WebVTT file`)
  }

  await copyFile(path, join(output, "captions", `${locale}.vtt`))
}

const contentTypeOf = (file: string): string => {
  const type = mediaContentType(file)
  if (type === undefined) {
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
  poster,
}: {
  readonly captions: readonly Caption[]
  readonly input: string
  readonly output: string
  readonly plan: EncodingPlan
  readonly poster: string | undefined
}): Promise<EncodedRecording> => {
  const media = join(output, "media")

  await mkdir(join(media, "captions"), { recursive: true })
  await run(configuredExecutable(EXECUTABLE_VARIABLE.FFMPEG), encodeArguments({ input, output: media, renditions, source }))
  const frame = poster ?? join(output, "poster.png")
  if (poster === undefined) {
    await run(configuredExecutable(EXECUTABLE_VARIABLE.FFMPEG), posterFrameArguments({ frame, input, source }))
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
  await run(configuredExecutable(EXECUTABLE_VARIABLE.FFMPEG), storyboardArguments({ input, sprite, storyboard }))
  await sharp(sprite).webp({ effort: WEBP_EFFORT, quality: IMAGE_QUALITY.STORYBOARD }).toFile(join(media, VIDEO_FILES.STORYBOARD_IMAGE))
  await writeFile(join(media, VIDEO_FILES.STORYBOARD_TRACK), storyboardTrack({ source, storyboard }))
  await Promise.all(captions.map(({ file: path, locale }) => copyCaption({ locale, output: media, path })))

  const files = await listFiles(media)
  const stats = await Promise.all(files.map((path) => stat(join(media, path))))

  return { files, media, sizeBytes: stats.reduce((total, { size }) => total + size, 0), source }
}

interface VideoFiles {
  readonly bucket: string
  readonly environment: D1Environment
  readonly files: readonly string[]
  readonly videoId: string
}

export const uploadVideoFiles = async ({
  bucket,
  environment,
  files,
  media,
  videoId,
}: VideoFiles & { readonly media: string }): Promise<void> => {
  await mapInSequence(files, (file) =>
    uploadObject({ bucket, environment, file: join(media, file), key: videoObjectKey({ file, videoId }), type: contentTypeOf(file) }),
  )
}

export const removeVideoFiles = async ({ bucket, environment, files, videoId }: VideoFiles): Promise<void> => {
  await mapInSequence(files, (file) => deleteObject({ bucket, environment, key: videoObjectKey({ file, videoId }) }))
}
