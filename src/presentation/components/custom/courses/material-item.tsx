import type { JSX } from "react"

import { FileText, Link2, Lock } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { LESSON_ATTACHMENT_KIND } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { MaterialSize } from "~/src/presentation/components/custom/courses/material-size"
import { MaterialTitle } from "~/src/presentation/components/custom/courses/material-title"

export const MaterialItem = ({ attachment }: { readonly attachment: Lesson["attachment"] }): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.materials")

  const { href = "", kind } = attachment
  const Icon = kind === LESSON_ATTACHMENT_KIND.LINK ? Link2 : FileText

  return (
    <li className="flex items-center gap-3 border-b border-border py-3">
      <Icon aria-hidden className="size-4 shrink-0 text-muted-foreground" />
      <span className="min-w-0 flex-1">
        <MaterialTitle attachment={attachment} />
      </span>
      <MaterialSize attachment={attachment} />
      {href.length === 0 && (
        <>
          <Lock aria-hidden className="size-3 shrink-0 text-muted-foreground/60" strokeWidth={2.25} />
          <span className="sr-only">{t("locked")}</span>
        </>
      )}
    </li>
  )
}
