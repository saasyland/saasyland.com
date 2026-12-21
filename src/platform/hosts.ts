import { DEV_SERVER_ORIGIN, LOCAL_HOSTS, TEST_HOSTS } from "~/src/platform/local-server"

import { DEPLOYED_HOSTS, ENVIRONMENT, PREVIEW_ALIAS_HOST_PATTERN } from "~/src/modules/_core/constants/api"

const LOCAL_MODES = new Set<string>([ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.TEST])

const HOSTS_BY_MODE: Readonly<Record<string, readonly string[]>> = {
  [ENVIRONMENT.PREVIEW]: [DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]],
  [ENVIRONMENT.PRODUCTION]: [DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]],
  [ENVIRONMENT.TEST]: TEST_HOSTS,
}

export const SITE_ORIGINS = {
  [ENVIRONMENT.DEVELOPMENT]: DEV_SERVER_ORIGIN,
  [ENVIRONMENT.PREVIEW]: `https://${DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]}`,
  [ENVIRONMENT.PRODUCTION]: `https://${DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]}`,
} as const

export const isLocalMode = (mode: string): boolean => LOCAL_MODES.has(mode)

export const appHostsForMode = (mode: string): string[] => [...(HOSTS_BY_MODE[mode] ?? LOCAL_HOSTS)]

const HOST_WILDCARD = "*"

const HOST_LABEL_CHARACTERS = "[a-z0-9-]+"

const ESCAPED_DOT = String.raw`\.`

const ALIAS_HOSTS_BY_MODE: Readonly<Record<string, readonly string[]>> = {
  [ENVIRONMENT.PREVIEW]: [PREVIEW_ALIAS_HOST_PATTERN],
}

export const requestHostsForMode = (mode: string): string[] => [...appHostsForMode(mode), ...(ALIAS_HOSTS_BY_MODE[mode] ?? [])]

const hostPattern = (pattern: string): RegExp =>
  new RegExp(`^${pattern.replaceAll(".", ESCAPED_DOT).replaceAll(HOST_WILDCARD, HOST_LABEL_CHARACTERS)}$`, "u")

export const isRequestHost = ({ host, mode }: { readonly host: string; readonly mode: string }): boolean =>
  requestHostsForMode(mode).some((pattern) => hostPattern(pattern).test(host.toLowerCase()))
