export const CALLBACK_URL_PARAM = "callbackURL"
export const HREF_PATHNAME_REGEX = /^[^?#]*/u
export const LOCALE_MESSAGES_MODULE = "virtual:locale-messages/"
export const LOCALE_SEGMENT_REGEX = /^\/(?<locale>[a-zA-Z-]+)(?:\/|$)/u
export const MESSAGES_CACHING = { gcTime: Infinity, staleTime: Infinity }
export const MESSAGES_QUERY_KEY = "i18n-messages"
export const MESSAGE_FILE_EXTENSION = ".json"
export const NAMESPACE_SEPARATOR = "."
export const PAGE_PATH_REGEX = /^\/(?!(?:api|_serverFn|bundles|media|sitemap[\w-]*\.xml)(?:\/|$))/u
export const RESOLVED_LOCALE_MESSAGES_MODULE = `\0${LOCALE_MESSAGES_MODULE}`
export const TRAILING_SLASHES_REGEX = /(?<=^\/|[^/])\/+$/u
export const X_DEFAULT_HREFLANG = "x-default"
