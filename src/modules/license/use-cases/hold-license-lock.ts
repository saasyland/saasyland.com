import "@tanstack/react-start/server-only"

import { type RateLimitInput, countRequest, releaseRateLimit } from "~/src/modules/rate-limit/rate-limit.limiter"

import { wait } from "~/src/lib/duration"

const ONE_HOLDER = 1
const ONE_ATTEMPT = 1

export interface LicenseLock {
  readonly ATTEMPTS: number
  readonly KIND: string
  readonly POLL_MS: number
  readonly SECONDS: number
}

export const licenseLockCounter = ({
  lock,
  polarLicenseKeyId,
}: {
  readonly lock: LicenseLock
  readonly polarLicenseKeyId: string
}): RateLimitInput => ({ key: `${lock.KIND}:${polarLicenseKeyId}`, limit: ONE_HOLDER, windowSeconds: lock.SECONDS })

const take = async ({
  attemptsLeft,
  counter,
  lock,
}: {
  readonly attemptsLeft: number
  readonly counter: RateLimitInput
  readonly lock: LicenseLock
}): Promise<boolean> => {
  const { allowed } = await countRequest(counter)

  if (allowed || attemptsLeft <= ONE_ATTEMPT) {
    return allowed
  }

  await wait(lock.POLL_MS)

  return take({ attemptsLeft: attemptsLeft - ONE_ATTEMPT, counter, lock })
}

export const holdLicenseLock = async <Result>({
  busy,
  lock,
  polarLicenseKeyId,
  run,
}: {
  readonly busy: () => Result
  readonly lock: LicenseLock
  readonly polarLicenseKeyId: string
  readonly run: () => Promise<Result>
}): Promise<Result> => {
  const counter = licenseLockCounter({ lock, polarLicenseKeyId })

  if (!(await take({ attemptsLeft: lock.ATTEMPTS, counter, lock }))) {
    return busy()
  }

  try {
    return await run()
  } finally {
    await releaseRateLimit(counter.key)
  }
}
