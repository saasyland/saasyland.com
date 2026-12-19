export const BUILD_FILES_DIRECTORY = "_build"

export const BUILD_FILES_PATH_PREFIX = `/${BUILD_FILES_DIRECTORY}/`

export const FONTS_PATH_PREFIX = "/fonts/"

export const IMAGES_PATH_PREFIX = "/images/"

export const MEDIA_PATH_PREFIX = "/media"

export const IMMUTABLE_FILE_PATH_PREFIXES = [BUILD_FILES_PATH_PREFIX, FONTS_PATH_PREFIX] as const

export const DOCUMENT_FILE_NAME = "index.html"

export const MISSING_FILE_RECOVERY_RETRIES = 3

export const MISSING_FILE_RECOVERY_RETRY_DELAY_MS = 2000
