import { file as bunFile, spawn } from "bun"
import { copyFile, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises"
import { basename, extname, join, relative } from "node:path"
import process from "node:process"
import sharp from "sharp"
import * as zod from "zod"

import { localStateArguments } from "~/src/platform/cloudflare-config"
import { PACKAGE_EXECUTABLE, SYSTEM_EXECUTABLE, packageExecutable, systemExecutable } from "~/src/platform/executables"

import { MIN_FIELD_LENGTH } from "~/src/modules/_core/constants/zod-fields"
import { type localeField } from "~/src/modules/_core/utils/zod-fields"
import { VIDEO_FILES } from "~/src/modules/video/video.constants"
import {
  IMAGE_QUALITY,
  POSTER_VARIANTS,
  type SourceVideo,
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

import type { D1Environment } from "~/scripts/d1-execute"

const WEBVTT_SIGNATURE = "WEBVTT"
const WEBP_EFFORT = 6

const toolsSchema = zod.object({
  FFMPEG: zod.string().min(MIN_FIELD_LENGTH).optional(),
  FFPROBE: zod.string().min(MIN_FIELD_LENGTH).optional(),
})

const tools = toolsSchema.parse(process.env)

const ffmpeg = (): string => tools.FFMPEG ?? systemExecutable(SYSTEM_EXECUTABLE.FFMPEG)

const ffprobe = (): string => tools.FFPROBE ?? systemExecutable(SYSTEM_EXECUTABLE.FFPROBE)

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

export const run = async ([program = "", ...args]: readonly string[]): Promise<void> => {
  const child = spawn([program, ...args], { stderr: "inherit", stdout: "inherit" })
  if ((await child.exited) !== 0) {
    throw new Error(`${basename(program)} failed: ${args.join(" ")}`)
  }
}

interface StoredObject {
  readonly bucket: string
  readonly environment: D1Environment
  readonly key: string
}

const r2Objects = (command: string, { bucket, environment, key }: StoredObject, args: readonly string[] = []): string[] => [
  packageExecutable(PACKAGE_EXECUTABLE.VP),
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
  const child = spawn(r2Objects("get", object), { stderr: "inherit", stdout: bunFile(file) })
  if ((await child.exited) !== 0) {
    throw new Error(`cf r2 objects get failed: ${object.bucket}/${object.key}`)
  }
}

export const uploadObject = ({ file, type, ...object }: StoredObject & { readonly file: string; readonly type: string }): Promise<void> =>
  run(r2Objects("put", object, ["--file", file, "--content-type", type]))

export const deleteObject = (object: StoredObject): Promise<void> => run(r2Objects("delete", object, ["--force"]))

const probe = async (videoPath: string): Promise<SourceVideo> => {
  const child = spawn([ffprobe(), ...probeArguments(videoPath)], { stderr: "inherit", stdout: "pipe" })
  const output = await new Response(child.stdout).text()
  if ((await child.exited) !== 0) {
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

export const encodeRecording = async ({
  captions,
  input,
  output,
  poster,
}: {
  readonly captions: readonly Caption[]
  readonly input: string
  readonly output: string
  readonly poster: string | undefined
}): Promise<EncodedRecording> => {
  const source = await probe(input)
  const renditions = planRenditions(source)
  const storyboard = planStoryboard(source)
  const media = join(output, "media")

  await mkdir(join(media, "captions"), { recursive: true })
  console.log(`Encoding ${renditions.map(({ name }) => name).join(", ")}${source.hasAudio ? " + audio" : ""}`)
  await run([ffmpeg(), ...encodeArguments({ input, output: media, renditions, source })])
  const frame = poster ?? join(output, "poster.png")
  if (poster === undefined) {
    await run([ffmpeg(), ...posterFrameArguments({ frame, input, source })])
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
  await run([ffmpeg(), ...storyboardArguments({ input, sprite, storyboard })])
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
