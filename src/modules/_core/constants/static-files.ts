const DIRECTORY = {
  BUILD: "_build",
  BUSINESS_LOGOS: "logos",
  COURSE_COVERS: "covers",
} as const

const PATH_PREFIX = {
  BUILD: `/${DIRECTORY.BUILD}/`,
  BUNDLE: "/bundles",
  BUSINESS_LOGO: `/media/${DIRECTORY.BUSINESS_LOGOS}`,
  COURSE_COVER: `/media/${DIRECTORY.COURSE_COVERS}`,
  FONTS: "/fonts/",
  IMAGES: "/images/",
  LESSON_ATTACHMENT: "/media/downloads",
  MEDIA: "/media",
} as const

export const STATIC_FILES = {
  DIRECTORY,
  DOCUMENT_FILE_NAME: "index.html",
  IMMUTABLE_PATH_PREFIXES: [PATH_PREFIX.BUILD, PATH_PREFIX.FONTS],
  MISSING_FILE_RECOVERY: {
    keyPrefix: "missing-file-recovery:",
    retries: 3,
    retryDelay: 2000,
    scripts: `script[type="module"][src^="${PATH_PREFIX.BUILD}"]`,
    stylesheets: `link[rel="stylesheet"][data-precedence][href^="${PATH_PREFIX.BUILD}"]`,
  },
  PATH_PREFIX,
} as const
