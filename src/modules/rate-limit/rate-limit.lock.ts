import "@tanstack/react-start/server-only"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { AppError } from "~/src/modules/_core/utils/errors"
import { type RateLimitInput, countRequest, releaseRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"

import { wait } from "~/src/lib/duration"
import { type Result, attemptAsync } from "~/src/lib/result"

const ONE_HOLDER = 1
const ONE_ATTEMPT = 1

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
  limit: ONE_HOLDER,
  windowSeconds: lock.SECONDS,
})

const take = async ({ attemptsLeft, id, lock }: LockedRecord & { readonly attemptsLeft: number }): Promise<boolean> => {
  const { allowed } = await countRequest(lockCounter({ id, lock }))

  if (allowed || attemptsLeft <= ONE_ATTEMPT) {
    return allowed
  }

  await wait(lock.POLL_MS)

  return take({ attemptsLeft: attemptsLeft - ONE_ATTEMPT, id, lock })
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
