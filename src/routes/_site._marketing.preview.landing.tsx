import { type JSX, useEffect, useMemo, useState } from "react"

import { useSuspenseQueries } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import type { AbstractIntlMessages } from "use-intl"
import { IntlProvider, useLocale, useMessages } from "use-intl/react"
import * as zod from "zod"

import { MotionProvider } from "~/src/providers/motion-provider"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requireAdmin, requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { messagesQueryOptions } from "~/src/integrations/use-intl/i18n.messages"
import { overlayMessages } from "~/src/integrations/use-intl/i18n.tree"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { LANDING_NAMESPACES } from "~/src/data/landing"
import { LANDING_PREVIEW_MESSAGE } from "~/src/data/page-builder"

import { preloadLandingSections } from "~/src/lib/landing-sections"

import { HomePending } from "~/src/presentation/components/custom/home-pending"
import { LandingSections } from "~/src/presentation/components/custom/landing-page/sections/landing-sections"

const messageTreeSchema: zod.ZodType<AbstractIntlMessages> = zod.record(
  zod.string(),
  zod.union([zod.string(), zod.lazy(() => messageTreeSchema)]),
)

const namespaceEntrySchema = zod.tuple([zod.enum(LANDING_NAMESPACES), messageTreeSchema])

const sectionSchema = zod.object({ kind: zod.string() })

const draftSchema = zod.object({ messages: zod.array(namespaceEntrySchema), sections: zod.array(sectionSchema) })

const draftMessageSchema = zod.object({ draft: draftSchema, type: zod.literal(LANDING_PREVIEW_MESSAGE.DRAFT) })

type LandingDraft = zod.infer<typeof draftSchema>

const LandingPreviewPage = (): JSX.Element => {
  const locale = useLocale()
  const messages = useMessages()
  const landingMessages = useSuspenseQueries({
    combine: (results) => results.map((result) => result.data),
    queries: LANDING_NAMESPACES.map((namespace) => messagesQueryOptions({ locale: getCurrentLocale(), namespace })),
  })

  const [draft, setDraft] = useState<LandingDraft>()

  useEffect(() => {
    const receive = (event: MessageEvent): void => {
      if (event.origin === globalThis.location.origin) {
        const message = draftMessageSchema.safeParse(event.data)
        if (message.success) {
          setDraft(message.data.draft)
        }
      }
    }
    globalThis.addEventListener("message", receive)
    globalThis.parent.postMessage({ type: LANDING_PREVIEW_MESSAGE.READY }, globalThis.location.origin)

    return () => {
      globalThis.removeEventListener("message", receive)
    }
  }, [])

  const previewMessages = useMemo(
    () => overlayMessages({ base: messages, entries: [...landingMessages, ...(draft?.messages ?? [])] }),
    [draft, landingMessages, messages],
  )

  return (
    <IntlProvider formats={I18N.FORMATS} locale={locale} messages={previewMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
      <MotionProvider>{draft ? <LandingSections sections={draft.sections} /> : <LandingSections />}</MotionProvider>
    </IntlProvider>
  )
}

const PERMISSION: Permission = { page: ["update"] }

export const Route = createFileRoute("/_site/_marketing/preview/landing")({
  beforeLoad: async (context) => {
    await requireAdmin(context)
    requirePermission(PERMISSION)(context)
  },

  component: LandingPreviewPage,
  loader: ({ context }) => preloadLandingSections({ locale: getCurrentLocale(), queryClient: context.queryClient }),
  pendingComponent: HomePending,
  ssr: false,
  staticData: { permission: PERMISSION, underHeader: true },
})
