export const BUILD_FILES_DIRECTORY = "_build"

export const BUILD_FILES_PATH_PREFIX = `/${BUILD_FILES_DIRECTORY}/`

export const FONTS_PATH_PREFIX = "/fonts/"

export const IMAGES_PATH_PREFIX = "/images/"

export const MEDIA_PATH_PREFIX = "/media"

export const IMMUTABLE_FILE_PATH_PREFIXES = [BUILD_FILES_PATH_PREFIX, FONTS_PATH_PREFIX] as const

export const IMMUTABLE_CACHE_SECONDS = 31_536_000

export const IMMUTABLE_CACHE_CONTROL = `public, max-age=${String(IMMUTABLE_CACHE_SECONDS)}, immutable`

export const MISSING_FILE_CACHE_CONTROL = "no-store"

export const PERSONAL_CACHE_CONTROL = "private, no-store"

export const DOCUMENT_FILE_NAME = "index.html"

export const MISSING_FILE_RECOVERY_RETRIES = 3

export const MISSING_FILE_RECOVERY_RETRY_DELAY_MS = 2000
