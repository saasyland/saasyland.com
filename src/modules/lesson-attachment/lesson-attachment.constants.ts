import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME } from "~/src/modules/_core/constants/time"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { fileFormats } from "~/src/lib/files/file-format"

import { APP_SLUG } from "~/src/presentation/branding"

const FILE_TYPES = {
  csv: withUtf8Charset(HTTP.CONTENT_TYPE.CSV),
  jpeg: HTTP.CONTENT_TYPE.JPEG,
  jpg: HTTP.CONTENT_TYPE.JPEG,
  json: HTTP.CONTENT_TYPE.JSON,
  md: withUtf8Charset(HTTP.CONTENT_TYPE.MARKDOWN),
  pdf: HTTP.CONTENT_TYPE.PDF,
  png: HTTP.CONTENT_TYPE.PNG,
  txt: withUtf8Charset(HTTP.CONTENT_TYPE.PLAIN_TEXT),
  webp: HTTP.CONTENT_TYPE.WEBP,
  zip: HTTP.CONTENT_TYPE.ZIP,
} as const

const KIND = {
  FILE: "file",
  LINK: "link",
} as const

export const LESSON_ATTACHMENT = {
  COMBINING_MARKS: /\p{M}/gu,
  DOWNLOAD_TTL_SECONDS: 21_600,
  EXTENSIONS: Object.keys(FILE_TYPES),
  FILE_NAME_MAX_LENGTH: 120,
  FILE_TYPES,
  FORMATS: fileFormats(FILE_TYPES),
  HTTPS_PROTOCOL: "https:",
  HYPHENS_BEFORE_DOT: /(?<!-)-+(?=\.)/gu,
  KEY_PREFIX: "attachments",
  KIND,
  KINDS: [KIND.FILE, KIND.LINK],
  LEADING_SEPARATORS: /^[.-]+/u,
  MAX_MEGABYTES: 25,
  MUTATION_KEYS: {
    CREATE: ["lessonAttachment", "createLessonAttachment"],
    DELETE: ["lessonAttachment", "deleteLessonAttachment"],
    REORDER: ["lessonAttachment", "reorderLessonAttachments"],
    UPDATE: ["lessonAttachment", "updateLessonAttachment"],
    UPLOAD: ["lessonAttachment", "uploadLessonAttachment"],
  },
  SIGNING_INFO: `${APP_SLUG}:lesson-attachment`,
  UNSAFE_CHARACTERS: /[^\w.-]+/gu,
  UPLOAD_FIELDS: {
    FILE: "file",
    LESSON_ID: "lessonId",
    TITLE: "title",
  },
  UPLOAD_RATE_LIMIT: { max: 10, window: TIME.SECONDS_PER_MINUTE },
  URL_MAX_LENGTH: 2048,
} as const
