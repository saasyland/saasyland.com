import * as zod from "zod"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { BROWSERS, MOBILE_USER_AGENT_PATTERN, SESSION_LIFETIME, SYSTEMS } from "~/src/modules/session/session.constants"
import type { Session } from "~/src/modules/session/session.types"

interface SessionDevice {
  readonly browser: string
  readonly isMobile: boolean
  readonly os: string
}

interface UserAgentPattern {
  readonly name: string
  readonly pattern: RegExp
}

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
