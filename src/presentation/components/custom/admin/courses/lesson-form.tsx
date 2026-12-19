import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import type { Course } from "~/src/modules/course/course.types"
import { LESSON_ACCESS_LEVELS, LESSON_FORMAT, LESSON_STATUSES } from "~/src/modules/lesson/lesson.constants"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"
import { useLessonForm } from "~/src/hooks/use-lesson-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { CourseOptionField } from "~/src/presentation/components/custom/admin/courses/course-option-field"
import { CourseTextField } from "~/src/presentation/components/custom/admin/courses/course-text-field"
import { LessonFormKeyMoments } from "~/src/presentation/components/custom/admin/courses/lesson-form-key-moments"
import { LessonFormTexts } from "~/src/presentation/components/custom/admin/courses/lesson-form-texts"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"

export const LessonForm = ({ lesson }: { readonly lesson: Course["editorLesson"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses")

  const { holders } = useCourseAccessNames()
  const { form, isPending, languages } = useLessonForm(lesson)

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
              {(field) => <CourseTextField className="font-mono" field={field} id="lesson-slug" label={t("lesson.slug")} />}
            </form.Field>

            <div className="grid gap-4 @lg/field-group:grid-cols-2">
              <form.Field name="access">
                {(field) => (
                  <CourseOptionField
                    label={t("lesson.access")}
                    onChange={field.handleChange}
                    options={LESSON_ACCESS_LEVELS}
                    value={field.state.value}
                  >
                    {(access) => t(`lesson.accessLevels.${access}`, { holders })}
                  </CourseOptionField>
                )}
              </form.Field>
              <form.Field name="status">
                {(field) => (
                  <CourseOptionField
                    label={t("lesson.status")}
                    onChange={field.handleChange}
                    options={LESSON_STATUSES}
                    value={field.state.value}
                  >
                    {(status) => t(`lesson.statuses.${status}`)}
                  </CourseOptionField>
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
