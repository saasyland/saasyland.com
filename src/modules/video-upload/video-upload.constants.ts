import { FILE_SIZE } from "~/src/modules/_core/constants/file-size"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME } from "~/src/modules/_core/constants/time"

const FAILURE = {
  ENCODING: "encoding",
  UNREADABLE: "unreadable",
} as const

const FILE_TYPES = {
  m4v: { contentType: "video/x-m4v", name: "M4V" },
  mkv: { contentType: "video/x-matroska", name: "MKV" },
  mov: { contentType: "video/quicktime", name: "MOV" },
  mp4: { contentType: HTTP.CONTENT_TYPE.MP4, name: "MP4" },
  webm: { contentType: "video/webm", name: "WebM" },
} as const

const PART_MEGABYTES = 10

const STATUS = {
  ENCODING: "encoding",
  FAILED: "failed",
  QUEUED: "queued",
  UPLOADING: "uploading",
} as const

export const VIDEO_UPLOAD = {
  ACCEPTED_TYPES: [
    ...Object.keys(FILE_TYPES).map((extension) => `.${extension}`),
    ...Object.values(FILE_TYPES).map(({ contentType }) => contentType),
  ],
  CONCURRENCY: 3,
  EXTENSIONS: Object.keys(FILE_TYPES),
  FAILURE,
  FAILURES: [FAILURE.UNREADABLE, FAILURE.ENCODING],
  FILE_TYPES,
  FORMATS: Object.entries(FILE_TYPES).map(([extension, { contentType }]) => ({
    contentType,
    extension,
  })),
  FORMAT_NAMES: Object.values(FILE_TYPES).map(({ name }) => name),
  KEY_PREFIX: "uploads",
  LOCAL_UPLOAD_PHASE: {
    FAILED: "failed",
    UPLOADING: "uploading",
  },
  MAX_GIGABYTES: 10,
  MUTATION_KEYS: {
    CANCEL: ["videoUpload", "cancelVideoUpload"],
    COMPLETE: ["videoUpload", "completeVideoUpload"],
    RETRY: ["videoUpload", "retryVideoUpload"],
    START: ["videoUpload", "startVideoUpload"],
    UPLOAD_PART: ["videoUpload", "uploadVideoPart"],
  },
  PART: {
    ATTEMPTS: 3,
    BYTES: PART_MEGABYTES * FILE_SIZE.BYTES_PER_MEGABYTE,
    FIELDS: {
      PART: "part",
      PART_NUMBER: "partNumber",
      UPLOAD_ID: "uploadId",
    },
    FIRST_NUMBER: 1,
    MEGABYTES: PART_MEGABYTES,
  },
  POLL_MS: 5000,
  RATE_LIMIT: { max: 10, window: TIME.SECONDS_PER_MINUTE },
  RETRY_DELAY_MS: 1000,
  SOURCE_NAME: "source",
  STATUS,
  STATUSES: [STATUS.UPLOADING, STATUS.QUEUED, STATUS.ENCODING, STATUS.FAILED],
} as const
