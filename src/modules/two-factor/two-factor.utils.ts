import { attempt } from "~/src/lib/result"

export const extractTotpSecret = (totpUri: string): string => {
  const url = attempt(() => new URL(totpUri))

  return url.ok ? (url.value.searchParams.get("secret") ?? totpUri) : totpUri
}

export const createOtpSlotIndices = (length: number): number[] => Array.from({ length }, (_, index) => index)

const TOTP_KEY_BLOCK = /(?<block>.{4})(?!$)/gu

export const totpKeyBlocks = (key: string): string => key.replaceAll(TOTP_KEY_BLOCK, "$<block> ")
