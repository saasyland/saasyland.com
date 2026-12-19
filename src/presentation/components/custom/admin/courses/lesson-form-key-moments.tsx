import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LESSON_KEY_MOMENTS_MAX_ITEMS } from "~/src/modules/lesson/lesson.constants"

import { useEditableList } from "~/src/hooks/use-editable-list"
import type { useLessonForm } from "~/src/hooks/use-lesson-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { FieldDescription, FieldLegend, FieldSet } from "~/src/presentation/components/shadcn/field"

import { CourseCompactField } from "~/src/presentation/components/custom/admin/courses/course-compact-field"
import { RemoveItemButton } from "~/src/presentation/components/custom/admin/courses/remove-item-button"

const MOMENT_NUMBER_BASE = 1

interface LessonFormKeyMomentsProps {
  readonly form: ReturnType<typeof useLessonForm>["form"]
  readonly locale: SupportedLocale
}

export const LessonFormKeyMoments = ({ form, locale }: LessonFormKeyMomentsProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lessonEditor.keyMoments")

  const { addRef, listRef, removeItem } = useEditableList()

  return (
    <form.Field mode="array" name="keyMoments">
      {(field) => (
        <FieldSet className="gap-3">
          <div className="flex items-center justify-between gap-3">
            <FieldLegend className="mb-0" variant="label">
              {t("label")}
            </FieldLegend>
            <span className="font-mono text-spec text-muted-foreground">{locale}</span>
          </div>
          <FieldDescription>{t("hint")}</FieldDescription>
          {field.state.value.length === 0 && <p className="text-sm text-muted-foreground">{t("empty")}</p>}
          {field.state.value.length > 0 && (
            <ol className="flex flex-col gap-2" ref={listRef}>
              {field.state.value.map(({ id }, index) => (
                <li className="flex items-start gap-2" key={id}>
                  <div className="w-24 shrink-0">
                    <form.Field name={`keyMoments[${index}].at`}>
                      {(at) => (
                        <CourseCompactField
                          className="font-mono"
                          field={at}
                          id={`key-moment-at-${String(index)}`}
                          label={t("at", { number: index + MOMENT_NUMBER_BASE })}
                        />
                      )}
                    </form.Field>
                  </div>
                  <form.Field key={locale} name={`keyMoments[${index}].label.${locale}`}>
                    {(label) => (
                      <CourseCompactField
                        field={label}
                        id={`key-moment-label-${locale}-${String(index)}`}
                        label={t("title", { number: index + MOMENT_NUMBER_BASE })}
                        lang={locale}
                      />
                    )}
                  </form.Field>
                  <RemoveItemButton
                    aria-label={t("remove", { number: index + MOMENT_NUMBER_BASE })}
                    onPress={() => {
                      removeItem({
                        index,

                        remove: () => {
                          field.removeValue(index)
                        },
                      })
                    }}
                  />
                </li>
              ))}
            </ol>
          )}
          <Button
            className="self-start"
            isDisabled={field.state.value.length >= LESSON_KEY_MOMENTS_MAX_ITEMS}
            onPress={() => {
              field.pushValue({ at: "", id: crypto.randomUUID(), label: { [I18N.DEFAULT_LOCALE]: "" } })
            }}
            ref={addRef}
            size="sm"
            variant="outline"
          >
            {t("add")}
          </Button>
        </FieldSet>
      )}
    </form.Field>
  )
}
