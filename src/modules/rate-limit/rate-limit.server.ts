import "@tanstack/react-start/server-only"

import { type SQL, count, eq, gt, gte, inArray, lte, not, or, sql } from "drizzle-orm"
import type { BatchResponse } from "drizzle-orm/batch"
import type { SQLiteInsertBase } from "drizzle-orm/sqlite-core"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { TIME } from "~/src/modules/_core/constants/time"
import type { Result } from "~/src/modules/_core/types/result"
import { AppError } from "~/src/modules/_core/utils/errors"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import { rateLimit } from "~/src/modules/rate-limit/rate-limit.schema"
import type { RateLimit } from "~/src/modules/rate-limit/rate-limit.types"

import { sha256Hex } from "~/src/lib/crypto/hex"
import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"
import { wait } from "~/src/lib/time/duration"

const refuses = ({ key, limit, now }: Pick<RateLimit["input"], "key" | "limit"> & { readonly now: Date }): SQL =>
  sql`(${eq(rateLimit.key, key)} and ${gt(rateLimit.expiresAt, now)} and ${gte(rateLimit.attempts, limit)})`

const windowEnd = ({ now, windowSeconds }: Pick<RateLimit["input"], "windowSeconds"> & { readonly now: Date }): Date =>
  new Date(now.getTime() + windowSeconds * TIME.MILLISECONDS_PER_SECOND)

const secondsUntil = ({ now, resetsAt }: { readonly now: Date; readonly resetsAt: Date }): number =>
  Math.ceil((resetsAt.getTime() - now.getTime()) / TIME.MILLISECONDS_PER_SECOND)

const upsertCounter = ({
  input,
  insert,
  now,
}: {
  readonly input: RateLimit["input"]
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

const countFirst = ({ input, now }: { readonly input: RateLimit["input"]; readonly now: Date }) =>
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
  readonly first: RateLimit["input"]
  readonly input: RateLimit["input"]
  readonly now: Date
}) => {
  const firstLimit = db
    .select({ refusals: count().as(RATE_LIMIT.REFUSALS) })
    .from(rateLimit)
    .where(refuses({ ...first, now }))
    .as(RATE_LIMIT.FIRST_LIMIT)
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

export const rateLimitBatch = (limits: readonly [RateLimit["input"], ...RateLimit["input"][]]) => {
  const [first, ...rest] = limits
  const now = new Date()
  const refusals = db
    .select({ key: rateLimit.key, resetsAt: rateLimit.expiresAt })
    .from(rateLimit)
    .where(or(...limits.map((input) => refuses({ ...input, now }))))
  const expired = db
    .select({ key: rateLimit.key })
    .from(rateLimit)
    .where(lte(rateLimit.expiresAt, now))
    .limit(RATE_LIMIT.EXPIRED_COUNTERS_PER_CLEANUP)
  const cleanup = db.delete(rateLimit).where(inArray(rateLimit.key, expired))
  const statements: readonly [typeof refusals, typeof cleanup, ...ReturnType<typeof upsertCounter>[]] = [
    refusals,
    cleanup,
    ...rest.map((input) => countUnlessRefusedBy({ first, input, now })),
    countFirst({ input: first, now }),
  ]

  return {
    decision: ([refused, , ...counted]: BatchResponse<typeof statements>) => {
      const [refusal] = limits.flatMap(({ key }) => refused.filter((row) => row.key === key))

      if (refusal) {
        return { allowed: false, retryAfter: secondsUntil({ now, resetsAt: refusal.resetsAt }) }
      }

      return { allowed: true, retryAfter: Math.max(0, ...counted.flat().map(({ resetsAt }) => secondsUntil({ now, resetsAt }))) }
    },

    statements,
  }
}

export const countRequest = async (input: RateLimit["input"]) => {
  const { decision, statements } = rateLimitBatch([input])

  return decision(await db.batch(statements))
}

export const consumeRateLimit = async (input: RateLimit["input"]) => {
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

export const withinRateLimit = async (input: RateLimit["input"]): Promise<boolean> => {
  const { allowed } = await consumeRateLimit(input)

  return allowed
}

export const withinRecipientRateLimit = async ({
  kind,
  recipient,
}: {
  readonly kind: string
  readonly recipient: string
}): Promise<boolean> => {
  const isWithin = await withinRateLimit({
    key: `${RATE_LIMIT.RECIPIENT_KEY_PREFIX}${kind}:${await sha256Hex(recipient.trim().toLowerCase())}`,
    limit: RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max,
    windowSeconds: RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.window,
  })

  if (isWithin) {
    return true
  }

  logger.warn({ details: { kind }, event: LOG_EVENT.RATE_LIMIT.RECIPIENT })

  return false
}

export const lockCounter = ({ id, lock }: { readonly id: string; readonly lock: RateLimit["lock"] }): RateLimit["input"] => ({
  key: `${lock.KIND}:${id}`,
  limit: 1,
  windowSeconds: lock.SECONDS,
})

const take = async ({
  attemptsLeft,
  counter,
  pollMs,
}: {
  readonly attemptsLeft: number
  readonly counter: RateLimit["input"]
  readonly pollMs: number
}): Promise<boolean> => {
  const { allowed } = await countRequest(counter)

  if (allowed || attemptsLeft <= 1) {
    return allowed
  }

  await wait(pollMs)

  return take({ attemptsLeft: attemptsLeft - 1, counter, pollMs })
}

export const holdLock = async <TValue>({
  id,
  lock,
  run,
}: {
  readonly id: string
  readonly lock: RateLimit["lock"]
  readonly run: () => Promise<TValue>
}): Promise<Result<TValue, typeof ERROR_CODES.CONFLICT.code>> => {
  const counter = lockCounter({ id, lock })

  if (!(await take({ attemptsLeft: lock.ATTEMPTS, counter, pollMs: lock.POLL_MS }))) {
    return { error: new AppError(ERROR_CODES.CONFLICT), ok: false, reason: ERROR_CODES.CONFLICT.code }
  }

  const held = await attemptAsync(run)
  await releaseRateLimit(counter.key)

  if (held.ok) {
    return held
  }

  throw held.error
}
