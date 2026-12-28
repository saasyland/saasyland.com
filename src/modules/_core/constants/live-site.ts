import { HTTP } from "~/src/modules/_core/constants/http"

const RETRY_DELAY_MS = 5000

export const LIVE_SITE = {
  ENTRY_SCRIPT: {
    contentType: HTTP.CONTENT_TYPE.JAVASCRIPT,
    name: "entry script",
    reference: /<script\b(?=[^>]*\btype="module")[^>]*\bsrc="(?<path>[^"]+)"/u,
  },
  MISSING_FILE_NAME: "missing",
  RETRY_DELAYS_MS: [RETRY_DELAY_MS, RETRY_DELAY_MS],
  RETRY_DELAY_MS,
  TIMEOUT_MS: 15_000,
} as const
