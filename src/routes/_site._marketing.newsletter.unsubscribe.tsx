import type { JSX } from "react"

import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import * as zod from "zod"

import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { UNSUBSCRIBE_STATUS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { unsubscribeInOneClick } from "~/src/modules/newsletter-subscriber/use-cases/unsubscribe-from-newsletter"

import { searchChoice, searchParam } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/seo"

import { NewsletterPending } from "~/src/presentation/components/custom/newsletter/newsletter-pending"
import { NewsletterUnsubscribeError } from "~/src/presentation/components/custom/newsletter/newsletter-unsubscribe-error"
import { NewsletterUnsubscribePrompt } from "~/src/presentation/components/custom/newsletter/newsletter-unsubscribe-prompt"
import { NewsletterUnsubscribeResult } from "~/src/presentation/components/custom/newsletter/newsletter-unsubscribe-result"

import { ROUTES } from "~/src/routes"

const NewsletterUnsubscribePage = (): JSX.Element => {
  const { status, token = "" } = Route.useSearch()

  if (token !== "") {
    return <NewsletterUnsubscribePrompt />
  }

  return <NewsletterUnsubscribeResult status={status} />
}

const NAMESPACE = "pages.newsletter.unsubscribe"

const SEARCH_STATUSES = [UNSUBSCRIBE_STATUS.ERROR, UNSUBSCRIBE_STATUS.SUCCESS] as const

const SEARCH_DEFAULTS = { status: UNSUBSCRIBE_STATUS.ERROR } as const

export const Route = createFileRoute("/_site/_marketing/newsletter/unsubscribe")({
  validateSearch: zod.object({
    status: searchChoice({ choices: SEARCH_STATUSES, fallback: SEARCH_DEFAULTS.status }),
    token: searchParam(newsletterSubscriberZodSchemas.unsubscribeFromNewsletter.shape.token),
  }),

  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  component: NewsletterUnsubscribePage,
  errorComponent: NewsletterUnsubscribeError,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.NEWSLETTER.UNSUBSCRIBE),
  pendingComponent: NewsletterPending,
  server: { handlers: { POST: unsubscribeInOneClick } },
  staticData: { namespaces: [NAMESPACE] },
})
