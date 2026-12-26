import type { JSX } from "react"

import type { ErrorComponentProps } from "@tanstack/react-router"
import { CircleAlert } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { isStaleBuildError } from "~/src/lib/browser/stale-build"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"

export const UnavailablePanel = ({ error }: ErrorComponentProps): JSX.Element => {
  if (isStaleBuildError(error)) {
    throw error
  }

  const t = useTranslations("pages.admin.dashboard.unavailable")

  return (
    <Card>
      <CardContent>
        <output className="flex items-center gap-2 text-body-sm text-muted-foreground">
          <CircleAlert aria-hidden className="size-4 shrink-0" />
          {t("panel")}
        </output>
      </CardContent>
    </Card>
  )
}
