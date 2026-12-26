import {
  ALIAS_HOSTS_BY_MODE,
  ESCAPED_DOT,
  HOSTS_BY_MODE,
  HOST_LABEL_CHARACTERS,
  HOST_WILDCARD,
} from "~/src/integrations/cloudflare-workers/workers.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { LOCAL_HOSTS } from "~/src/modules/_core/constants/local-server"

const LOCAL_MODES = new Set<string>([ENVIRONMENT.DEVELOPMENT, ENVIRONMENT.TEST])

export const isLocalMode = (mode: string): boolean => LOCAL_MODES.has(mode)

export const appHostsForMode = (mode: string): string[] => [...(HOSTS_BY_MODE[mode] ?? LOCAL_HOSTS)]

export const requestHostsForMode = (mode: string): string[] => [...appHostsForMode(mode), ...(ALIAS_HOSTS_BY_MODE[mode] ?? [])]

const hostPattern = (pattern: string): RegExp =>
  new RegExp(`^${pattern.replaceAll(".", ESCAPED_DOT).replaceAll(HOST_WILDCARD, HOST_LABEL_CHARACTERS)}$`, "u")

export const isRequestHost = ({ host, mode }: { readonly host: string; readonly mode: string }): boolean =>
  requestHostsForMode(mode).some((pattern) => hostPattern(pattern).test(host.toLowerCase()))
