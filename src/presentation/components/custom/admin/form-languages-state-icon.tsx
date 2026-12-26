import type { JSX } from "react"

import { CircleAlert, CircleCheck, CircleDashed, CircleDot } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { LOCALE_STATE } from "~/src/modules/_core/constants/locale"

import type { LocaleState } from "~/src/lib/forms/localized-form"

const STATE_ICONS = {
  [LOCALE_STATE.COMPLETE]: CircleCheck,
  [LOCALE_STATE.INVALID]: CircleAlert,
  [LOCALE_STATE.MISSING]: CircleDashed,
  [LOCALE_STATE.PARTIAL]: CircleDot,
} as const

export const FormLanguagesStateIcon = ({ state }: { readonly state: LocaleState }): JSX.Element => {
  const t = useTranslations("pages.admin.components.formLanguages")
  const Icon = STATE_ICONS[state]

  return (
    <span className="inline-flex shrink-0 items-center">
      <Icon
        aria-hidden
        className={cn("size-4", {
          "text-amber-600 dark:text-amber-400": state === LOCALE_STATE.PARTIAL,
          "text-destructive": state === LOCALE_STATE.INVALID,
          "text-muted-foreground/70": state === LOCALE_STATE.MISSING,
          "text-ring": state === LOCALE_STATE.COMPLETE,
        })}
        strokeWidth={1.75}
      />
      <span className="sr-only">{t(`states.${state}`)}</span>
    </span>
  )
}
