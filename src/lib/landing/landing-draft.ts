import type * as zod from "zod"

import { LANDING_PREVIEW } from "~/src/modules/_core/constants/landing-preview"
import { landingZodSchemas } from "~/src/modules/_core/zod/landing"

import LANDING_PAGE from "~/content/pages/landing.json"

const PUBLISHED: zod.output<typeof landingZodSchemas.landingDraft> = { messages: [], sections: LANDING_PAGE.sections }

let draft = PUBLISHED

export const currentLandingDraft = () => draft

export const receiveLandingDrafts = (onChange: () => void): (() => void) => {
  const listening = new AbortController()

  const receive = ({ data, origin }: MessageEvent): void => {
    if (origin === globalThis.location.origin) {
      const message = landingZodSchemas.landingDraftMessage.safeParse(data)
      if (message.success) {
        ;({ draft } = message.data)
        onChange()
      }
    }
  }

  globalThis.addEventListener("message", receive, { signal: listening.signal })
  globalThis.parent.postMessage({ type: LANDING_PREVIEW.MESSAGE.READY }, globalThis.location.origin)

  return () => {
    listening.abort()
    draft = PUBLISHED
  }
}
