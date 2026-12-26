import { APP_SLUG } from "~/src/presentation/branding"

export const AUDIO_BITRATE = "128k"
export const AUDIO_CHANNELS = "2"
export const AUDIO_RENDITION = "audio"
export const AUDIO_SAMPLE_RATE = "48000"
export const BITS_PER_PIXEL_SECOND = 2.4
export const BUFFER_TO_RATE_RATIO = 2
export const BYTE_RANGE = /^bytes=(?<start>\d*)-(?<end>\d*)$/u
export const DISTINCT_RENDITION_RATIO = 0.9
export const EVEN = 2
export const FULL_HD_HEIGHT = 1080
export const HD_HEIGHT = 720
export const IMAGE_QUALITY = { POSTER: 80, STORYBOARD: 70 } as const
export const KEYFRAME_SECONDS = 2
export const KILOBITS = 1000
export const MAX_RENDITION_HEIGHT = 1440
export const MEDIA_BINDING = "MEDIA"
export const MEDIA_EDGE_CACHE_NAME = "media"
export const MEDIA_EDGE_CACHE_PATH = "/media/_"
export const MEDIA_REQUEST = /^\/media\/(?<expires>[\da-z]{1,10})\.(?<signature>[\da-f]{64})\/(?<videoId>[\da-f-]{36})\/(?<file>[\w./-]+)$/u
export const PLAYBACK_SIGNING_INFO = `${APP_SLUG}:video-playback`
export const PLAYBACK_TTL_SECONDS = 21_600
export const POSTER_POSITION = 0.1
export const POSTER_SMALL_WIDTH = 960
export const POSTER_WIDTH = 1920
export const SD_HEIGHT = 360
export const LOWER_RENDITION_HEIGHTS = [FULL_HD_HEIGHT, HD_HEIGHT, SD_HEIGHT] as const
export const SEGMENT_SECONDS = 6
export const STORYBOARD_COLUMNS = 10
export const STORYBOARD_MAX_FRAMES = 600
export const STORYBOARD_MIN_INTERVAL_SECONDS = 2
export const STORYBOARD_TILE_BOX = 240

export const VIDEO_FILES = {
  MASTER_PLAYLIST: "master.m3u8",
  POSTER: "poster.webp",
  POSTER_SMALL: `poster-${POSTER_SMALL_WIDTH}.webp`,
  STORYBOARD_IMAGE: "storyboard.webp",
  STORYBOARD_TRACK: "storyboard.vtt",
} as const

export const POSTER_VARIANTS = [
  { file: VIDEO_FILES.POSTER, width: POSTER_WIDTH },
  { file: VIDEO_FILES.POSTER_SMALL, width: POSTER_SMALL_WIDTH },
] as const

export const VIDEO_KEY_PREFIX = "videos"
export const VIDEO_LIBRARY_PAGE_SIZE = 100

export const VIDEO_MUTATION_KEYS = {
  DELETE: ["video", "deleteVideo"],
} as const

export const VIDEO_QUALITY_CRF = 21

export const VIDEO_QUERY_KEYS = {
  ALL: ["video"],
  LIST: ["video", "getVideos"],
  PLAYBACK: ["video", "getVideoPlayback"],
} as const

export const VIDEO_SIZE_FORMAT = { maximumFractionDigits: 1, style: "unit", unit: "megabyte" } as const
export const VIDEO_TITLE_MAX_LENGTH = 255
export const VTT_MILLISECONDS_PAD = 3
export const VTT_TIME_PAD = 2
export const WEBP_EFFORT = 6
export const WEBVTT_SIGNATURE = "WEBVTT"
