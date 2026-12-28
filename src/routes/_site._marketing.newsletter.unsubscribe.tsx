import type { JSX } from "react"

import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import * as zod from "zod"

import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"
import { unsubscribeInOneClick } from "~/src/modules/newsletter-subscriber/use-cases/unsubscribe-from-newsletter"

import { pageHead } from "~/src/lib/seo/page-head"

import { NewsletterPending } from "~/src/presentation/components/custom/newsletter/newsletter-pending"
import { NewsletterUnsubscribeError } from "~/src/presentation/components/custom/newsletter/newsletter-unsubscribe-error"
import { NewsletterUnsubscribePrompt } from "~/src/presentation/components/custom/newsletter/newsletter-unsubscribe-prompt"
import { NewsletterUnsubscribeResult } from "~/src/presentation/components/custom/newsletter/newsletter-unsubscribe-result"

const NewsletterUnsubscribePage = (): JSX.Element => {
  const { status, token } = Route.useSearch()

  if (token) {
    return <NewsletterUnsubscribePrompt />
  }

  return <NewsletterUnsubscribeResult status={status} />
}

const SEARCH_STATUSES = [NEWSLETTER_SUBSCRIBER.UNSUBSCRIBE_STATUS.ERROR, NEWSLETTER_SUBSCRIBER.UNSUBSCRIBE_STATUS.SUCCESS] as const

const SEARCH_DEFAULTS = { status: NEWSLETTER_SUBSCRIBER.UNSUBSCRIBE_STATUS.ERROR } as const

export const Route = createFileRoute("/_site/_marketing/newsletter/unsubscribe")({
  validateSearch: zod.object({
    status: searchParamsZodSchemas.choice({ choices: SEARCH_STATUSES, fallback: SEARCH_DEFAULTS.status }),
    token: searchParamsZodSchemas.param(newsletterSubscriberZodSchemas.tokenInput.shape.token),
  }),

  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  component: NewsletterUnsubscribePage,
  errorComponent: NewsletterUnsubscribeError,

  head: pageHead,
  pendingComponent: NewsletterPending,
  server: { handlers: { POST: unsubscribeInOneClick } },
  staticData: { namespace: NAMESPACES.PAGES.NEWSLETTER.UNSUBSCRIBE },
})
