import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LOCALIZED_LIST_MAX_ITEMS } from "~/src/modules/_core/constants/localized-text"
import { COURSE_ICONS, COURSE_KINDS, COURSE_LEVELS, COURSE_STATUSES } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"

import { useCourseForm } from "~/src/hooks/use-course-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import {
  CourseCompactField,
  CourseListField,
  CourseOptionField,
  CourseTextAreaField,
  CourseTextField,
  RemoveItemButton,
} from "~/src/presentation/components/custom/admin/courses/course-fields"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"
import { COURSE_ICON_COMPONENTS } from "~/src/presentation/components/custom/courses/course-cover"

const LIST_NUMBER_BASE = 1

const CourseIconPreview = ({ icon }: { readonly icon: Course["select"]["icon"] }): JSX.Element => {
  const Icon = COURSE_ICON_COMPONENTS[icon]

  return (
    <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40">
      <Icon className="size-4 text-foreground" />
    </span>
  )
}

type CourseFormApi = ReturnType<typeof useCourseForm>["form"]

interface CourseFieldsProps {
  readonly form: CourseFormApi
  readonly languages: ReturnType<typeof useCourseForm>["languages"]
}

const CourseList = ({ form, languages, list }: CourseFieldsProps & { readonly list: "outcomes" | "prerequisites" }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.form")

  const { locale } = languages

  return (
    <form.Field key={locale} mode="array" name={`${list}.${locale}`}>
      {(field) => (
        <CourseListField addLabel={t(`${list}.add`)} field={field} label={t(`${list}.label`)} lang={locale} max={LOCALIZED_LIST_MAX_ITEMS}>
          {(index, remove) => (
            <div className="flex items-start gap-2">
              <form.Field name={`${list}.${locale}[${index}].text`}>
                {(item) => (
                  <CourseCompactField
                    field={item}
                    id={`course-${list}-${locale}-${String(index)}`}
                    label={t(`${list}.item`, { number: index + LIST_NUMBER_BASE })}
                    lang={locale}
                  />
                )}
              </form.Field>
              <RemoveItemButton label={t(`${list}.remove`, { number: index + LIST_NUMBER_BASE })} onRemove={remove} />
            </div>
          )}
        </CourseListField>
      )}
    </form.Field>
  )
}

const CourseTexts = ({ form, languages }: CourseFieldsProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.form")

  const { locale, texts } = languages

  return (
    <>
      <FormLanguages languages={languages}>
        <TranslationsSheet
          fields={[
            { id: "title", label: t("courseTitle") },
            { id: "summary", label: t("summary") },
          ]}
          languages={languages}
        >
          {({ label, language, text }) => (
            <form.Field name={`${text}.${language}`}>
              {(field) => (
                <>
                  {text === "title" && (
                    <CourseTextField field={field} id={`translation-${text}-${language}`} label={label} lang={language} />
                  )}
                  {text === "summary" && (
                    <CourseTextAreaField field={field} id={`translation-${text}-${language}`} label={label} lang={language} />
                  )}
                </>
              )}
            </form.Field>
          )}
        </TranslationsSheet>
      </FormLanguages>
      <form.Field key={`title-${locale}`} name={`title.${locale}`}>
        {(field) => (
          <CourseTextField
            field={field}
            id={`course-title-${locale}`}
            label={t("courseTitle")}
            lang={locale}
            source={texts.title[I18N.DEFAULT_LOCALE]}
          />
        )}
      </form.Field>
      <form.Field key={`summary-${locale}`} name={`summary.${locale}`}>
        {(field) => (
          <CourseTextAreaField
            field={field}
            id={`course-summary-${locale}`}
            label={t("summary")}
            lang={locale}
            source={texts.summary[I18N.DEFAULT_LOCALE]}
          />
        )}
      </form.Field>
    </>
  )
}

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
            <CourseTexts form={form} languages={languages} />

            <form.Field name="slug">{(field) => <CourseTextField field={field} id="course-slug" isCode label={t("slug")} />}</form.Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <form.Field name="kind">
                {(field) => (
                  <CourseOptionField label={t("kind")} onChange={field.handleChange} options={COURSE_KINDS} value={field.state.value}>
                    {(kind) => t(`kinds.${kind}`)}
                  </CourseOptionField>
                )}
              </form.Field>
              <form.Field name="status">
                {(field) => (
                  <CourseOptionField label={t("status")} onChange={field.handleChange} options={COURSE_STATUSES} value={field.state.value}>
                    {(status) => t(`statuses.${status}`)}
                  </CourseOptionField>
                )}
              </form.Field>
              <form.Field name="level">
                {(field) => (
                  <CourseOptionField label={t("level")} onChange={field.handleChange} options={COURSE_LEVELS} value={field.state.value}>
                    {(level) => t(`levels.${level}`)}
                  </CourseOptionField>
                )}
              </form.Field>
              <form.Field name="icon">
                {(field) => (
                  <div className="flex items-end gap-2">
                    <CourseOptionField label={t("icon")} onChange={field.handleChange} options={COURSE_ICONS} value={field.state.value}>
                      {(icon) => t(`icons.${icon}`)}
                    </CourseOptionField>
                    <CourseIconPreview icon={field.state.value} />
                  </div>
                )}
              </form.Field>
            </div>

            <CourseList form={form} languages={languages} list="outcomes" />

            <CourseList form={form} languages={languages} list="prerequisites" />
          </FieldGroup>
        </CardContent>
        <CardFooter className="justify-end">
          <Button isPending={isPending} type="submit">
            {t(course === undefined ? "create" : "save")}
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}
