import { useEffect, useState } from "react"

import { LANDING_PREVIEW } from "~/src/modules/_core/constants/landing-preview"
import { landingZodSchemas } from "~/src/modules/_core/zod/landing"

import { publishedLandingDraft } from "~/src/lib/landing/landing-draft"

export const useLandingPreviewDraft = () => {
  const [draft, setDraft] = useState(publishedLandingDraft)

  useEffect(() => {
    const listening = new AbortController()
    const receive = (event: MessageEvent): void => {
      if (event.origin === globalThis.location.origin) {
        const message = landingZodSchemas.landingDraftMessage.safeParse(event.data)
        if (message.success) {
          setDraft(message.data.draft)
        }
      }
    }

    globalThis.addEventListener("message", receive, { signal: listening.signal })
    globalThis.parent.postMessage({ type: LANDING_PREVIEW.MESSAGE.READY }, globalThis.location.origin)

    return () => {
      listening.abort()
    }
  }, [])

  return draft
}
