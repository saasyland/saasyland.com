import type { JSX } from "react"

import { CircleAlert } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Card, CardContent } from "~/src/presentation/components/shadcn/card"

export const UnavailablePanel = (): JSX.Element => {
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
