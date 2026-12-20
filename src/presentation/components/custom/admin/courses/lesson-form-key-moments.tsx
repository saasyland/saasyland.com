import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { LESSON_KEY_MOMENTS_MAX_ITEMS } from "~/src/modules/lesson/lesson.constants"

import { useEditableList } from "~/src/hooks/use-editable-list"
import type { useLessonForm } from "~/src/hooks/use-lesson-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { FieldDescription, FieldLegend, FieldSet } from "~/src/presentation/components/shadcn/field"

import { LessonFormKeyMomentsList } from "~/src/presentation/components/custom/admin/courses/lesson-form-key-moments-list"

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
          <LessonFormKeyMomentsList
            form={form}
            locale={locale}
            moments={field.state.value}
            onRemove={(index) => {
              removeItem({
                index,

                remove: () => {
                  field.removeValue(index)
                },
              })
            }}
            ref={listRef}
          />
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
