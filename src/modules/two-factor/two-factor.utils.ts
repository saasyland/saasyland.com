export const extractTotpSecret = (totpUri: string): string => {
  try {
    const url = new URL(totpUri)

    return url.searchParams.get("secret") ?? totpUri
  } catch {
    return totpUri
  }
}

export const createOtpSlotIndices = (length: number): number[] => Array.from({ length }, (_, index) => index)

const TOTP_KEY_BLOCK = /(?<block>.{4})(?!$)/gu

export const totpKeyBlocks = (key: string): string => key.replaceAll(TOTP_KEY_BLOCK, "$<block> ")
