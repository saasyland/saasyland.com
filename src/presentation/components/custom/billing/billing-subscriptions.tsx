import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import type { Subscription } from "~/src/modules/subscription/subscription.types"
import { currentSubscriptionsQuery } from "~/src/modules/subscription/use-cases/get-current-subscriptions"

import { useFormat } from "~/src/hooks/intl/use-format"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { SubscriptionPeriod } from "~/src/presentation/components/custom/billing/subscription-period"

const SUBSCRIPTION_STATUS_BADGES: Record<Subscription["select"]["status"], BadgeVariant> = {
  [POLAR.SUBSCRIPTION_STATUS.ACTIVE]: "accent",
  [POLAR.SUBSCRIPTION_STATUS.CANCELED]: "neutral",
  [POLAR.SUBSCRIPTION_STATUS.INCOMPLETE]: "warning",
  [POLAR.SUBSCRIPTION_STATUS.INCOMPLETE_EXPIRED]: "neutral",
  [POLAR.SUBSCRIPTION_STATUS.PAST_DUE]: "destructive",
  [POLAR.SUBSCRIPTION_STATUS.PAUSED]: "neutral",
  [POLAR.SUBSCRIPTION_STATUS.TRIALING]: "accent",
  [POLAR.SUBSCRIPTION_STATUS.TRIAL_ENDED]: "neutral",
  [POLAR.SUBSCRIPTION_STATUS.UNPAID]: "destructive",
}

export const BillingSubscriptions = (): JSX.Element | undefined => {
  const t = useTranslations("pages.billing.subscriptions")
  const format = useFormat()

  const { subscriptions } = useSuspenseQuery(currentSubscriptionsQuery).data

  if (subscriptions.length === 0) {
    return
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col divide-y divide-border">
          {subscriptions.map((subscription) => (
            <li className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3 first:pt-0 last:pb-0" key={subscription.id}>
              <span className="flex min-w-0 flex-col gap-0.5">
                <span className="text-sm font-medium wrap-anywhere text-foreground">{subscription.productName}</span>
                <span className="text-spec text-muted-foreground">
                  <SubscriptionPeriod subscription={subscription} />
                </span>
              </span>
              <span className="flex flex-col items-end gap-1 text-sm font-medium text-foreground">
                <span className="tabular-nums">
                  {t(`price.${subscription.recurringInterval}`, {
                    count: subscription.recurringIntervalCount,
                    price: format.currency(subscription.price),
                  })}
                </span>
                <Badge variant={SUBSCRIPTION_STATUS_BADGES[subscription.status]}>{t(`status.${subscription.status}`)}</Badge>
              </span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}
