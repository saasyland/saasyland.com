import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { COURSE_ICONS, type CourseIcon } from "~/src/modules/course/course.constants"

import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { COURSE_ICON_COMPONENTS } from "~/src/presentation/components/custom/courses/course-icons"

interface CourseIconFieldProps {
  readonly field: { readonly state: { readonly value: CourseIcon }; handleChange: (icon: CourseIcon) => void }
}

export const CourseIconField = ({ field }: CourseIconFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.form")
  const Icon = COURSE_ICON_COMPONENTS[field.state.value]

  return (
    <div className="flex items-end gap-2">
      <OptionField label={t("icon")} onChange={field.handleChange} options={COURSE_ICONS} value={field.state.value}>
        {(icon) => t(`icons.${icon}`)}
      </OptionField>
      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40">
        <Icon className="size-4 text-foreground" />
      </span>
    </div>
  )
}
