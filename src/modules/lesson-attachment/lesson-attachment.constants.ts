import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { BYTES_PER_MEGABYTE } from "~/src/modules/_core/constants/file-size"
import { SECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { fileFormats } from "~/src/lib/files/file-format"

import { APP_SLUG } from "~/src/presentation/branding"

export const COMBINING_MARKS = /\p{M}/gu
export const HTTPS_PROTOCOL = "https:"
export const HYPHENS_BEFORE_DOT = /(?<!-)-+(?=\.)/gu
export const LEADING_SEPARATORS = /^[.-]+/u
export const LESSON_ATTACHMENT_DOWNLOAD_TTL_SECONDS = 21_600
export const LESSON_ATTACHMENT_FILE_NAME_MAX_LENGTH = 120

export const LESSON_ATTACHMENT_FILE_TYPES = {
  csv: withUtf8Charset(CONTENT_TYPE.CSV),
  jpeg: CONTENT_TYPE.JPEG,
  jpg: CONTENT_TYPE.JPEG,
  json: CONTENT_TYPE.JSON,
  md: withUtf8Charset(CONTENT_TYPE.MARKDOWN),
  pdf: CONTENT_TYPE.PDF,
  png: CONTENT_TYPE.PNG,
  txt: withUtf8Charset(CONTENT_TYPE.PLAIN_TEXT),
  webp: CONTENT_TYPE.WEBP,
  zip: CONTENT_TYPE.ZIP,
} as const

export const LESSON_ATTACHMENT_EXTENSIONS = Object.keys(LESSON_ATTACHMENT_FILE_TYPES)
export const LESSON_ATTACHMENT_FORMATS = fileFormats(LESSON_ATTACHMENT_FILE_TYPES)
export const LESSON_ATTACHMENT_KEY_PREFIX = "attachments"

export const LESSON_ATTACHMENT_KIND = {
  FILE: "file",
  LINK: "link",
} as const

export const LESSON_ATTACHMENT_KINDS = [LESSON_ATTACHMENT_KIND.FILE, LESSON_ATTACHMENT_KIND.LINK] as const
export const LESSON_ATTACHMENT_MAX_MEGABYTES = 25
export const LESSON_ATTACHMENT_MAX_BYTES = LESSON_ATTACHMENT_MAX_MEGABYTES * BYTES_PER_MEGABYTE

export const LESSON_ATTACHMENT_MUTATION_KEYS = {
  CREATE: ["lessonAttachment", "createLessonAttachment"],
  DELETE: ["lessonAttachment", "deleteLessonAttachment"],
  REORDER: ["lessonAttachment", "reorderLessonAttachments"],
  UPDATE: ["lessonAttachment", "updateLessonAttachment"],
  UPLOAD: ["lessonAttachment", "uploadLessonAttachment"],
} as const

export const LESSON_ATTACHMENT_SIGNING_INFO = `${APP_SLUG}:lesson-attachment`
export const LESSON_ATTACHMENT_UPLOADS_PER_MINUTE = 10
export const LESSON_ATTACHMENT_UPLOAD_RATE_LIMIT = { max: LESSON_ATTACHMENT_UPLOADS_PER_MINUTE, window: SECONDS_PER_MINUTE } as const
export const LESSON_ATTACHMENT_URL_MAX_LENGTH = 2048
export const UNSAFE_CHARACTERS = /[^\w.-]+/gu

export const UPLOAD_FIELDS = {
  FILE: "file",
  LESSON_ID: "lessonId",
  TITLE: "title",
} as const
