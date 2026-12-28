import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Form } from "~/src/integrations/tanstack-form/form.types"

import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { CourseGlyph } from "~/src/presentation/components/custom/courses/course-glyph"

interface CourseIconFieldProps {
  readonly field: Form<Course["select"]["icon"]>["choiceField"]
}

export const CourseIconField = ({ field }: CourseIconFieldProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.form")

  return (
    <div className="flex items-end gap-2">
      <OptionField field={field} label={t("icon")} options={COURSE.ICONS.map((id) => ({ id, label: t(`icons.${id}`) }))} />
      <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40">
        <CourseGlyph icon={field.state.value} className="size-4 text-foreground" />
      </span>
    </div>
  )
}
