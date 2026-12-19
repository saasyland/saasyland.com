import type { JSX } from "react"

import { type ErrorComponentProps, useRouter } from "@tanstack/react-router"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { useRouteErrorRecovery } from "~/src/hooks/use-route-error-recovery"

import { cn } from "~/src/lib/cn"

import { ContentPage } from "~/src/presentation/components/custom/content-page"
import { ctaVariants } from "~/src/presentation/components/custom/cta-link"

export const DefaultError = ({ error }: ErrorComponentProps): JSX.Element => {
  const t = useTranslations("errors.global")
  const router = useRouter()
  const isReloading = useRouteErrorRecovery(error)

  if (isReloading) {
    return <div aria-busy="true" className="flex-1" data-slot="default-error" />
  }

  return (
    <div className="flex-1" data-slot="default-error" role="alert">
      <ContentPage lead={t("description")} title={t("title")}>
        <div className="mt-10">
          <Button
            className={cn(ctaVariants({ variant: "primary" }), "cursor-pointer")}
            onPress={() => {
              void router.invalidate()
            }}
          >
            {t("retry")}
          </Button>
        </div>
      </ContentPage>
    </div>
  )
}
