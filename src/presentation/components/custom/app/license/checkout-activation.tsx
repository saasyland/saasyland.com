import type { JSX, ReactNode } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useLocation } from "@tanstack/react-router"
import { ArrowRight, CircleCheck, Clock } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { LICENSE } from "~/src/modules/license/license.constants"
import { hasReachedTier } from "~/src/modules/license/license.utils"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { currentLicenseQuery } from "~/src/modules/license/use-cases/get-current-license"

import { useAuthRedirect } from "~/src/hooks/auth/use-auth-redirect"
import { useDeadline } from "~/src/hooks/browser/use-deadline"
import { useCelebration } from "~/src/hooks/license/use-celebration"

import { Button, buttonVariants } from "~/src/presentation/components/shadcn/button"
import { Spinner } from "~/src/presentation/components/shadcn/spinner"

import { CheckoutActivationPanel } from "~/src/presentation/components/custom/app/license/checkout-activation-panel"
import { GetStarted } from "~/src/presentation/components/custom/app/license/get-started"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

const EMAIL_TAGS = {
  email: CONTACT_EMAIL,

  mail: (chunks: ReactNode) => (
    <a
      className="font-medium text-foreground underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      href={`mailto:${CONTACT_EMAIL}`}
    >
      {chunks}
    </a>
  ),
}

export const CheckoutActivation = (): JSX.Element => {
  const t = useTranslations()

  const { checkoutId, tier } = useLocation({ select: (location) => licenseZodSchemas.licenseSearch.parse(location.search) })

  const hasTimedOut = useDeadline(LICENSE.ACTIVATION_TIMEOUT_MS)

  const { redirect } = useAuthRedirect()

  const { data, isRefetching, refetch } = useSuspenseQuery({
    ...currentLicenseQuery,
    refetchInterval: ({ state }) => (hasReachedTier(state.data?.license, tier) || hasTimedOut ? false : LICENSE.POLL_MS.ACTIVATION),
  })

  useCelebration(hasReachedTier(data.license, tier))

  if (hasReachedTier(data.license, tier)) {
    return (
      <div className="flex flex-col gap-6">
        <CheckoutActivationPanel
          body={t("pages.license.activation.active.body", { tier: t(`components.custom.pricing.tiers.${data.license.tier}.name`) })}
          icon={<CircleCheck className="size-4.5" strokeWidth={2.25} />}
          title={t("pages.license.activation.active.title")}
        >
          {redirect && (
            <a className={cn(buttonVariants({ size: "lg" }), "mt-3 gap-2")} href={redirect}>
              {t("pages.license.activation.active.continue")}
              <ArrowRight aria-hidden className="size-4" />
            </a>
          )}
        </CheckoutActivationPanel>
        <GetStarted includesKey />
      </div>
    )
  }

  if (hasTimedOut) {
    return (
      <CheckoutActivationPanel
        body={t.rich("pages.license.activation.delayed.body", EMAIL_TAGS)}
        icon={<Clock className="size-4.5" strokeWidth={2.25} />}
        title={t("pages.license.activation.delayed.title")}
      >
        <p className="text-body-sm text-muted-foreground">
          {t("pages.license.activation.delayed.reference")}{" "}
          <code className="font-mono text-spec break-all text-foreground select-all">{checkoutId}</code>
        </p>
        <Button
          className="mt-3"
          isDisabled={isRefetching}
          onPress={() => {
            void refetch()
          }}
          size="lg"
          variant="outline"
        >
          {isRefetching && <Spinner />}
          {t("pages.license.activation.delayed.retry")}
        </Button>
      </CheckoutActivationPanel>
    )
  }

  return (
    <CheckoutActivationPanel
      body={t("pages.license.activation.activating.body")}
      icon={<Spinner className="size-4.5" />}
      title={t("pages.license.activation.activating.title")}
    />
  )
}
