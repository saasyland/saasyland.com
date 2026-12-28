import { HTTP } from "~/src/modules/_core/constants/http"
import { LIVE_SITE } from "~/src/modules/_core/constants/live-site"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { LiveSite } from "~/src/modules/_core/types/live-site"

export const pageNaming = (entryScript: string): string =>
  `<html><head><link rel="modulepreload" href="${entryScript}" /></head><body><script type="module" async="" src="${entryScript}" nonce="2268cc8e96d73499bc2a3676d9924642"></script></body></html>`

export const workingResponse = ({ cacheControl, contentType, file, status = HTTP.STATUS.OK }: LiveSite["check"]): Response => {
  const headers = new Headers({ "content-type": `${contentType}; charset=utf-8` })
  if (cacheControl) {
    headers.set(HTTP.HEADER.CACHE_CONTROL, cacheControl)
  }

  return new Response(file ? pageNaming(TESTING.ENTRY_SCRIPT_PATH) : "body", { headers, status })
}

export const workingEntryScript = (): Response =>
  workingResponse({ contentType: LIVE_SITE.ENTRY_SCRIPT.contentType, path: TESTING.ENTRY_SCRIPT_PATH })
