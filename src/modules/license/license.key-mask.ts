import { KEY_MASK, MASKED_KEY_CHARACTER } from "~/src/modules/license/license.constants"

export const maskLicenseKey = (key: string): string => key.replaceAll(MASKED_KEY_CHARACTER, KEY_MASK)
