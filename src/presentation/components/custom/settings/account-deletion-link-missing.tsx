import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"
import { Card, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { ROUTES } from "~/src/routes"

export const AccountDeletionLinkMissing = (): JSX.Element => {
  const t = useTranslations("pages.app.delete-account")

  return (
    <Card className="max-w-2xl">
      <CardHeader className="border-b">
        <CardTitle>
          <h2>{t("missing.title")}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-6">
        <p className="text-sm text-pretty text-muted-foreground">{t("missing.description")}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <LinkButton to={ROUTES.APP.SETTINGS.INDEX} size="sm" variant="outline">
            {t("missing.back")}
          </LinkButton>
        </div>
      </CardContent>
    </Card>
  )
}
