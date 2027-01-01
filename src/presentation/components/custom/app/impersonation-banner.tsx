import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { StopImpersonatingButton } from "~/src/presentation/components/custom/app/stop-impersonating-button"

export const ImpersonationBanner = (): JSX.Element | undefined => {
  const t = useTranslations("components.custom.impersonation-banner")

  const current = useSuspenseQuery(currentSessionQuery).data
  const isImpersonated = Boolean(current?.session.impersonatedBy)

  if (current && isImpersonated) {
    const { email, name } = current.user

    return (
      <section
        aria-label={t("label")}
        className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-amber-500/30 bg-amber-500/10 px-3 py-2 md:px-5"
      >
        <p className="text-body-sm text-foreground">{t("message", { email, name })}</p>
        <StopImpersonatingButton user={current.user} />
      </section>
    )
  }
}
