import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { BYTES_PER_MEGABYTE } from "~/src/modules/_core/constants/file-size"
import {
  LOCALIZED_LIST_ITEM_MAX_LENGTH,
  LOCALIZED_LIST_MAX_ITEMS,
  LOCALIZED_TEXT_MAX_LENGTH,
} from "~/src/modules/_core/constants/localized-text"
import { SECONDS_PER_MINUTE } from "~/src/modules/_core/constants/time"
import { SLUG_MAX_LENGTH } from "~/src/modules/_core/constants/zod-fields"
import { LESSON_ATTACHMENT_MAX_MEGABYTES } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { LESSON_DESCRIPTION_MAX_LENGTH, LESSON_KEY_MOMENTS_MAX_ITEMS } from "~/src/modules/lesson/lesson.constants"
import { VIDEO_UPLOAD_MAX_GIGABYTES } from "~/src/modules/video-upload/video-upload.constants"

import { APP_SLUG } from "~/src/presentation/branding"

export const COURSE_COVER_COPY_WIDTH = { LARGE: 960, MEDIUM: 640, SMALL: 480 } as const
export const COURSE_COVER_EDGE_CACHE_NAME = "covers"
export const COURSE_COVER_FIELD_PREFIX = "image-"
export const COURSE_COVER_MAX_MEGABYTES = 10
export const COURSE_COVER_MAX_BYTES = COURSE_COVER_MAX_MEGABYTES * BYTES_PER_MEGABYTE
export const COURSE_COVER_QUALITY = 0.82
export const COURSE_COVER_SIZE = { height: 900, width: 1600 } as const

export const COURSE_COVER_SOURCE_TYPES = {
  avif: CONTENT_TYPE.AVIF,
  jpeg: CONTENT_TYPE.JPEG,
  png: CONTENT_TYPE.PNG,
  webp: CONTENT_TYPE.WEBP,
} as const

export const COURSE_COVER_STORED_TYPES = {
  jpg: COURSE_COVER_SOURCE_TYPES.jpeg,
  webp: COURSE_COVER_SOURCE_TYPES.webp,
} as const

export const COURSE_COVER_UPLOADS_PER_MINUTE = 10
export const COURSE_COVER_UPLOAD_RATE_LIMIT = { max: COURSE_COVER_UPLOADS_PER_MINUTE, window: SECONDS_PER_MINUTE } as const

export const COURSE_COVER_WIDTHS = [
  COURSE_COVER_COPY_WIDTH.SMALL,
  COURSE_COVER_COPY_WIDTH.MEDIUM,
  COURSE_COVER_COPY_WIDTH.LARGE,
  COURSE_COVER_SIZE.width,
] as const

export const COURSE_CURRICULUM_FILE = "content/courses/saasy-land-courses.json"

export const COURSE_DOCUMENT = {
  FORMAT: "courses",
  VERSION: 1,
} as const

export const COURSE_DOCUMENT_ENTITIES = ["courses", "chapters", "lessons", "links"] as const

export type CourseDocumentEntity = (typeof COURSE_DOCUMENT_ENTITIES)[number]

export const COURSE_DOCUMENT_INVALID = { message: "documentInvalid", path: "" }
export const COURSE_DOCUMENT_MAX_LENGTH = 2_000_000
export const COURSE_DOCUMENT_MEDIA_TYPE = "application/json"
export const COURSE_EDITOR_SCOPE_ID = "course-editor"

export const COURSE_ICON = {
  BOOK_OPEN: "book-open",
  BOT: "bot",
  CODE: "code",
  LAYERS: "layers",
  MAP: "map",
  MESSAGES_SQUARE: "messages-square",
  ROCKET: "rocket",
  SCALE: "scale",
  SHIELD_CHECK: "shield-check",
  SPARKLES: "sparkles",
} as const

export const COURSE_ICONS = [
  COURSE_ICON.BOOK_OPEN,
  COURSE_ICON.ROCKET,
  COURSE_ICON.MAP,
  COURSE_ICON.BOT,
  COURSE_ICON.MESSAGES_SQUARE,
  COURSE_ICON.SCALE,
  COURSE_ICON.CODE,
  COURSE_ICON.LAYERS,
  COURSE_ICON.SHIELD_CHECK,
  COURSE_ICON.SPARKLES,
] as const

export type CourseIcon = (typeof COURSE_ICONS)[number]

export const COURSE_ID_FIELD = "courseId"

export const COURSE_IMPORT = {
  INVALID: "invalid",
  VALID: "valid",
} as const

export const COURSE_IMPORTS_PER_MINUTE = 10
export const COURSE_IMPORT_PROBLEMS_MAX = 20
export const COURSE_IMPORT_RATE_LIMIT = { max: COURSE_IMPORTS_PER_MINUTE, window: SECONDS_PER_MINUTE } as const

export const COURSE_KIND = {
  COURSE: "course",
  PROJECT: "project",
  TUTORIAL: "tutorial",
} as const

export const COURSE_KINDS = [COURSE_KIND.COURSE, COURSE_KIND.TUTORIAL, COURSE_KIND.PROJECT] as const

export const COURSE_LEVEL = {
  ADVANCED: "advanced",
  BEGINNER: "beginner",
  INTERMEDIATE: "intermediate",
} as const

export const COURSE_LEVELS = [COURSE_LEVEL.BEGINNER, COURSE_LEVEL.INTERMEDIATE, COURSE_LEVEL.ADVANCED] as const

export const COURSE_MODE = {
  ONLINE: "Online",
} as const

export const COURSE_MUTATION_KEYS = {
  CREATE: ["course", "createCourse"],
  DELETE: ["course", "deleteCourses"],
  EXPORT: ["course", "exportCourses"],
  IMPORT: ["course", "importCourses"],
  MOVE: ["course", "moveCourse"],
  REMOVE_COVER: ["course", "removeCourseCover"],
  REORDER_CURRICULUM: ["course", "reorderCurriculum"],
  UPDATE: ["course", "updateCourse"],
  UPLOAD_COVER: ["course", "uploadCourseCover"],
} as const

export const COURSE_OFFER_CATEGORY = {
  FREE: "Free",
  PAID: "Paid",
  PARTIALLY_FREE: "Partially Free",
} as const

export const COURSE_QUERY_KEYS = {
  ALL: ["course"],
  CATALOGUE: ["course", "catalogue"],
  CURRENT: ["course", "getCurrentCourses"],
  DETAIL: ["course", "detail"],
  EDITOR: ["course", "getCourseEditor"],
  LIST: ["course", "getCourses"],
  SEARCH: ["course", "searchCourses"],
  SHOWCASE: ["course", "showcase"],
} as const

export const COURSE_SORT_COLUMNS = ["kind", "status", "lessons", "updatedAt"] as const
export const COURSE_STALE_MS = 60_000

export const COURSE_STATUS = {
  DRAFT: "draft",
  PUBLISHED: "published",
} as const

export const COURSE_STATUSES = [COURSE_STATUS.DRAFT, COURSE_STATUS.PUBLISHED] as const

export const COURSE_VALIDATION_PARAMS: Record<string, Record<string, number>> = {
  coverTooLarge: { max: COURSE_COVER_MAX_MEGABYTES },
  descriptionTooLong: { max: LESSON_DESCRIPTION_MAX_LENGTH },
  fileTooLarge: { max: LESSON_ATTACHMENT_MAX_MEGABYTES },
  itemTooLong: { max: LOCALIZED_LIST_ITEM_MAX_LENGTH },
  slugTooLong: { max: SLUG_MAX_LENGTH },
  textTooLong: { max: LOCALIZED_TEXT_MAX_LENGTH },
  tooManyItems: { max: LOCALIZED_LIST_MAX_ITEMS },
  tooManyKeyMoments: { max: LESSON_KEY_MOMENTS_MAX_ITEMS },
  videoTooLarge: { max: VIDEO_UPLOAD_MAX_GIGABYTES },
}

export const CURRICULUM_ROW = {
  CHAPTER: "chapter",
  LESSON: "lesson",
} as const

export const CURRICULUM_DRAG_TYPES = {
  [CURRICULUM_ROW.CHAPTER]: `application/x-${APP_SLUG}-chapter`,
  [CURRICULUM_ROW.LESSON]: `application/x-${APP_SLUG}-lesson`,
} as const

export const DROP_POSITION = {
  AFTER: "after",
  BEFORE: "before",
  ON: "on",
} as const

const SHOWCASE_LESSON_COLUMNS = 2

const SHOWCASE_LESSON_ROWS = 3

export const COURSE_SHOWCASE = {
  COURSES: 5,
  LESSONS: SHOWCASE_LESSON_COLUMNS * SHOWCASE_LESSON_ROWS,
  LESSON_COLUMNS: SHOWCASE_LESSON_COLUMNS,
  PHONE_LESSONS: SHOWCASE_LESSON_ROWS,
} as const
