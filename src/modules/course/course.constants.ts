import { HTTP } from "~/src/modules/_core/constants/http"
import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import { TIME } from "~/src/modules/_core/constants/time"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import { LESSON_ATTACHMENT } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { VIDEO_UPLOAD } from "~/src/modules/video-upload/video-upload.constants"

import { APP_SLUG } from "~/src/presentation/branding"

const COVER_COPY_WIDTH = { LARGE: 960, MEDIUM: 640, SMALL: 480 } as const

const COVER_SIZE = { height: 900, width: 1600 } as const

const COVER_SOURCE_TYPES = {
  avif: HTTP.CONTENT_TYPE.AVIF,
  jpeg: HTTP.CONTENT_TYPE.JPEG,
  png: HTTP.CONTENT_TYPE.PNG,
  webp: HTTP.CONTENT_TYPE.WEBP,
} as const

const CURRICULUM_ROW = {
  CHAPTER: "chapter",
  LESSON: "lesson",
} as const

const ICON = {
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

const KIND = {
  COURSE: "course",
  PROJECT: "project",
  TUTORIAL: "tutorial",
} as const

const LEVEL = {
  ADVANCED: "advanced",
  BEGINNER: "beginner",
  INTERMEDIATE: "intermediate",
} as const

const STATUS = {
  DRAFT: "draft",
  PUBLISHED: "published",
} as const

export const COURSE = {
  COVER: {
    COPY_WIDTH: COVER_COPY_WIDTH,
    EDGE_CACHE_NAME: "covers",
    FIELD_PREFIX: "image-",
    QUALITY: 0.82,
    SIZE: COVER_SIZE,
    SOURCE_TYPES: COVER_SOURCE_TYPES,
    STORED_TYPES: {
      jpg: COVER_SOURCE_TYPES.jpeg,
      webp: COVER_SOURCE_TYPES.webp,
    },
    UPLOAD_RATE_LIMIT: { max: 10, window: TIME.SECONDS_PER_MINUTE },
    WIDTHS: [COVER_COPY_WIDTH.SMALL, COVER_COPY_WIDTH.MEDIUM, COVER_COPY_WIDTH.LARGE, COVER_SIZE.width],
  },
  CURRICULUM_DRAG_TYPES: {
    [CURRICULUM_ROW.CHAPTER]: `application/x-${APP_SLUG}-chapter`,
    [CURRICULUM_ROW.LESSON]: `application/x-${APP_SLUG}-lesson`,
  },
  CURRICULUM_FILE: "content/courses/saasy-land-courses.json",
  CURRICULUM_ROW,
  DOCUMENT: {
    FORMAT: "courses",
    VERSION: 1,
  },
  DOCUMENT_ENTITIES: ["courses", "chapters", "lessons", "links"],
  DOCUMENT_INVALID: { message: "documentInvalid", path: "" },
  DOCUMENT_MAX_LENGTH: 2_000_000,
  DOCUMENT_MEDIA_TYPE: "application/json",
  EDITOR_SCOPE_ID: "course-editor",
  ICON,
  ICONS: [
    ICON.BOOK_OPEN,
    ICON.ROCKET,
    ICON.MAP,
    ICON.BOT,
    ICON.MESSAGES_SQUARE,
    ICON.SCALE,
    ICON.CODE,
    ICON.LAYERS,
    ICON.SHIELD_CHECK,
    ICON.SPARKLES,
  ],
  ID_FIELD: "courseId",
  IMPORT: {
    INVALID: "invalid",
    VALID: "valid",
  },
  IMPORT_PROBLEMS_MAX: 20,
  IMPORT_RATE_LIMIT: { max: 10, window: TIME.SECONDS_PER_MINUTE },
  KIND,
  KINDS: [KIND.COURSE, KIND.TUTORIAL, KIND.PROJECT],
  LEVEL,
  LEVELS: [LEVEL.BEGINNER, LEVEL.INTERMEDIATE, LEVEL.ADVANCED],
  LIMITS: {
    coverMaxMegabytes: 10,
    descriptionMaxLength: LESSON.DESCRIPTION_MAX_LENGTH,
    fileMaxMegabytes: LESSON_ATTACHMENT.MAX_MEGABYTES,
    keyMomentsMaxItems: LESSON.KEY_MOMENTS_MAX_ITEMS,
    listItemMaxLength: LOCALIZED_TEXT.LIST_ITEM_MAX_LENGTH,
    listMaxItems: LOCALIZED_TEXT.LIST_MAX_ITEMS,
    slugMaxLength: ZOD_FIELDS.SLUG_MAX_LENGTH,
    textMaxLength: LOCALIZED_TEXT.MAX_LENGTH,
    videoMaxGigabytes: VIDEO_UPLOAD.MAX_GIGABYTES,
  },
  MODE: {
    ONLINE: "Online",
  },
  MUTATION_KEYS: {
    CREATE: ["course", "createCourse"],
    DELETE: ["course", "deleteCourses"],
    EXPORT: ["course", "exportCourses"],
    IMPORT: ["course", "importCourses"],
    MOVE: ["course", "moveCourse"],
    REMOVE_COVER: ["course", "removeCourseCover"],
    REORDER_CURRICULUM: ["course", "reorderCurriculum"],
    UPDATE: ["course", "updateCourse"],
    UPLOAD_COVER: ["course", "uploadCourseCover"],
  },
  OFFER_CATEGORY: {
    FREE: "Free",
    PAID: "Paid",
    PARTIALLY_FREE: "Partially Free",
  },
  QUERY_KEYS: {
    ALL: ["course"],
    CATALOGUE: ["course", "catalogue"],
    CURRENT: ["course", "getCurrentCourses"],
    DETAIL: ["course", "detail"],
    EDITOR: ["course", "getCourseEditor"],
    LIST: ["course", "getCourses"],
    SEARCH: ["course", "searchCourses"],
    SHOWCASE: ["course", "showcase"],
  },
  SHOWCASE: {
    COURSES: 5,
    LESSONS: 6,
    LESSON_COLUMNS: 2,
    PHONE_LESSONS: 3,
  },
  SLUG_FIELD: { controlId: "course-slug", message: "courseSlugTaken" },
  SORT_COLUMNS: ["kind", "status", "lessons", "updatedAt"],
  STALE_MS: 60_000,
  STATUS,
  STATUSES: [STATUS.DRAFT, STATUS.PUBLISHED],
  TEXT: {
    DESCRIPTION: "description",
    SUMMARY: "summary",
    TITLE: "title",
  },
} as const
