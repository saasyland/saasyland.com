import type { JSX } from "react"

import { type ErrorComponentProps, useRouter } from "@tanstack/react-router"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useStaleBuildReload } from "~/src/hooks/use-stale-build-reload"

import { ctaVariants } from "~/src/presentation/components/custom/navigation/cta-link"
import { ContentPage } from "~/src/presentation/components/custom/page/content-page"

export const DefaultError = ({ error }: ErrorComponentProps): JSX.Element => {
  const t = useTranslations("errors.global")
  const router = useRouter()
  const isReloading = useStaleBuildReload(error)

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
