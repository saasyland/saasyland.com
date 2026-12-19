import { ENTRY_SCRIPT, type LiveSiteCheck } from "~/src/platform/deployment"
import { BUILD_FILES_PATH_PREFIX } from "~/src/platform/static-files"

import { CACHE_CONTROL_HEADER, HTTP_STATUS } from "~/src/modules/_core/constants/api"

export const ENTRY_SCRIPT_PATH = `${BUILD_FILES_PATH_PREFIX}index-D6V8qOfL.js`

export const pageNaming = (entryScript: string): string =>
  `<html><head><link rel="modulepreload" href="${entryScript}" /></head><body><script type="module" async="" src="${entryScript}" nonce="2268cc8e96d73499bc2a3676d9924642"></script></body></html>`

export const workingAnswer = ({ cacheControl, contentType, file, status = HTTP_STATUS.OK }: LiveSiteCheck): Response => {
  const headers = new Headers({ "content-type": `${contentType}; charset=utf-8` })
  if (cacheControl !== undefined) {
    headers.set(CACHE_CONTROL_HEADER, cacheControl)
  }

  return new Response(file === undefined ? "body" : pageNaming(ENTRY_SCRIPT_PATH), { headers, status })
}

export const workingEntryScript = (): Response => workingAnswer({ contentType: ENTRY_SCRIPT.contentType, path: ENTRY_SCRIPT_PATH })
