import type { JSX } from "react"

import { AlignLeft } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { LESSON_SECTION_IDS } from "~/src/modules/lesson/lesson.constants"

import { useLessonPage } from "~/src/hooks/use-lesson-page"

const TOC_MIN_ENTRIES = 2

export const LessonOnThisPage = (): JSX.Element | undefined => {
  const t = useTranslations("pages.courses.lesson")
  const { lesson } = useLessonPage()

  const entries = [
    { id: LESSON_SECTION_IDS.DESCRIPTION, isShown: lesson.description.length > 0, label: t("about") },
    { id: LESSON_SECTION_IDS.KEY_MOMENTS, isShown: lesson.keyMoments.length > 0, label: t("keyMoments") },
    { id: LESSON_SECTION_IDS.MATERIALS, isShown: lesson.attachments.length > 0, label: t("materials.title") },
  ].filter(({ isShown }) => isShown)

  if (entries.length < TOC_MIN_ENTRIES) {
    return
  }

  return (
    <nav aria-label={t("onThisPage")} className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-y border-border py-3 text-body-sm">
      <span className="inline-flex items-center gap-2 text-foreground">
        <AlignLeft aria-hidden className="size-3.5" />
        {t("onThisPage")}
      </span>
      {entries.map(({ id, label }) => (
        <a
          className="rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          href={`#${id}`}
          key={id}
        >
          {label}
        </a>
      ))}
    </nav>
  )
}
