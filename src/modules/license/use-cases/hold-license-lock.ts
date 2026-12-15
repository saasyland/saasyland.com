import "@tanstack/react-start/server-only"

import { type RateLimitInput, countRequest, releaseRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"

import { wait } from "~/src/lib/duration"

const ONE_HOLDER = 1

export interface LicenseLock {
  readonly ATTEMPTS: number
  readonly KIND: string
  readonly POLL_MS: number
  readonly SECONDS: number
}

interface LockedWork<Result> {
  readonly busy: () => Result
  readonly run: () => Promise<Result>
}

const take = async (lock: LicenseLock, counter: RateLimitInput, attemptsLeft: number): Promise<boolean> => {
  const { allowed } = await countRequest(counter)

  if (allowed || attemptsLeft <= ONE_HOLDER) {
    return allowed
  }

  await wait(lock.POLL_MS)

  return take(lock, counter, attemptsLeft - ONE_HOLDER)
}

export const holdLicenseLock = async <Result>(
  lock: LicenseLock,
  polarLicenseKeyId: string,
  { busy, run }: LockedWork<Result>,
): Promise<Result> => {
  const counter = { key: `${lock.KIND}:${polarLicenseKeyId}`, limit: ONE_HOLDER, windowSeconds: lock.SECONDS }

  if (!(await take(lock, counter, lock.ATTEMPTS))) {
    return busy()
  }

  try {
    return await run()
  } finally {
    await releaseRateLimit(counter.key)
  }
}
