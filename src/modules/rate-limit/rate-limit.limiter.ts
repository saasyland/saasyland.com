import "@tanstack/react-start/server-only"

import { type SQL, count, eq, gt, gte, inArray, lte, not, or, sql } from "drizzle-orm"
import type { BatchResponse } from "drizzle-orm/batch"
import type { SQLiteInsertBase } from "drizzle-orm/sqlite-core"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { EXPIRED_COUNTERS_PER_CLEANUP, RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { rateLimit } from "~/src/modules/rate-limit/rate-limit.schema"

import { sha256Hex } from "~/src/lib/hex"
import { logger } from "~/src/lib/logger"
import { attemptAsync } from "~/src/lib/result"

const FIRST_LIMIT = "first_limit"
const REFUSALS = "refusals"
const RECIPIENT_KEY_PREFIX = "recipient:"

export interface RateLimitInput {
  readonly key: string
  readonly limit: number
  readonly windowSeconds: number
}

export interface RateLimitDecision {
  readonly allowed: boolean
  readonly retryAfter: number
}

const refuses = ({ key, limit, now }: Pick<RateLimitInput, "key" | "limit"> & { readonly now: Date }): SQL =>
  sql`(${eq(rateLimit.key, key)} and ${gt(rateLimit.expiresAt, now)} and ${gte(rateLimit.attempts, limit)})`

const windowEnd = ({ now, windowSeconds }: Pick<RateLimitInput, "windowSeconds"> & { readonly now: Date }): Date =>
  new Date(now.getTime() + windowSeconds * MILLISECONDS_PER_SECOND)

const secondsUntil = ({ now, resetsAt }: { readonly now: Date; readonly resetsAt: Date }): number =>
  Math.ceil((resetsAt.getTime() - now.getTime()) / MILLISECONDS_PER_SECOND)

const upsertCounter = ({
  input,
  insert,
  now,
}: {
  readonly input: RateLimitInput
  readonly insert: SQLiteInsertBase<typeof rateLimit, "async", D1Result>
  readonly now: Date
}) => {
  const expired = lte(rateLimit.expiresAt, now)

  return insert
    .onConflictDoUpdate({
      set: {
        attempts: sql`case when ${expired} then 1 else ${rateLimit.attempts} + 1 end`,
        expiresAt: sql`case when ${expired} then ${windowEnd({ now, windowSeconds: input.windowSeconds }).getTime()} else ${rateLimit.expiresAt} end`,
      },
      setWhere: not(refuses({ ...input, now })),
      target: rateLimit.key,
    })
    .returning({ resetsAt: rateLimit.expiresAt })
}

const countFirst = ({ input, now }: { readonly input: RateLimitInput; readonly now: Date }) =>
  upsertCounter({
    input,
    insert: db.insert(rateLimit).values({ attempts: 1, expiresAt: windowEnd({ now, windowSeconds: input.windowSeconds }), key: input.key }),
    now,
  })

const countUnlessRefusedBy = ({
  first,
  input,
  now,
}: {
  readonly first: RateLimitInput
  readonly input: RateLimitInput
  readonly now: Date
}) => {
  const firstLimit = db
    .select({ refusals: count().as(REFUSALS) })
    .from(rateLimit)
    .where(refuses({ ...first, now }))
    .as(FIRST_LIMIT)
  const freshCounter = db
    .select({
      attempts: sql`1`.as(rateLimit.attempts.name),
      expiresAt: sql`${windowEnd({ now, windowSeconds: input.windowSeconds }).getTime()}`.as(rateLimit.expiresAt.name),
      key: sql`${input.key}`.as(rateLimit.key.name),
    })
    .from(firstLimit)
    .where(eq(firstLimit.refusals, 0))

  return upsertCounter({ input, insert: db.insert(rateLimit).select(freshCounter), now })
}

export const rateLimitBatch = (limits: readonly [RateLimitInput, ...RateLimitInput[]]) => {
  const [first, ...rest] = limits
  const now = new Date()
  const refusals = db
    .select({ key: rateLimit.key, resetsAt: rateLimit.expiresAt })
    .from(rateLimit)
    .where(or(...limits.map((input) => refuses({ ...input, now }))))
  const expired = db.select({ key: rateLimit.key }).from(rateLimit).where(lte(rateLimit.expiresAt, now)).limit(EXPIRED_COUNTERS_PER_CLEANUP)
  const cleanup = db.delete(rateLimit).where(inArray(rateLimit.key, expired))
  const statements: readonly [typeof refusals, typeof cleanup, ...ReturnType<typeof upsertCounter>[]] = [
    refusals,
    cleanup,
    ...rest.map((input) => countUnlessRefusedBy({ first, input, now })),
    countFirst({ input: first, now }),
  ]

  return {
    decision: ([refused, , ...counted]: BatchResponse<typeof statements>): RateLimitDecision => {
      const [refusal] = limits.flatMap(({ key }) => refused.filter((row) => row.key === key))

      if (refusal) {
        return { allowed: false, retryAfter: secondsUntil({ now, resetsAt: refusal.resetsAt }) }
      }

      return { allowed: true, retryAfter: Math.max(0, ...counted.flat().map(({ resetsAt }) => secondsUntil({ now, resetsAt }))) }
    },

    statements,
  }
}

export const countRequest = async (input: RateLimitInput): Promise<RateLimitDecision> => {
  const { decision, statements } = rateLimitBatch([input])

  return decision(await db.batch(statements))
}

export const consumeRateLimit = async (input: RateLimitInput): Promise<RateLimitDecision> => {
  const counted = await attemptAsync(() => countRequest(input))

  if (counted.ok) {
    return counted.value
  }

  logger.error({ error: counted.error, event: LOG_EVENT.RATE_LIMIT.STORAGE })

  return { allowed: false, retryAfter: input.windowSeconds }
}

export const releaseRateLimit = async (key: string): Promise<void> => {
  await db.delete(rateLimit).where(eq(rateLimit.key, key))
}

export const withinRateLimit = async (input: RateLimitInput): Promise<boolean> => {
  const { allowed } = await consumeRateLimit(input)

  return allowed
}

interface Recipient {
  readonly kind: string
  readonly recipient: string
}

const recipientKey = async ({ kind, recipient }: Recipient): Promise<string> =>
  `${RECIPIENT_KEY_PREFIX}${kind}:${await sha256Hex(recipient.trim().toLowerCase())}`

export const withinRecipientRateLimit = async (recipient: Recipient): Promise<boolean> => {
  const isWithin = await withinRateLimit({
    key: await recipientKey(recipient),
    limit: RATE_LIMITS.RECIPIENT_EMAILS.max,
    windowSeconds: RATE_LIMITS.RECIPIENT_EMAILS.window,
  })

  if (isWithin) {
    return true
  }

  logger.warn({ details: { kind: recipient.kind }, event: LOG_EVENT.RATE_LIMIT.RECIPIENT })

  return false
}
