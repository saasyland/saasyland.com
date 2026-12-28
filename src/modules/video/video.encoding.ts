import { TIME } from "~/src/modules/_core/constants/time"
import { VIDEO } from "~/src/modules/video/video.constants"
import type { Video } from "~/src/modules/video/video.types"
import { videoZodSchemas } from "~/src/modules/video/video.zod"

const toEven = (value: number): number => Math.max(VIDEO.EVEN, Math.round(value / VIDEO.EVEN) * VIDEO.EVEN)

export const probeArguments = (input: string): string[] => [
  "-v",
  "error",
  "-print_format",
  "json",
  "-show_entries",
  "format=duration:stream=codec_type,width,height",
  input,
]

export const parseProbe = (output: string) => {
  const probe = videoZodSchemas.probe.parse(JSON.parse(output))
  const { height, width } = videoZodSchemas.videoStream.parse(probe.streams.find((stream) => stream.codec_type === "video"))

  return {
    durationMs: Math.round(probe.format.duration * TIME.MILLISECONDS_PER_SECOND),
    hasAudio: probe.streams.some((stream) => stream.codec_type === "audio"),
    height,
    width,
  }
}

const rendition = ({ height, source }: { readonly height: number; readonly source: Video["source"] }) => {
  const width = toEven((source.width * height) / source.height)
  const maxKbps = Math.round((width * height * VIDEO.BITS_PER_PIXEL_SECOND) / VIDEO.KILOBITS)

  return { bufferKbps: maxKbps * VIDEO.BUFFER_TO_RATE_RATIO, height, maxKbps, name: `${height}p`, width }
}

export const planRenditions = (source: Video["source"]) => {
  const topHeight = toEven(Math.min(source.height, VIDEO.MAX_RENDITION_HEIGHT))
  const lowerHeights = VIDEO.LOWER_RENDITION_HEIGHTS.filter((height) => height < topHeight * VIDEO.DISTINCT_RENDITION_RATIO)

  return [topHeight, ...lowerHeights].map((height) => rendition({ height, source }))
}

const splitPad = (index: number): string => `[s${index}]`

const scaleFilter = (renditions: readonly Video["rendition"][]): string => {
  const split = `[0:v]split=${renditions.length}${renditions.map((_, index) => splitPad(index)).join("")}`
  const scales = renditions.map(({ height, width }, index) => `${splitPad(index)}scale=w=${width}:h=${height}:flags=lanczos[v${index}]`)

  return [split, ...scales].join(";")
}

const variantStreamMap = ({ hasAudio, renditions }: { readonly hasAudio: boolean; readonly renditions: readonly Video["rendition"][] }) => {
  const audioGroup = hasAudio ? ",agroup:audio" : ""
  const videoVariants = renditions.map(({ name }, index) => `v:${index}${audioGroup},name:${name}`)

  return [...videoVariants, ...(hasAudio ? [`a:0,agroup:audio,name:${VIDEO.AUDIO.RENDITION},default:yes`] : [])].join(" ")
}

const rateArguments = (renditions: readonly Video["rendition"][]): string[] =>
  renditions.flatMap(({ bufferKbps, maxKbps }, index) => [`-maxrate:v:${index}`, `${maxKbps}k`, `-bufsize:v:${index}`, `${bufferKbps}k`])

const audioArguments = (hasAudio: boolean): string[] =>
  hasAudio ? ["-map", "0:a:0", "-c:a", "aac", "-b:a", VIDEO.AUDIO.BITRATE, "-ac", VIDEO.AUDIO.CHANNELS, "-ar", VIDEO.AUDIO.SAMPLE_RATE] : []

export const encodeArguments = ({
  input,
  output,
  renditions,
  source,
}: {
  readonly input: string
  readonly output: string
  readonly renditions: readonly Video["rendition"][]
  readonly source: Video["source"]
}): string[] => [
  "-hide_banner",
  "-loglevel",
  "error",
  "-stats",
  "-y",
  "-i",
  input,
  "-filter_complex",
  scaleFilter(renditions),
  ...renditions.flatMap((_, index) => ["-map", `[v${index}]`]),
  "-c:v",
  "libx264",
  "-preset",
  "slow",
  "-profile:v",
  "high",
  "-pix_fmt",
  "yuv420p",
  "-crf",
  String(VIDEO.QUALITY_CRF),
  ...rateArguments(renditions),
  "-force_key_frames",
  `expr:gte(t,n_forced*${VIDEO.KEYFRAME_SECONDS})`,
  "-sc_threshold",
  "0",
  ...audioArguments(source.hasAudio),
  "-f",
  "hls",
  "-hls_time",
  String(VIDEO.SEGMENT_SECONDS),
  "-hls_playlist_type",
  "vod",
  "-hls_segment_type",
  "fmp4",
  "-hls_flags",
  "independent_segments",
  "-hls_fmp4_init_filename",
  "init.mp4",
  "-hls_segment_filename",
  `${output}/%v/seg-%05d.m4s`,
  "-master_pl_name",
  VIDEO.FILES.MASTER_PLAYLIST,
  "-var_stream_map",
  variantStreamMap({ hasAudio: source.hasAudio, renditions }),
  `${output}/%v/index.m3u8`,
]

export const posterFrameArguments = ({
  frame,
  input,
  source,
}: {
  readonly frame: string
  readonly input: string
  readonly source: Video["source"]
}): string[] => [
  "-hide_banner",
  "-loglevel",
  "error",
  "-y",
  "-ss",
  String((source.durationMs * VIDEO.POSTER.POSITION) / TIME.MILLISECONDS_PER_SECOND),
  "-i",
  input,
  "-frames:v",
  "1",
  frame,
]

export const planStoryboard = (source: Video["source"]) => {
  const seconds = source.durationMs / TIME.MILLISECONDS_PER_SECOND
  const intervalSeconds = Math.max(VIDEO.STORYBOARD.MIN_INTERVAL_SECONDS, Math.ceil(seconds / VIDEO.STORYBOARD.MAX_FRAMES))
  const frames = Math.max(1, Math.ceil(seconds / intervalSeconds))
  const columns = Math.min(VIDEO.STORYBOARD.COLUMNS, frames)
  const landscape = source.width >= source.height
  const tileWidth = landscape ? VIDEO.STORYBOARD.TILE_BOX : toEven((VIDEO.STORYBOARD.TILE_BOX * source.width) / source.height)
  const tileHeight = landscape ? toEven((VIDEO.STORYBOARD.TILE_BOX * source.height) / source.width) : VIDEO.STORYBOARD.TILE_BOX

  return { columns, frames, intervalSeconds, rows: Math.ceil(frames / columns), tileHeight, tileWidth }
}

export const storyboardArguments = ({
  input,
  sprite,
  storyboard,
}: {
  readonly input: string
  readonly sprite: string
  readonly storyboard: Video["storyboard"]
}): string[] => [
  "-hide_banner",
  "-loglevel",
  "error",
  "-y",
  "-i",
  input,
  "-vf",
  `fps=1/${storyboard.intervalSeconds},scale=${storyboard.tileWidth}:${storyboard.tileHeight},tile=${storyboard.columns}x${storyboard.rows}`,
  "-frames:v",
  "1",
  sprite,
]

const vttTimestamp = (seconds: number): string => {
  const totalMilliseconds = Math.round(seconds * TIME.MILLISECONDS_PER_SECOND)
  const milliseconds = totalMilliseconds % TIME.MILLISECONDS_PER_SECOND
  const totalSeconds = Math.floor(totalMilliseconds / TIME.MILLISECONDS_PER_SECOND)
  const hours = Math.floor(totalSeconds / TIME.SECONDS_PER_HOUR)
  const minutes = Math.floor(totalSeconds / TIME.SECONDS_PER_MINUTE) % TIME.MINUTES_PER_HOUR
  const remainder = totalSeconds % TIME.SECONDS_PER_MINUTE

  return `${[hours, minutes, remainder].map((part) => String(part).padStart(VIDEO.VTT.TIME_PAD, "0")).join(":")}.${String(milliseconds).padStart(VIDEO.VTT.MILLISECONDS_PAD, "0")}`
}

export const storyboardTrack = ({
  source,
  storyboard,
}: {
  readonly source: Video["source"]
  readonly storyboard: Video["storyboard"]
}): string => {
  const seconds = source.durationMs / TIME.MILLISECONDS_PER_SECOND
  const cues = Array.from({ length: storyboard.frames }, (_, index) => {
    const start = index * storyboard.intervalSeconds
    const end = Math.min(start + storyboard.intervalSeconds, seconds)
    const left = (index % storyboard.columns) * storyboard.tileWidth
    const top = Math.floor(index / storyboard.columns) * storyboard.tileHeight

    return `${vttTimestamp(start)} --> ${vttTimestamp(end)}\n${VIDEO.FILES.STORYBOARD_IMAGE}#xywh=${left},${top},${storyboard.tileWidth},${storyboard.tileHeight}`
  })

  return `WEBVTT\n\n${cues.join("\n\n")}\n`
}
