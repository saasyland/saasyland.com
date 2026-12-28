import type { JSX } from "react"

import type { ErrorComponentProps } from "@tanstack/react-router"

import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { isStaleBuildError } from "~/src/lib/browser/stale-build"

import { NewsletterUnsubscribeResult } from "~/src/presentation/components/custom/newsletter/newsletter-unsubscribe-result"

export const NewsletterUnsubscribeError = ({ error }: ErrorComponentProps): JSX.Element => {
  if (isStaleBuildError(error)) {
    throw error
  }

  return <NewsletterUnsubscribeResult status={NEWSLETTER_SUBSCRIBER.UNSUBSCRIBE_STATUS.ERROR} />
}
