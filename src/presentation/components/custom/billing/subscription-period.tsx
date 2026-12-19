import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Subscription } from "~/src/modules/subscription/subscription.types"

export const SubscriptionPeriod = ({
  subscription,
}: {
  readonly subscription: Pick<Subscription["current"], "cancelAtPeriodEnd" | "currentPeriodEnd" | "endedAt">
}): JSX.Element => {
  const t = useTranslations("pages.billing.subscriptions")

  if (subscription.endedAt !== null) {
    return <>{t("ended", { date: subscription.endedAt })}</>
  }

  if (subscription.cancelAtPeriodEnd) {
    return <>{t("ends", { date: subscription.currentPeriodEnd })}</>
  }

  return <>{t("renews", { date: subscription.currentPeriodEnd })}</>
}
