import "@tanstack/react-start/server-only"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { type RateLimitInput, countRequest, releaseRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"

import { type Result, attemptAsync } from "~/src/lib/errors/result"
import { wait } from "~/src/lib/time/duration"

interface Lock {
  readonly ATTEMPTS: number
  readonly KIND: string
  readonly POLL_MS: number
  readonly SECONDS: number
}

interface LockedRecord {
  readonly id: string
  readonly lock: Lock
}

export const lockCounter = ({ id, lock }: LockedRecord): RateLimitInput => ({
  key: `${lock.KIND}:${id}`,
  limit: 1,
  windowSeconds: lock.SECONDS,
})

const take = async ({ attemptsLeft, id, lock }: LockedRecord & { readonly attemptsLeft: number }): Promise<boolean> => {
  const { allowed } = await countRequest(lockCounter({ id, lock }))

  if (allowed || attemptsLeft <= 1) {
    return allowed
  }

  await wait(lock.POLL_MS)

  return take({ attemptsLeft: attemptsLeft - 1, id, lock })
}

export const holdLock = async <TValue>({
  id,
  lock,
  run,
}: LockedRecord & { readonly run: () => Promise<TValue> }): Promise<Result<TValue, typeof ERROR_CODES.CONFLICT>> => {
  if (!(await take({ attemptsLeft: lock.ATTEMPTS, id, lock }))) {
    return { error: new AppError(ERROR_CODES.CONFLICT), ok: false, reason: ERROR_CODES.CONFLICT }
  }

  const held = await attemptAsync(run)
  await releaseRateLimit(lockCounter({ id, lock }).key)

  if (held.ok) {
    return held
  }

  throw held.error
}
