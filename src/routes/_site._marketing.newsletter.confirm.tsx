import type { JSX } from "react"

import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import * as zod from "zod"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { CONFIRMATION_STATUS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"

import { searchChoice, searchParam } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/seo"

import { NewsletterConfirmError } from "~/src/presentation/components/custom/newsletter/newsletter-confirm-error"
import { NewsletterConfirmPrompt } from "~/src/presentation/components/custom/newsletter/newsletter-confirm-prompt"
import { NewsletterConfirmResult } from "~/src/presentation/components/custom/newsletter/newsletter-confirm-result"
import { NewsletterPending } from "~/src/presentation/components/custom/newsletter/newsletter-pending"

import { ROUTES } from "~/src/routes"

const NewsletterConfirmPage = (): JSX.Element => {
  const { status, token = "" } = Route.useSearch()

  if (token !== "") {
    return <NewsletterConfirmPrompt />
  }

  return <NewsletterConfirmResult status={status} />
}

const NAMESPACE = "pages.newsletter.confirm"

const SEARCH_STATUSES = [CONFIRMATION_STATUS.CONFIRMED, CONFIRMATION_STATUS.EXPIRED] as const

const SEARCH_DEFAULTS = { status: CONFIRMATION_STATUS.EXPIRED } as const

export const Route = createFileRoute("/_site/_marketing/newsletter/confirm")({
  validateSearch: zod.object({
    status: searchChoice({ choices: SEARCH_STATUSES, fallback: SEARCH_DEFAULTS.status }),
    token: searchParam(newsletterSubscriberZodSchemas.confirmNewsletterSubscription.shape.token),
  }),

  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  component: NewsletterConfirmPage,
  errorComponent: NewsletterConfirmError,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.NEWSLETTER.CONFIRM),
  pendingComponent: NewsletterPending,
  staticData: { namespaces: [NAMESPACE] },
})
