import { APP_DOMAIN, APP_PREVIEW_DOMAIN, APP_SLUG, APP_WORKERS_DEV_DOMAIN } from "../../../presentation/branding/index.ts"
import { DEV_SERVER_ORIGIN } from "./local-server.ts"

export const CACHE_CONTROL_HEADER = "Cache-Control"
export const CONTENT_LENGTH_HEADER = "content-length"

export const CONTENT_SECURITY_POLICY = {
  BASE_URI: "base-uri 'none'",
  FRAME_ANCESTORS: "frame-ancestors 'none'",
  OBJECT_SRC: "object-src 'none'",
  SCRIPT_FALLBACKS: "'strict-dynamic' 'unsafe-inline' https:",
} as const

export const BASE_CONTENT_SECURITY_POLICY = [
  CONTENT_SECURITY_POLICY.BASE_URI,
  CONTENT_SECURITY_POLICY.FRAME_ANCESTORS,
  CONTENT_SECURITY_POLICY.OBJECT_SRC,
].join("; ")

export const CONTENT_TYPE = {
  AVIF: "image/avif",
  CSV: "text/csv",
  FORM: "application/x-www-form-urlencoded",
  HLS_PLAYLIST: "application/vnd.apple.mpegurl",
  HTML: "text/html",
  ICO: "image/vnd.microsoft.icon",
  JAVASCRIPT: "text/javascript",
  JPEG: "image/jpeg",
  JSON: "application/json",
  LD_JSON: "application/ld+json",
  MARKDOWN: "text/markdown",
  MP4: "video/mp4",
  MP4_SEGMENT: "video/iso.segment",
  PDF: "application/pdf",
  PLAIN_TEXT: "text/plain",
  PNG: "image/png",
  RSS: "application/rss+xml",
  SVG: "image/svg+xml",
  VTT: "text/vtt",
  WEBP: "image/webp",
  WEB_MANIFEST: "application/manifest+json",
  WOFF2: "font/woff2",
  XML: "application/xml",
  ZIP: "application/zip",
} as const

export const COUNTRY_HEADER = "cf-ipcountry"

export const ENVIRONMENT = {
  DEVELOPMENT: "development",
  PREVIEW: "preview",
  PRODUCTION: "production",
  TEST: "test",
} as const

export type Environment = (typeof ENVIRONMENT)[keyof typeof ENVIRONMENT]

export const DEPLOYED_HOSTS = {
  [ENVIRONMENT.PREVIEW]: APP_PREVIEW_DOMAIN,
  [ENVIRONMENT.PRODUCTION]: APP_DOMAIN,
} as const

export const FETCH_METADATA = {
  DEST: "Sec-Fetch-Dest",
  MODE: "Sec-Fetch-Mode",
  SITE: "Sec-Fetch-Site",
} as const

export const FETCH_SITE = {
  CROSS_SITE: "cross-site",
  NONE: "none",
  SAME_ORIGIN: "same-origin",
} as const

export const HTTP_METHOD = {
  DELETE: "DELETE",
  GET: "GET",
  HEAD: "HEAD",
  PATCH: "PATCH",
  POST: "POST",
} as const

export const HTTP_STATUS = {
  ACCEPTED: 202,
  BAD_REQUEST: 400,
  CONFLICT: 409,
  CREATED: 201,
  FORBIDDEN: 403,
  FOUND: 302,
  GONE: 410,
  INTERNAL_SERVER_ERROR: 500,
  METHOD_NOT_ALLOWED: 405,
  MOVED_PERMANENTLY: 301,
  NOT_FOUND: 404,
  NOT_MODIFIED: 304,
  NO_CONTENT: 204,
  OK: 200,
  PARTIAL_CONTENT: 206,
  PERMANENT_REDIRECT: 308,
  RANGE_NOT_SATISFIABLE: 416,
  SEE_OTHER: 303,
  SERVICE_UNAVAILABLE: 503,
  TEMPORARY_REDIRECT: 307,
  TOO_MANY_REQUESTS: 429,
  UNAUTHORIZED: 401,
  UNPROCESSABLE_CONTENT: 422,
} as const

export const IMMUTABLE_CACHE_SECONDS = 31_536_000

export const CACHE_CONTROL = {
  DAILY: "public, max-age=86400, stale-while-revalidate=604800",
  HOURLY: "public, max-age=3600",
  IMMUTABLE: `public, max-age=${IMMUTABLE_CACHE_SECONDS}, immutable`,
  NO_STORE: "no-store",
  PRIVATE: "private, no-store",
  PRIVATE_IMMUTABLE: "private, max-age=86400, immutable",
  REVALIDATE: "private, no-cache",
} as const

export const IP_ADDRESS_HEADER = "cf-connecting-ip"
export const NONCE_LENGTH = 32
export const PREVIEW_WORKER = `${APP_SLUG}-preview`
export const PREVIEW_ALIAS_HOST_PATTERN = `pr-*-${PREVIEW_WORKER}.${APP_WORKERS_DEV_DOMAIN}`
export const READ_METHODS: readonly string[] = [HTTP_METHOD.GET, HTTP_METHOD.HEAD]

export const SECURITY_HEADER = {
  CONTENT_SECURITY_POLICY: "Content-Security-Policy",
  CONTENT_TYPE_OPTIONS: "X-Content-Type-Options",
  CROSS_ORIGIN_OPENER_POLICY: "Cross-Origin-Opener-Policy",
  FRAME_OPTIONS: "X-Frame-Options",
  PERMISSIONS_POLICY: "Permissions-Policy",
  REFERRER_POLICY: "Referrer-Policy",
  STRICT_TRANSPORT_SECURITY: "Strict-Transport-Security",
} as const

export const HTTPS_SECURITY_HEADERS = {
  [SECURITY_HEADER.STRICT_TRANSPORT_SECURITY]: "max-age=63072000; includeSubDomains; preload",
} as const

export const SECURITY_HEADERS = {
  [SECURITY_HEADER.CONTENT_SECURITY_POLICY]: BASE_CONTENT_SECURITY_POLICY,
  [SECURITY_HEADER.CROSS_ORIGIN_OPENER_POLICY]: "same-origin",
  [SECURITY_HEADER.PERMISSIONS_POLICY]: "camera=(), geolocation=(), microphone=()",
  [SECURITY_HEADER.REFERRER_POLICY]: "strict-origin-when-cross-origin",
  [SECURITY_HEADER.CONTENT_TYPE_OPTIONS]: "nosniff",
  [SECURITY_HEADER.FRAME_OPTIONS]: "DENY",
} as const

export const SELF_FRAMING = {
  FRAME_ANCESTORS: "frame-ancestors 'self'",
  FRAME_OPTIONS: "SAMEORIGIN",
} as const

export const SITE_ORIGINS = {
  [ENVIRONMENT.DEVELOPMENT]: DEV_SERVER_ORIGIN,
  [ENVIRONMENT.PREVIEW]: `https://${DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]}`,
  [ENVIRONMENT.PRODUCTION]: `https://${DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]}`,
} as const
