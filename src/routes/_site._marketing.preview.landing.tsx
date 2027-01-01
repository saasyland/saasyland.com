import type { JSX } from "react"

import { useSuspenseQueries } from "@tanstack/react-query"
import { createFileRoute } from "@tanstack/react-router"
import { IntlProvider, useMessages } from "use-intl/react"

import { MotionProvider } from "~/src/providers/motion-provider"

import { requireAdmin, requireSignedIn } from "~/src/integrations/better-auth/auth.guards"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { combineMessages, messagesQuery, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"

import { useLandingPreviewDraft } from "~/src/hooks/site/use-landing-preview-draft"

import { preloadLandingSections } from "~/src/lib/landing/landing-sections"

import { HomePending } from "~/src/presentation/components/custom/landing-page/home-pending"
import { LandingSections } from "~/src/presentation/components/custom/landing-page/landing-sections"

const LandingPreviewPage = (): JSX.Element => {
  const locale = getCurrentLocale()
  const messages = useMessages()
  const landing = useSuspenseQueries({ queries: I18N.LANDING_NAMESPACES.map((namespace) => messagesQuery({ locale, namespace })) })
  const draft = useLandingPreviewDraft()

  return (
    <IntlProvider
      formats={I18N.FORMATS}
      locale={locale}
      messages={combineMessages({ base: messages, files: [...landing.map(({ data }) => data), ...draft.messages] })}
      timeZone={I18N.DEFAULT_TIMEZONE}
    >
      <MotionProvider>
        <LandingSections sections={draft.sections} />
      </MotionProvider>
    </IntlProvider>
  )
}

export const Route = createFileRoute("/_site/_marketing/preview/landing")({
  ssr: false,

  beforeLoad: async (options) => {
    const { session } = await requireSignedIn(options)
    requireAdmin({ ...options, user: session.user })
  },

  component: LandingPreviewPage,

  loader: async ({ context }) => {
    const page = { locale: getCurrentLocale(), queryClient: context.queryClient }
    await Promise.all([preloadLandingSections(page), preloadNamespaces({ ...page, namespaces: I18N.LANDING_NAMESPACES })])
  },

  pendingComponent: HomePending,
  staticData: { permission: { page: ["update"] }, underHeader: true },
})
