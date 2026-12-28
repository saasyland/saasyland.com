import { statSync } from "node:fs"
import { join } from "node:path"
import sharp from "sharp"
import { describe, expect, it, vi } from "vite-plus/test"

import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { VIDEO } from "~/src/modules/video/video.constants"
import {
  encodeArguments,
  planRenditions,
  planStoryboard,
  posterFrameArguments,
  probeArguments,
  storyboardArguments,
} from "~/src/modules/video/video.encoding"
import {
  UnreadableVideoError,
  encodeRecording,
  encodingSummary,
  planEncoding,
  removeVideoFiles,
  uploadVideoFiles,
} from "~/src/modules/video/video.pipeline"
import type { Video } from "~/src/modules/video/video.types"
import { mediaContentType, videoObjectKey } from "~/src/modules/video/video.utils"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { totalOf } from "~/src/lib/collections/total"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"
import { createFakeExecutable } from "~/src/lib/testing/lib/fake-executable"

const INPUT = "recording.mov"
const BUCKET = "media"
const VIDEO_ID = "01960000-0000-7000-8000-0000000000b1"
const FRAME_SIZE = { height: 90, width: 160 }
const SOURCE: Video["source"] = { durationMs: 12_500, hasAudio: true, height: 720, width: 1280 }
const PLAN: Video["encodingPlan"] = { renditions: planRenditions(SOURCE), source: SOURCE, storyboard: planStoryboard(SOURCE) }
const PROBE = {
  format: { duration: "12.5" },
  streams: [{ codec_type: "video", height: SOURCE.height, width: SOURCE.width }, { codec_type: "audio" }],
}
const PLAYLISTS = [VIDEO.FILES.MASTER_PLAYLIST, "720p/index.m3u8"]

const answering = (output: unknown): string => `process.stdout.write(${JSON.stringify(JSON.stringify(output))})`

const FAILING = "process.exit(1)"

const frame = async (): Promise<string> => {
  const path = join(createContentDirectory({}), "frame.png")
  await sharp({ create: { background: "#336699", channels: 3, ...FRAME_SIZE } })
    .png()
    .toFile(path)

  return path
}

const encodingFfmpeg = (image: string): string => `const { copyFileSync, mkdirSync, writeFileSync } = require("node:fs")
const target = args.at(-1)
if (target.endsWith(".png")) {
  copyFileSync(${JSON.stringify(image)}, target)
} else {
  const media = target.replace("/%v/index.m3u8", "")
  mkdirSync(media + "/720p", { recursive: true })
  for (const playlist of ${JSON.stringify(PLAYLISTS)}) writeFileSync(media + "/" + playlist, "#EXTM3U\\n")
}`

const useFake = ({ source, variable }: { readonly source: string; readonly variable: string }) => {
  const fake = createFakeExecutable({ name: variable.toLowerCase(), source })
  vi.stubEnv(variable, fake.path)

  return fake
}

const MEDIA = "/media"

const upload = (files: readonly string[]): Promise<void> =>
  uploadVideoFiles({ bucket: BUCKET, environment: ENVIRONMENT.NAME.TEST, files, media: MEDIA, videoId: VIDEO_ID })

const putArguments = (file: string): string[] => [
  "exec",
  "cf",
  "r2",
  "objects",
  "put",
  videoObjectKey({ file, videoId: VIDEO_ID }),
  "--bucket-name",
  BUCKET,
  "--file",
  join(MEDIA, file),
  "--content-type",
  mediaContentType(file) ?? "",
  ...WORKERS.LOCAL_STATE_ARGUMENTS[ENVIRONMENT.NAME.TEST],
]

describe(planEncoding, () => {
  it("probes the recording and plans its renditions and storyboard", async () => {
    const ffprobe = useFake({ source: answering(PROBE), variable: PROGRAMS.VARIABLE.FFPROBE })

    await expect(planEncoding(INPUT)).resolves.toStrictEqual(PLAN)
    expect(ffprobe.calls()).toStrictEqual([probeArguments(INPUT)])
  })

  it("asks for FFmpeg when ffprobe cannot read the file, and refuses a file without a video stream", async () => {
    useFake({ source: FAILING, variable: PROGRAMS.VARIABLE.FFPROBE })

    await expect(planEncoding(INPUT)).rejects.toThrow(
      new UnreadableVideoError(`Could not read ${INPUT}. Install FFmpeg (brew install ffmpeg) or set FFMPEG and FFPROBE.`),
    )

    useFake({ source: answering({ format: PROBE.format, streams: [{ codec_type: "audio" }] }), variable: PROGRAMS.VARIABLE.FFPROBE })

    await expect(planEncoding(INPUT)).rejects.toThrow(new UnreadableVideoError(`${INPUT} has no video stream`))
  })
})

describe(encodingSummary, () => {
  it("names the renditions and whether the recording has sound", () => {
    expect(encodingSummary(PLAN)).toBe("Encoding 720p, 360p + audio")
    expect(encodingSummary({ ...PLAN, source: { ...SOURCE, hasAudio: false } })).toBe("Encoding 720p, 360p")
  })
})

describe(encodeRecording, () => {
  it("encodes the renditions, a poster from the recording, the storyboard and the captions, and sums their sizes", async () => {
    const image = await frame()
    const ffmpeg = useFake({ source: encodingFfmpeg(image), variable: PROGRAMS.VARIABLE.FFMPEG })
    const output = createContentDirectory({ "en.vtt": "WEBVTT\n\n" })
    const media = join(output, "media")

    const encoded = await encodeRecording({
      captions: [{ file: join(output, "en.vtt"), locale: I18N.DEFAULT_LOCALE }],
      input: INPUT,
      output,
      plan: PLAN,
    })

    const files = [
      ...PLAYLISTS,
      VIDEO.FILES.POSTER,
      VIDEO.FILES.POSTER_SMALL,
      VIDEO.FILES.STORYBOARD_IMAGE,
      VIDEO.FILES.STORYBOARD_TRACK,
      `captions/${I18N.DEFAULT_LOCALE}.vtt`,
    ]

    expect(encoded.files.toSorted(codeUnitOrder)).toStrictEqual(files.toSorted(codeUnitOrder))
    expect(encoded).toMatchObject({ media, source: SOURCE })
    expect(encoded.sizeBytes).toBe(totalOf({ rows: files, value: (file) => statSync(join(media, file)).size }))
    expect(ffmpeg.calls()).toStrictEqual([
      encodeArguments({ input: INPUT, output: media, renditions: PLAN.renditions, source: SOURCE }),
      posterFrameArguments({ frame: join(output, "poster.png"), input: INPUT, source: SOURCE }),
      storyboardArguments({ input: INPUT, sprite: join(output, "storyboard.png"), storyboard: PLAN.storyboard }),
    ])
  })

  it("makes the poster from the image it is given instead of a frame", async () => {
    const image = await frame()
    const ffmpeg = useFake({ source: encodingFfmpeg(image), variable: PROGRAMS.VARIABLE.FFMPEG })
    const output = createContentDirectory({})

    const { files } = await encodeRecording({ captions: [], input: INPUT, output, plan: PLAN, poster: image })

    expect(files).toContain(VIDEO.FILES.POSTER)
    expect(ffmpeg.calls()).toHaveLength(2)
  })

  it("refuses captions that are not WebVTT files", async () => {
    useFake({ source: encodingFfmpeg(await frame()), variable: PROGRAMS.VARIABLE.FFMPEG })
    const output = createContentDirectory({ "en.srt": "WEBVTT\n", "en.vtt": "1\n00:00:00,000 --> 00:00:01,000\n" })
    const encode = (file: string) =>
      encodeRecording({
        captions: [{ file: join(output, file), locale: I18N.DEFAULT_LOCALE }],
        input: INPUT,
        output,
        plan: PLAN,
      })

    await expect(encode("en.srt")).rejects.toThrow(`${join(output, "en.srt")} is not a WebVTT file`)
    await expect(encode("en.vtt")).rejects.toThrow(`${join(output, "en.vtt")} is not a WebVTT file`)
  })

  it("names FFmpeg and its arguments when it fails", async () => {
    useFake({ source: FAILING, variable: PROGRAMS.VARIABLE.FFMPEG })
    const output = createContentDirectory({})
    const media = join(output, "media")

    await expect(encodeRecording({ captions: [], input: INPUT, output, plan: PLAN })).rejects.toThrow(
      `ffmpeg failed: ${encodeArguments({ input: INPUT, output: media, renditions: PLAN.renditions, source: SOURCE }).join(" ")}`,
    )
  })
})

describe(uploadVideoFiles, () => {
  it("puts each file in the bucket under the video's key with its content type, one at a time", async () => {
    const vp = useFake({ source: "", variable: PROGRAMS.VARIABLE.VP })

    await upload(PLAYLISTS)

    expect(vp.calls()).toStrictEqual(PLAYLISTS.map((file) => putArguments(file)))
  })

  it("refuses a file the player would not know how to serve, and names cf when an upload fails", async () => {
    const vp = useFake({ source: FAILING, variable: PROGRAMS.VARIABLE.VP })

    await expect(upload(["notes.txt"])).rejects.toThrow("Unexpected output file notes.txt")
    expect(vp.calls()).toStrictEqual([])
    await expect(upload([VIDEO.FILES.MASTER_PLAYLIST])).rejects.toThrow("cf r2 objects put videos/")
  })
})

describe(removeVideoFiles, () => {
  it("deletes each file of the video from the bucket", async () => {
    const vp = useFake({ source: "", variable: PROGRAMS.VARIABLE.VP })

    await removeVideoFiles({ bucket: BUCKET, environment: ENVIRONMENT.NAME.PREVIEW, files: [VIDEO.FILES.POSTER], videoId: VIDEO_ID })

    expect(vp.calls()).toStrictEqual([
      [
        "exec",
        "cf",
        "r2",
        "objects",
        "delete",
        videoObjectKey({ file: VIDEO.FILES.POSTER, videoId: VIDEO_ID }),
        "--bucket-name",
        BUCKET,
        "--force",
      ],
    ])
  })
})
