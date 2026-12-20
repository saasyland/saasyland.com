const MASKED_KEY_CHARACTER = /[^-](?=.{4})/gu

const KEY_MASK = "•"

export const maskLicenseKey = (key: string): string => key.replaceAll(MASKED_KEY_CHARACTER, KEY_MASK)
