import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { COURSE_KINDS, COURSE_LEVELS, COURSE_SLUG_FIELD, COURSE_STATUSES } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

import { useCourseForm } from "~/src/hooks/use-course-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseFormList } from "~/src/presentation/components/custom/admin/courses/course-form-list"
import { CourseIconField } from "~/src/presentation/components/custom/admin/courses/course-icon-field"
import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"

export const CourseForm = ({ course }: { readonly course?: Course["select"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.form")

  const { form, isPending, languages } = useCourseForm(course)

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
            <h2>{t("title")}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <FieldGroup>
            <CourseTextFields
              fields={[
                { id: "title", label: t("courseTitle") },
                { id: "summary", label: t("summary") },
              ]}
              form={form}
              languages={languages}
              idPrefix="course"
            />

            <form.Field name="slug">
              {(field) => (
                <LocalizedTextField className="font-mono" field={field} id={COURSE_SLUG_FIELD.controlId} label={t("slug")}>
                  <CourseFieldError field={field} fieldId={COURSE_SLUG_FIELD.controlId} />
                </LocalizedTextField>
              )}
            </form.Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <form.Field name="kind">
                {(field) => (
                  <OptionField label={t("kind")} onChange={field.handleChange} options={COURSE_KINDS} value={field.state.value}>
                    {(kind) => t(`kinds.${kind}`)}
                  </OptionField>
                )}
              </form.Field>
              <form.Field name="status">
                {(field) => (
                  <OptionField label={t("status")} onChange={field.handleChange} options={COURSE_STATUSES} value={field.state.value}>
                    {(status) => t(`statuses.${status}`)}
                  </OptionField>
                )}
              </form.Field>
              <form.Field name="level">
                {(field) => (
                  <OptionField label={t("level")} onChange={field.handleChange} options={COURSE_LEVELS} value={field.state.value}>
                    {(level) => t(`levels.${level}`)}
                  </OptionField>
                )}
              </form.Field>
              <form.Field name="icon">{(field) => <CourseIconField field={field} />}</form.Field>
            </div>

            <CourseFormList form={form} list="outcomes" locale={languages.locale} />

            <CourseFormList form={form} list="prerequisites" locale={languages.locale} />
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end">
          <Button isPending={isPending} type="submit">
            {course ? t("save") : t("create")}
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}
