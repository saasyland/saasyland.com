import { CACHE_CONTROL_HEADER, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { BUILD_FILES_PATH_PREFIX } from "~/src/modules/_core/constants/static-files"

import { ENTRY_SCRIPT, type LiveSiteCheck } from "~/src/lib/deploy/deployment"

export const ENTRY_SCRIPT_PATH = `${BUILD_FILES_PATH_PREFIX}index-D6V8qOfL.js`

export const pageNaming = (entryScript: string): string =>
  `<html><head><link rel="modulepreload" href="${entryScript}" /></head><body><script type="module" async="" src="${entryScript}" nonce="2268cc8e96d73499bc2a3676d9924642"></script></body></html>`

export const workingResponse = ({ cacheControl = "", contentType, file, status = HTTP_STATUS.OK }: LiveSiteCheck): Response => {
  const headers = new Headers({ "content-type": `${contentType}; charset=utf-8` })
  if (cacheControl !== "") {
    headers.set(CACHE_CONTROL_HEADER, cacheControl)
  }

  return new Response(file ? pageNaming(ENTRY_SCRIPT_PATH) : "body", { headers, status })
}

export const workingEntryScript = (): Response => workingResponse({ contentType: ENTRY_SCRIPT.contentType, path: ENTRY_SCRIPT_PATH })
