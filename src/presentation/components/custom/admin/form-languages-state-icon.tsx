import type { JSX } from "react"

import { CircleAlert, CircleCheck, CircleDashed, CircleDot } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import type { LocalizedText } from "~/src/modules/_core/types/localized-text"

const STATE_ICONS = {
  [LOCALIZED_TEXT.STATE.COMPLETE]: CircleCheck,
  [LOCALIZED_TEXT.STATE.INVALID]: CircleAlert,
  [LOCALIZED_TEXT.STATE.MISSING]: CircleDashed,
  [LOCALIZED_TEXT.STATE.PARTIAL]: CircleDot,
} as const

export const FormLanguagesStateIcon = ({ state }: { readonly state: LocalizedText["localeState"] }): JSX.Element => {
  const t = useTranslations("pages.admin.components.formLanguages")
  const Icon = STATE_ICONS[state]

  return (
    <span className="inline-flex shrink-0 items-center">
      <Icon
        aria-hidden
        className={cn("size-4", {
          "text-amber-600 dark:text-amber-400": state === LOCALIZED_TEXT.STATE.PARTIAL,
          "text-destructive": state === LOCALIZED_TEXT.STATE.INVALID,
          "text-muted-foreground/70": state === LOCALIZED_TEXT.STATE.MISSING,
          "text-ring": state === LOCALIZED_TEXT.STATE.COMPLETE,
        })}
        strokeWidth={1.75}
      />
      <span className="sr-only">{t(`states.${state}`)}</span>
    </span>
  )
}
