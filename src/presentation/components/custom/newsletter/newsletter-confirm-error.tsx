import type { JSX } from "react"

import type { ErrorComponentProps } from "@tanstack/react-router"

import { CONFIRMATION_STATUS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"

import { isStaleBuildError } from "~/src/lib/browser/stale-build"

import { NewsletterConfirmResult } from "~/src/presentation/components/custom/newsletter/newsletter-confirm-result"

export const NewsletterConfirmError = ({ error }: ErrorComponentProps): JSX.Element => {
  if (isStaleBuildError(error)) {
    throw error
  }

  return <NewsletterConfirmResult status={CONFIRMATION_STATUS.ERROR} />
}
