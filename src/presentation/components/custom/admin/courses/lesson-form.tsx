import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { LESSON_ACCESS_LEVELS, LESSON_FORMAT, LESSON_SLUG_FIELD, LESSON_STATUSES } from "~/src/modules/lesson/lesson.constants"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"
import { useEditorLesson } from "~/src/hooks/use-editor-lesson"
import { useLessonForm } from "~/src/hooks/use-lesson-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { LessonFormKeyMoments } from "~/src/presentation/components/custom/admin/courses/lesson-form-key-moments"
import { LessonFormTexts } from "~/src/presentation/components/custom/admin/courses/lesson-form-texts"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"

export const LessonForm = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses")

  const lesson = useEditorLesson()

  const { holders } = useCourseAccessNames()

  const { form, isPending, languages } = useLessonForm()

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form, revealInvalid: languages.showFirstInvalid })
      }}
    >
      <UnsavedChangesDialog form={form} />
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("lessonEditor.details")}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <LessonFormTexts form={form} languages={languages} />

            <form.Field name="slug">
              {(field) => (
                <LocalizedTextField className="font-mono" field={field} id={LESSON_SLUG_FIELD.controlId} label={t("lesson.slug")}>
                  <CourseFieldError field={field} fieldId={LESSON_SLUG_FIELD.controlId} />
                </LocalizedTextField>
              )}
            </form.Field>

            <div className="grid gap-4 @lg/field-group:grid-cols-2">
              <form.Field name="access">
                {(field) => (
                  <OptionField
                    label={t("lesson.access")}
                    onChange={field.handleChange}
                    options={LESSON_ACCESS_LEVELS}
                    value={field.state.value}
                  >
                    {(access) => t(`lesson.accessLevels.${access}`, { holders })}
                  </OptionField>
                )}
              </form.Field>
              <form.Field name="status">
                {(field) => (
                  <OptionField label={t("lesson.status")} onChange={field.handleChange} options={LESSON_STATUSES} value={field.state.value}>
                    {(status) => t(`lesson.statuses.${status}`)}
                  </OptionField>
                )}
              </form.Field>
            </div>

            {lesson.format === LESSON_FORMAT.VIDEO && <LessonFormKeyMoments form={form} locale={languages.locale} />}
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end">
          <Button isPending={isPending} type="submit">
            {t("lesson.save")}
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}
