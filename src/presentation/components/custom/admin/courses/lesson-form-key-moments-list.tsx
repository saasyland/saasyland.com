import type { ComponentProps, JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { FIRST_POSITION } from "~/src/modules/_core/constants/ordering"

import type { useLessonForm } from "~/src/hooks/use-lesson-form"

import { CourseCompactField } from "~/src/presentation/components/custom/admin/courses/course-compact-field"
import { RemoveItemButton } from "~/src/presentation/components/custom/admin/courses/remove-item-button"

type LessonForm = ReturnType<typeof useLessonForm>["form"]

interface LessonFormKeyMomentsListProps extends Readonly<Pick<ComponentProps<"ol">, "ref">> {
  readonly form: LessonForm
  readonly locale: SupportedLocale
  readonly moments: LessonForm["state"]["values"]["keyMoments"]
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
              {(at) => (
                <CourseCompactField
                  className="font-mono"
                  field={at}
                  id={`key-moment-at-${index}`}
                  label={t("at", { number: index + FIRST_POSITION })}
                />
              )}
            </form.Field>
          </div>
          <form.Field key={locale} name={`keyMoments[${index}].label.${locale}`}>
            {(label) => (
              <CourseCompactField
                field={label}
                id={`key-moment-label-${locale}-${index}`}
                label={t("title", { number: index + FIRST_POSITION })}
                lang={locale}
              />
            )}
          </form.Field>
          <RemoveItemButton
            aria-label={t("remove", { number: index + FIRST_POSITION })}
            onPress={() => {
              onRemove(index)
            }}
          />
        </li>
      ))}
    </ol>
  )
}
