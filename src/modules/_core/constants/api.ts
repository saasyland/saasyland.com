import { LOCAL_HOSTS, TEST_HOSTS } from "../../../data/local-server.ts"
import { APP_DOMAIN, APP_PREVIEW_DOMAIN, APP_SLUG, APP_WORKERS_DEV_DOMAIN } from "../../../presentation/branding/index.ts"

export const HTTP_STATUS = {
  ACCEPTED: 202,
  BAD_REQUEST: 400,
  CONFLICT: 409,
  CREATED: 201,
  FORBIDDEN: 403,
  FOUND: 302,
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
  SERVICE_UNAVAILABLE: 503,
  TEMPORARY_REDIRECT: 307,
  TOO_MANY_REQUESTS: 429,
  UNAUTHORIZED: 401,
  UNPROCESSABLE_CONTENT: 422,
} as const

export const HTTP_METHOD = {
  GET: "GET",
  HEAD: "HEAD",
  PATCH: "PATCH",
  POST: "POST",
} as const

export const CONTENT_TYPE = {
  AVIF: "image/avif",
  CSV: "text/csv",
  HLS_PLAYLIST: "application/vnd.apple.mpegurl",
  HTML: "text/html",
  ICO: "image/vnd.microsoft.icon",
  JAVASCRIPT: "text/javascript",
  JPEG: "image/jpeg",
  JSON: "application/json",
  MARKDOWN: "text/markdown",
  MP4: "video/mp4",
  MP4_SEGMENT: "video/iso.segment",
  PDF: "application/pdf",
  PLAIN_TEXT: "text/plain",
  PNG: "image/png",
  SVG: "image/svg+xml",
  VTT: "text/vtt",
  WEBP: "image/webp",
  WEB_MANIFEST: "application/manifest+json",
  XML: "application/xml",
  ZIP: "application/zip",
} as const

export const withUtf8Charset = (contentType: string): string => `${contentType}; charset=utf-8`

export const COUNTRY_HEADER = "cf-ipcountry"

export const IP_ADDRESS_HEADER = "cf-connecting-ip"

export const CONTENT_SECURITY_POLICY = {
  BASE_URI: "base-uri 'none'",
  FRAME_ANCESTORS: "frame-ancestors 'none'",
  OBJECT_SRC: "object-src 'none'",
  SCRIPT_FALLBACKS: "'strict-dynamic' 'unsafe-inline' https:",
} as const

export const SECURITY_HEADER = {
  CONTENT_SECURITY_POLICY: "Content-Security-Policy",
  CONTENT_TYPE_OPTIONS: "X-Content-Type-Options",
  CROSS_ORIGIN_OPENER_POLICY: "Cross-Origin-Opener-Policy",
  FRAME_OPTIONS: "X-Frame-Options",
  PERMISSIONS_POLICY: "Permissions-Policy",
  REFERRER_POLICY: "Referrer-Policy",
  STRICT_TRANSPORT_SECURITY: "Strict-Transport-Security",
} as const

export const SECURITY_HEADERS = {
  [SECURITY_HEADER.CONTENT_SECURITY_POLICY]: [
    CONTENT_SECURITY_POLICY.BASE_URI,
    CONTENT_SECURITY_POLICY.FRAME_ANCESTORS,
    CONTENT_SECURITY_POLICY.OBJECT_SRC,
  ].join("; "),
  [SECURITY_HEADER.CROSS_ORIGIN_OPENER_POLICY]: "same-origin",
  [SECURITY_HEADER.PERMISSIONS_POLICY]: "camera=(), geolocation=(), microphone=()",
  [SECURITY_HEADER.REFERRER_POLICY]: "strict-origin-when-cross-origin",
  [SECURITY_HEADER.CONTENT_TYPE_OPTIONS]: "nosniff",
  [SECURITY_HEADER.FRAME_OPTIONS]: "DENY",
} as const

export const HTTPS_SECURITY_HEADERS = {
  [SECURITY_HEADER.STRICT_TRANSPORT_SECURITY]: "max-age=31536000; includeSubDomains",
} as const

export const SELF_FRAMING = {
  FRAME_ANCESTORS: "frame-ancestors 'self'",
  FRAME_OPTIONS: "SAMEORIGIN",
} as const

export const ENVIRONMENT = {
  DEVELOPMENT: "development",
  PREVIEW: "preview",
  PRODUCTION: "production",
  TEST: "test",
} as const

export const DEPLOYED_HOSTS = {
  [ENVIRONMENT.PREVIEW]: APP_PREVIEW_DOMAIN,
  [ENVIRONMENT.PRODUCTION]: APP_DOMAIN,
} as const

const LOCAL_MODES = new Set<string>([ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.TEST])

const HOSTS_BY_MODE: Readonly<Record<string, readonly string[]>> = {
  [ENVIRONMENT.PREVIEW]: [DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]],
  [ENVIRONMENT.PRODUCTION]: [DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]],
  [ENVIRONMENT.TEST]: TEST_HOSTS,
}

export const isLocalMode = (mode: string): boolean => LOCAL_MODES.has(mode)

export const appHostsForMode = (mode: string): string[] => [...(HOSTS_BY_MODE[mode] ?? LOCAL_HOSTS)]

export const PREVIEW_WORKER = `${APP_SLUG}-preview`

export const PREVIEW_ALIAS_HOST_PATTERN = `pr-*-${PREVIEW_WORKER}.${APP_WORKERS_DEV_DOMAIN}`

const HOST_WILDCARD = "*"
const HOST_LABEL_CHARACTERS = "[a-z0-9-]+"
const ESCAPED_DOT = String.raw`\.`

const ALIAS_HOSTS_BY_MODE: Readonly<Record<string, readonly string[]>> = {
  [ENVIRONMENT.PREVIEW]: [PREVIEW_ALIAS_HOST_PATTERN],
}

export const requestHostsForMode = (mode: string): string[] => [...appHostsForMode(mode), ...(ALIAS_HOSTS_BY_MODE[mode] ?? [])]

const hostPattern = (pattern: string): RegExp =>
  new RegExp(`^${pattern.replaceAll(".", ESCAPED_DOT).replaceAll(HOST_WILDCARD, HOST_LABEL_CHARACTERS)}$`, "u")

export const isRequestHost = (mode: string, host: string): boolean =>
  requestHostsForMode(mode).some((pattern) => hostPattern(pattern).test(host.toLowerCase()))
