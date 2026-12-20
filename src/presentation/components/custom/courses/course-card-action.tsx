import type { JSX } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

export const CourseCardAction = (): JSX.Element => {
  const t = useTranslations("pages.courses.catalogue")

  return (
    <span className="inline-flex items-center gap-2 text-body-sm font-medium text-foreground">
      {t("view")}
      <ArrowRight aria-hidden className="size-4 transition-transform duration-300 ease-exp motion-safe:group-hover:translate-x-1" />
    </span>
  )
}
