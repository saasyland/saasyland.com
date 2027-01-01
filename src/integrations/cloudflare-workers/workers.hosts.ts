import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"

import { APP_DOMAIN, APP_PREVIEW_DOMAIN } from "~/src/presentation/branding"

const LOCAL_MODES = new Set<string>([ENVIRONMENT.NAME.DEVELOPMENT, ENVIRONMENT.NAME.TEST])

export const isLocalMode = (mode: string): boolean => LOCAL_MODES.has(mode)

const localHosts = (ports: readonly number[]): string[] =>
  ports.flatMap((port) => [`${LOCAL_SERVER.ADDRESS.NAME}:${port}`, `${LOCAL_SERVER.ADDRESS.HOST}:${port}`])

const HOSTS_BY_MODE: ReadonlyMap<string, readonly string[]> = new Map([
  [ENVIRONMENT.NAME.PREVIEW, [APP_PREVIEW_DOMAIN]],
  [ENVIRONMENT.NAME.PRODUCTION, [APP_DOMAIN]],
  [ENVIRONMENT.NAME.TEST, localHosts([LOCAL_SERVER.ADDRESS.PORT, ...LOCAL_SERVER.TEST_PORT_LIST])],
])

const ORIGIN_BY_MODE: ReadonlyMap<string, string> = new Map(Object.entries(ENVIRONMENT.SITE_ORIGINS))

export const siteOriginForMode = (mode: string): string => ORIGIN_BY_MODE.get(mode) ?? LOCAL_SERVER.DEV_ORIGIN

export const appHostsForMode = (mode: string): string[] => [...(HOSTS_BY_MODE.get(mode) ?? localHosts([LOCAL_SERVER.ADDRESS.PORT]))]

export const requestHostsForMode = (mode: string): string[] =>
  mode === ENVIRONMENT.NAME.PREVIEW ? [...appHostsForMode(mode), ENVIRONMENT.PREVIEW.ALIAS_HOST_PATTERN] : appHostsForMode(mode)

const hostPattern = (pattern: string): RegExp =>
  new RegExp(`^${pattern.replaceAll(".", WORKERS.ESCAPED_DOT).replaceAll(WORKERS.HOST_WILDCARD, WORKERS.HOST_LABEL_CHARACTERS)}$`, "u")

export const isRequestHost = ({ host, mode }: { readonly host: string; readonly mode: string }): boolean =>
  requestHostsForMode(mode).some((pattern) => hostPattern(pattern).test(host.toLowerCase()))
