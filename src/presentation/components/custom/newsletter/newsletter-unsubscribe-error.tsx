import type { JSX } from "react"

import type { ErrorComponentProps } from "@tanstack/react-router"

import { UNSUBSCRIBE_STATUS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { isStaleBuildError } from "~/src/lib/browser/stale-build"

import { NewsletterUnsubscribeResult } from "~/src/presentation/components/custom/newsletter/newsletter-unsubscribe-result"

export const NewsletterUnsubscribeError = ({ error }: ErrorComponentProps): JSX.Element => {
  if (isStaleBuildError(error)) {
    throw error
  }

  return <NewsletterUnsubscribeResult status={UNSUBSCRIBE_STATUS.ERROR} />
}
