import { TOTP_KEY_BLOCK } from "~/src/modules/two-factor/two-factor.constants"

import { attempt } from "~/src/lib/errors/result"

export const extractTotpSecret = (totpUri: string): string => {
  const url = attempt(() => new URL(totpUri))

  return url.ok ? (url.value.searchParams.get("secret") ?? totpUri) : totpUri
}

export const createOtpSlotIndices = (length: number): number[] => Array.from({ length }, (_, index) => index)

export const totpKeyBlocks = (key: string): string => key.replaceAll(TOTP_KEY_BLOCK, "$<block> ")
