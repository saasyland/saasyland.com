import type { JSX } from "react"

import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import * as zod from "zod"

import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriberZodSchemas } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.zod"

import { pageHead } from "~/src/lib/seo/page-head"

import { NewsletterConfirmError } from "~/src/presentation/components/custom/newsletter/newsletter-confirm-error"
import { NewsletterConfirmPrompt } from "~/src/presentation/components/custom/newsletter/newsletter-confirm-prompt"
import { NewsletterConfirmResult } from "~/src/presentation/components/custom/newsletter/newsletter-confirm-result"
import { NewsletterPending } from "~/src/presentation/components/custom/newsletter/newsletter-pending"

const NewsletterConfirmPage = (): JSX.Element => {
  const { status, token } = Route.useSearch()

  if (token) {
    return <NewsletterConfirmPrompt />
  }

  return <NewsletterConfirmResult status={status} />
}

const SEARCH_STATUSES = [NEWSLETTER_SUBSCRIBER.CONFIRMATION_STATUS.CONFIRMED, NEWSLETTER_SUBSCRIBER.CONFIRMATION_STATUS.EXPIRED] as const

const SEARCH_DEFAULTS = { status: NEWSLETTER_SUBSCRIBER.CONFIRMATION_STATUS.EXPIRED } as const

export const Route = createFileRoute("/_site/_marketing/newsletter/confirm")({
  validateSearch: zod.object({
    status: searchParamsZodSchemas.choice({ choices: SEARCH_STATUSES, fallback: SEARCH_DEFAULTS.status }),
    token: searchParamsZodSchemas.param(newsletterSubscriberZodSchemas.tokenInput.shape.token),
  }),

  search: { middlewares: [stripSearchParams(SEARCH_DEFAULTS)] },
  component: NewsletterConfirmPage,
  errorComponent: NewsletterConfirmError,

  head: pageHead,
  pendingComponent: NewsletterPending,
  staticData: { namespace: NAMESPACES.PAGES.NEWSLETTER.CONFIRM },
})
