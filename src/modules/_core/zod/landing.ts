import compile from "@eloqnt/icu-minify/compile"
import type { Messages } from "use-intl"
import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LANDING_PREVIEW } from "~/src/modules/_core/constants/landing-preview"

const message = zod.string().transform((text) => compile(text))

const messageTree: zod.ZodType<Messages> = zod.record(zod.string(), zod.union([message, zod.lazy(() => messageTree)]))

const messageFile = zod.object({ messages: messageTree, namespace: zod.enum(I18N.LANDING_NAMESPACES) })

const section = zod.object({ kind: zod.string() })

const landingDraft = zod.object({ messages: zod.array(messageFile), sections: zod.array(section) })

const landingDraftMessage = zod.object({
  draft: landingDraft,
  type: zod.literal(LANDING_PREVIEW.MESSAGE.DRAFT),
})

export const landingZodSchemas = {
  landingDraft,
  landingDraftMessage,
}
