export const BUILD_FILES_DIRECTORY = "_build"
export const BUILD_FILES_PATH_PREFIX = `/${BUILD_FILES_DIRECTORY}/`
export const BUNDLE_PATH_PREFIX = "/bundles"
export const BUSINESS_LOGOS_DIRECTORY = "logos"
export const COURSE_COVERS_DIRECTORY = "covers"
export const DOCUMENT_FILE_NAME = "index.html"
export const FONTS_PATH_PREFIX = "/fonts/"
export const IMAGES_PATH_PREFIX = "/images/"
export const IMMUTABLE_FILE_PATH_PREFIXES = [BUILD_FILES_PATH_PREFIX, FONTS_PATH_PREFIX] as const
export const MEDIA_PATH_PREFIX = "/media"
export const BUSINESS_LOGO_PATH_PREFIX = `${MEDIA_PATH_PREFIX}/${BUSINESS_LOGOS_DIRECTORY}`
export const COURSE_COVER_PATH_PREFIX = `${MEDIA_PATH_PREFIX}/${COURSE_COVERS_DIRECTORY}`
export const LESSON_ATTACHMENT_PATH_PREFIX = `${MEDIA_PATH_PREFIX}/downloads`

export const MISSING_FILE_RECOVERY = {
  keyPrefix: "missing-file-recovery:",
  retries: 3,
  retryDelay: 2000,
  scripts: `script[type="module"][src^="${BUILD_FILES_PATH_PREFIX}"]`,
  stylesheets: `link[rel="stylesheet"][data-precedence][href^="${BUILD_FILES_PATH_PREFIX}"]`,
} as const
