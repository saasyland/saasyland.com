import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ORDERING } from "~/src/modules/_core/constants/ordering"

import type { useLessonForm } from "~/src/hooks/courses/use-lesson-form"

import { CourseCompactField } from "~/src/presentation/components/custom/admin/courses/course-compact-field"
import { RemoveItemButton } from "~/src/presentation/components/custom/admin/courses/remove-item-button"

interface LessonFormKeyMomentsListProps extends Readonly<Pick<ComponentProps<"ol">, "ref">> {
  readonly form: ReturnType<typeof useLessonForm>["form"]
  readonly locale: I18n["locale"]
  readonly moments: ReturnType<typeof useLessonForm>["form"]["state"]["values"]["keyMoments"]
  readonly onRemove: (index: number) => void
}

export const LessonFormKeyMomentsList = ({ form, locale, moments, onRemove, ref }: LessonFormKeyMomentsListProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.keyMoments")

  if (moments.length === 0) {
    return <p className="text-sm text-muted-foreground">{t("empty")}</p>
  }

  return (
    <ol className="flex flex-col gap-2" ref={ref}>
      {moments.map(({ id }, index) => (
        <li className="flex items-start gap-2" key={id}>
          <div className="w-24 shrink-0">
            <form.Field name={`keyMoments[${index}].at`}>
              {(at) => <CourseCompactField className="font-mono" field={at} label={t("at", { number: index + ORDERING.FIRST_POSITION })} />}
            </form.Field>
          </div>
          <form.Field key={locale} name={`keyMoments[${index}].label.${locale}`}>
            {(label) => <CourseCompactField field={label} label={t("title", { number: index + ORDERING.FIRST_POSITION })} lang={locale} />}
          </form.Field>
          <RemoveItemButton
            aria-label={t("remove", { number: index + ORDERING.FIRST_POSITION })}
            onPress={() => {
              onRemove(index)
            }}
          />
        </li>
      ))}
    </ol>
  )
}
