import type { JSX } from "react"

import { useSuspenseQueries } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { IntlProvider, useMessages } from "use-intl/react"

import { MotionProvider } from "~/src/providers/motion-provider"

import type { Permission } from "~/src/integrations/better-auth/auth.access"
import { requireAdmin, requirePermission } from "~/src/integrations/better-auth/auth.routes"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { messagesQueryOptions } from "~/src/integrations/use-intl/i18n.messages"
import { overlayMessages } from "~/src/integrations/use-intl/i18n.tree"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { useLandingPreviewDraft } from "~/src/hooks/use-landing-preview-draft"

import { LANDING_NAMESPACES } from "~/src/data/landing"

import { HomePending } from "~/src/presentation/components/custom/home-pending"
import { LandingSections, preloadLandingSections } from "~/src/presentation/components/custom/landing-page/sections/landing-sections"

const LandingPreviewPage = (): JSX.Element => {
  const locale = getCurrentLocale()
  const messages = useMessages()
  const landingMessages = useSuspenseQueries({
    combine: (results) => results.map((result) => result.data),
    queries: LANDING_NAMESPACES.map((namespace) => messagesQueryOptions({ locale, namespace })),
  })

  const { messages: draftMessages, ...draft } = useLandingPreviewDraft()

  const previewMessages = overlayMessages({ base: messages, entries: [...landingMessages, ...draftMessages] })

  return (
    <IntlProvider formats={I18N.FORMATS} locale={locale} messages={previewMessages} timeZone={I18N.DEFAULT_TIMEZONE}>
      <MotionProvider>
        <LandingSections {...draft} />
      </MotionProvider>
    </IntlProvider>
  )
}

const PERMISSION: Permission = { page: ["update"] }

export const Route = createFileRoute("/_site/_marketing/preview/landing")({
  ssr: false,

  beforeLoad: async (context) => {
    await requireAdmin(context)
    requirePermission(PERMISSION)(context)
  },

  component: LandingPreviewPage,
  loader: ({ context }) => preloadLandingSections({ locale: getCurrentLocale(), queryClient: context.queryClient }),
  pendingComponent: HomePending,
  staticData: { permission: PERMISSION, underHeader: true },
})
