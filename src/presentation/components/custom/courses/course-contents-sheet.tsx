import type { JSX } from "react"

import { ListOrdered } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Sheet, SheetTitle, SheetTrigger } from "~/src/presentation/components/shadcn/sheet"

import { CourseContents } from "~/src/presentation/components/custom/courses/course-contents"

export const CourseContentsSheet = (): JSX.Element => {
  const t = useTranslations("pages.courses.lesson")

  return (
    <SheetTrigger>
      <Button size="sm" variant="outline">
        <ListOrdered aria-hidden className="size-3.5" />
        {t("contents")}
      </Button>
      <Sheet className="dark w-[min(24rem,90vw)] text-foreground" side="left">
        <SheetTitle className="sr-only">{t("contents")}</SheetTitle>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 pt-14 pb-8">
          <CourseContents />
        </div>
      </Sheet>
    </SheetTrigger>
  )
}
