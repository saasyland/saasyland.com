import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { COURSE_ICONS, COURSE_KINDS, COURSE_LEVELS, COURSE_STATUSES } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

import { useCourseForm } from "~/src/hooks/use-course-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseFormList } from "~/src/presentation/components/custom/admin/courses/course-form-list"
import { CourseFormTexts } from "~/src/presentation/components/custom/admin/courses/course-form-texts"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"
import { COURSE_ICON_COMPONENTS } from "~/src/presentation/components/custom/courses/course-icons"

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
            <CourseFormTexts form={form} languages={languages} />

            <form.Field name="slug">
              {(field) => (
                <LocalizedTextField className="font-mono" field={field} id="course-slug" label={t("slug")}>
                  <CourseFieldError field={field} fieldId="course-slug" />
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
              <form.Field name="icon">
                {(field) => {
                  const Icon = COURSE_ICON_COMPONENTS[field.state.value]

                  return (
                    <div className="flex items-end gap-2">
                      <OptionField label={t("icon")} onChange={field.handleChange} options={COURSE_ICONS} value={field.state.value}>
                        {(icon) => t(`icons.${icon}`)}
                      </OptionField>
                      <span
                        aria-hidden
                        className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40"
                      >
                        <Icon className="size-4 text-foreground" />
                      </span>
                    </div>
                  )
                }}
              </form.Field>
            </div>

            <CourseFormList form={form} list="outcomes" locale={languages.locale} />

            <CourseFormList form={form} list="prerequisites" locale={languages.locale} />
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end">
          <Button isPending={isPending} type="submit">
            {t(course ? "save" : "create")}
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}
