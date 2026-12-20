import { useEffect, useState } from "react"

import type { AbstractIntlMessages } from "use-intl"
import * as zod from "zod"

import { LANDING_NAMESPACES } from "~/src/data/landing"
import { LANDING_PREVIEW_MESSAGE } from "~/src/data/page-builder"

const messageTreeSchema: zod.ZodType<AbstractIntlMessages> = zod.record(
  zod.string(),
  zod.union([zod.string(), zod.lazy(() => messageTreeSchema)]),
)

const namespaceEntrySchema = zod.tuple([zod.enum(LANDING_NAMESPACES), messageTreeSchema])

const sectionSchema = zod.object({ kind: zod.string() })

const draftSchema = zod.object({ messages: zod.array(namespaceEntrySchema), sections: zod.array(sectionSchema) })

const draftMessageSchema = zod.object({ draft: draftSchema, type: zod.literal(LANDING_PREVIEW_MESSAGE.DRAFT) })

type LandingDraft = zod.infer<typeof draftSchema>

interface LandingPreviewDraft extends Pick<LandingDraft, "messages">, Partial<Pick<LandingDraft, "sections">> {}

const NO_DRAFT: LandingPreviewDraft = { messages: [] }

export const useLandingPreviewDraft = (): LandingPreviewDraft => {
  const [draft, setDraft] = useState(NO_DRAFT)

  useEffect(() => {
    const listening = new AbortController()
    const receive = (event: MessageEvent): void => {
      if (event.origin !== globalThis.location.origin) {
        return
      }

      const message = draftMessageSchema.safeParse(event.data)
      if (message.success) {
        setDraft(message.data.draft)
      }
    }

    globalThis.addEventListener("message", receive, { signal: listening.signal })
    globalThis.parent.postMessage({ type: LANDING_PREVIEW_MESSAGE.READY }, globalThis.location.origin)

    return () => {
      listening.abort()
    }
  }, [])

  return draft
}
