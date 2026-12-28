import { TIME } from "~/src/modules/_core/constants/time"

const EXPIRY_RADIX = 36

export const signedExpiry = ({ now, ttlSeconds }: { readonly now: number; readonly ttlSeconds: number }): string => {
  const earliestExpiry = Math.floor(now / TIME.MILLISECONDS_PER_SECOND) + ttlSeconds

  return (Math.ceil(earliestExpiry / TIME.SECONDS_PER_HOUR) * TIME.SECONDS_PER_HOUR).toString(EXPIRY_RADIX)
}

export const isUnexpired = ({ expires, now }: { readonly expires: string; readonly now: number }): boolean =>
  Number.parseInt(expires, EXPIRY_RADIX) * TIME.MILLISECONDS_PER_SECOND > now
