import * as zod from "zod"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { SESSION_LIFETIME } from "~/src/modules/session/session.constants"
import type { Session } from "~/src/modules/session/session.types"

interface SessionDevice {
  readonly browser: string
  readonly isMobile: boolean
  readonly os: string
}

const MOBILE_USER_AGENT_PATTERN = /mobile|iphone|android|ipad|ipod/iu

interface UserAgentPattern {
  readonly name: string
  readonly pattern: RegExp
}

const BROWSERS: readonly UserAgentPattern[] = [
  { name: "Edge", pattern: /\bEdg(?:e|A|iOS)?\//u },
  { name: "Opera", pattern: /\b(?:OPR|Opera)\//u },
  { name: "Samsung Internet", pattern: /\bSamsungBrowser\//u },
  { name: "Vivaldi", pattern: /\bVivaldi\//u },
  { name: "Firefox", pattern: /\b(?:Firefox|FxiOS)\//u },
  { name: "Chrome", pattern: /\b(?:Chrome|CriOS|Chromium)\//u },
  { name: "Safari", pattern: /\bVersion\/[\d.]+(?![\d.]).*\bSafari\//u },
]

const SYSTEMS: readonly UserAgentPattern[] = [
  { name: "iPadOS", pattern: /\biPad\b/u },
  { name: "iOS", pattern: /\b(?:iPhone|iPod)\b/u },
  { name: "Android", pattern: /\bAndroid\b/u },
  { name: "Windows", pattern: /\bWindows\b/u },
  { name: "ChromeOS", pattern: /\bCrOS\b/u },
  { name: "macOS", pattern: /\bMac OS X\b|\bMacintosh\b/u },
  { name: "Linux", pattern: /\bLinux\b/u },
]

const nameIn = ({ patterns, userAgent }: { readonly patterns: readonly UserAgentPattern[]; readonly userAgent: string }): string =>
  patterns.find(({ pattern }) => pattern.test(userAgent))?.name ?? ""

export const sessionDevice = (session: Pick<Session["select"], "userAgent">): SessionDevice => {
  const userAgent = session.userAgent ?? ""

  return {
    browser: nameIn({ patterns: BROWSERS, userAgent }),
    isMobile: MOBILE_USER_AGENT_PATTERN.test(userAgent),
    os: nameIn({ patterns: SYSTEMS, userAgent }),
  }
}

const sessionRefreshSchema = zod.object({
  data: zod.object({ expiresAt: zod.date() }),
  session: zod.object({ createdAt: zod.date() }),
})

export const capSessionExpiry = <Data extends object>({ data, session }: { readonly data: Data; readonly session: unknown }): Data => {
  const refresh = sessionRefreshSchema.safeParse({ data, session })

  if (refresh.success) {
    const end = new Date(refresh.data.session.createdAt.getTime() + SESSION_LIFETIME.ABSOLUTE_SECONDS * MILLISECONDS_PER_SECOND)

    return refresh.data.data.expiresAt > end ? { ...data, expiresAt: end } : data
  }

  return data
}
