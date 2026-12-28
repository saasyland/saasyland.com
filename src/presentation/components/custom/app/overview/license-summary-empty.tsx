import type { JSX } from "react"

import { KeyRound } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"
import { Card, CardContent } from "~/src/presentation/components/shadcn/card"

import { ROUTES } from "~/src/routes"

export const LicenseSummaryEmpty = (): JSX.Element => {
  const t = useTranslations("pages.license.summary")

  return (
    <Card className="lg:col-span-3">
      <CardContent className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
        <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border bg-muted/60">
          <KeyRound className="size-5 text-muted-foreground" strokeWidth={1.5} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 className="text-body font-medium text-foreground">{t("none.title")}</h2>
          <p className="text-body-sm text-pretty text-muted-foreground">{t("none.description")}</p>
        </div>
        <LinkButton hash={ELEMENT_IDS.MARKETING_SECTION.PRICING} size="sm" to={ROUTES.HOME}>
          {t("none.action")}
        </LinkButton>
      </CardContent>
    </Card>
  )
}
