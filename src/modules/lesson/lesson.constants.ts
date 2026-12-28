const ACCESS = {
  ACCOUNT: "account",
  PAID: "paid",
  PREVIEW: "preview",
} as const

const FORMAT = {
  TEXT: "text",
  VIDEO: "video",
} as const

const STATUS = {
  DRAFT: "draft",
  PUBLISHED: "published",
} as const

export const LESSON = {
  ACCESS,
  ACCESS_LEVELS: [ACCESS.PREVIEW, ACCESS.ACCOUNT, ACCESS.PAID],
  DESCRIPTION_MAX_LENGTH: 10_000,
  FORMAT,
  FORMATS: [FORMAT.VIDEO, FORMAT.TEXT],
  KEY_MOMENTS_MAX_ITEMS: 40,
  KEY_MOMENT_MAX_SECONDS: 86_400,
  MUTATION_KEYS: {
    CREATE: ["lesson", "createLesson"],
    DELETE: ["lesson", "deleteLesson"],
    REMOVE_VIDEO: ["lesson", "removeLessonVideo"],
    REPLACE_VIDEO: ["lesson", "replaceLessonVideo"],
    SET_FORMAT: ["lesson", "setLessonFormat"],
    UPDATE: ["lesson", "updateLesson"],
  },
  PLAYBACK_STALE_MS: 3_600_000,
  QUERY_KEYS: {
    ALL: ["lesson"],
    DETAIL: ["lesson", "getLesson"],
    PLAYBACK: ["lesson", "getLessonPlayback"],
    PRELOAD: ["lesson", "preloadLesson"],
    SEARCH: ["lesson", "searchLessons"],
    TITLE: ["lesson", "getLessonTitle"],
  },
  SAVED_TOAST_ID: "lesson-saved",
  SECTION_IDS: {
    DESCRIPTION: "lesson-description",
    KEY_MOMENTS: "lesson-key-moments",
    MATERIALS: "lesson-materials",
  },
  SLUG_FIELD: { controlId: "lesson-slug", message: "lessonSlugTaken" },
  STALE_MS: 60_000,
  STATUS,
  STATUSES: [STATUS.DRAFT, STATUS.PUBLISHED],
} as const
