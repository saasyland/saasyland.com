import { APP_SLUG } from "~/src/presentation/branding"

const HEIGHT = {
  FULL_HD: 1080,
  HD: 720,
  SD: 360,
} as const

const POSTER_WIDTH = {
  LARGE: 1920,
  SMALL: 960,
} as const

const FILES = {
  MASTER_PLAYLIST: "master.m3u8",
  POSTER: "poster.webp",
  POSTER_SMALL: `poster-${POSTER_WIDTH.SMALL}.webp`,
  STORYBOARD_IMAGE: "storyboard.webp",
  STORYBOARD_TRACK: "storyboard.vtt",
} as const

export const VIDEO = {
  AUDIO: {
    BITRATE: "128k",
    CHANNELS: "2",
    RENDITION: "audio",
    SAMPLE_RATE: "48000",
  },
  BITS_PER_PIXEL_SECOND: 2.4,
  BUFFER_TO_RATE_RATIO: 2,
  BYTE_RANGE: /^bytes=(?<start>\d*)-(?<end>\d*)$/u,
  DISTINCT_RENDITION_RATIO: 0.9,
  EVEN: 2,
  FILES,
  HEIGHT,
  IMAGE_QUALITY: { POSTER: 80, STORYBOARD: 70 },
  KEYFRAME_SECONDS: 2,
  KEY_PREFIX: "videos",
  KILOBITS: 1000,
  LIBRARY_PAGE_SIZE: 100,
  LOWER_RENDITION_HEIGHTS: [HEIGHT.FULL_HD, HEIGHT.HD, HEIGHT.SD],
  MAX_RENDITION_HEIGHT: 1440,
  MEDIA: {
    BINDING: "MEDIA",
    EDGE_CACHE_NAME: "media",
    EDGE_CACHE_PATH: "/media/_",
    REQUEST: /^\/media\/(?<expires>[\da-z]{1,10})\.(?<signature>[\da-f]{64})\/(?<videoId>[\da-f-]{36})\/(?<file>[\w./-]+)$/u,
  },
  MUTATION_KEYS: {
    DELETE: ["video", "deleteVideo"],
  },
  PLAYBACK: {
    SIGNING_INFO: `${APP_SLUG}:video-playback`,
    TTL_SECONDS: 21_600,
  },
  POSTER: {
    POSITION: 0.1,
    SMALL_WIDTH: POSTER_WIDTH.SMALL,
    VARIANTS: [
      { file: FILES.POSTER, width: POSTER_WIDTH.LARGE },
      { file: FILES.POSTER_SMALL, width: POSTER_WIDTH.SMALL },
    ],
    WIDTH: POSTER_WIDTH.LARGE,
  },
  QUALITY_CRF: 21,
  QUERY_KEYS: {
    ALL: ["video"],
    LIST: ["video", "getVideos"],
    PLAYBACK: ["video", "getVideoPlayback"],
  },
  SEGMENT_SECONDS: 6,
  STORYBOARD: {
    COLUMNS: 10,
    MAX_FRAMES: 600,
    MIN_INTERVAL_SECONDS: 2,
    TILE_BOX: 240,
  },
  TITLE_MAX_LENGTH: 255,
  VTT: {
    MILLISECONDS_PAD: 3,
    SIGNATURE: "WEBVTT",
    TIME_PAD: 2,
  },
  WEBP_EFFORT: 6,
} as const
