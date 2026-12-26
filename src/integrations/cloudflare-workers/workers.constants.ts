import { DEPLOYED_HOSTS, ENVIRONMENT, type Environment, PREVIEW_ALIAS_HOST_PATTERN } from "../../modules/_core/constants/api.ts"
import { LOCAL_STATE, TEST_HOSTS } from "../../modules/_core/constants/local-server.ts"
import { ROUTES } from "../../routes.ts"

export const ALIAS_HOSTS_BY_MODE: Readonly<Record<string, readonly string[]>> = {
  [ENVIRONMENT.PREVIEW]: [PREVIEW_ALIAS_HOST_PATTERN],
}

export const BINDING_TYPE = {
  D1: "d1",
  KV: "kv",
  R2: "r2",
  SECRET: "secret",
  TEXT: "text",
} as const

export const ESCAPED_DOT = String.raw`\.`
export const FILE_EXTENSION = /\.\w+$/u

export const HOSTS_BY_MODE: Readonly<Record<string, readonly string[]>> = {
  [ENVIRONMENT.PREVIEW]: [DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]],
  [ENVIRONMENT.PRODUCTION]: [DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]],
  [ENVIRONMENT.TEST]: TEST_HOSTS,
}

export const HOST_LABEL_CHARACTERS = "[a-z0-9-]+"
export const HOST_WILDCARD = "*"
export const LOCALE_PREFIX = /^\/[a-z]{2}-[A-Z]{2}(?=\/|$)/u

export const LOCAL_STATE_ARGUMENTS: Readonly<Record<Environment, readonly string[]>> = {
  [ENVIRONMENT.DEVELOPMENT]: ["--local"],
  [ENVIRONMENT.PREVIEW]: [],
  [ENVIRONMENT.PRODUCTION]: [],
  [ENVIRONMENT.TEST]: ["--local", "--persist-to", LOCAL_STATE.TEST],
}

export const NONCE_ATTRIBUTE = "nonce"
export const SELF_FRAMED_ROUTES: readonly string[] = [ROUTES.PREVIEW.BASE]
export const SERVER_ENTRY_FILE = /[\\/]src[\\/]server\.ts$/u
export const SERVER_FUNCTION_HANDLER = "serverFn"
export const STALE_DOCUMENT_HEADERS = ["Content-Length", "ETag", "Last-Modified"]
