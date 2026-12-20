import { type JSX, type ReactNode, useState } from "react"

import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { LESSON_ACCESS_LEVELS, LESSON_FORMAT, LESSON_FORMATS, LESSON_STATUSES } from "~/src/modules/lesson/lesson.constants"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"
import { useNewLessonForm } from "~/src/hooks/use-new-lesson-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTranslationField } from "~/src/presentation/components/custom/admin/courses/course-translation-field"
import { LessonDialogRecording } from "~/src/presentation/components/custom/admin/courses/lesson-dialog-recording"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { OptionField } from "~/src/presentation/components/custom/admin/option-field"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

interface LessonDialogProps {
  readonly chapterId: string
  readonly trigger: ReactNode
}

export const LessonDialog = ({ chapterId, trigger }: LessonDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.lesson")
  const [isOpen, setIsOpen] = useState(false)

  const { holders } = useCourseAccessNames()
  const { form, isPending, languages } = useNewLessonForm({
    chapterId,

    onSaved: () => {
      setIsOpen(false)
    },
  })

  return (
    <DialogTrigger isOpen={isOpen} onOpenChange={setIsOpen}>
      {trigger}
      <Dialog className="sm:max-w-2xl">
        <form
          className="flex flex-col gap-4"
          method="post"
          noValidate
          onSubmit={(event) => {
            void submitForm({ event, form, revealInvalid: languages.showFirstInvalid })
          }}
        >
          <DialogHeader>
            <DialogTitle>{t("add")}</DialogTitle>
          </DialogHeader>
          <FieldGroup>
            <FormLanguages languages={languages}>
              <TranslationsSheet
                fields={[
                  { id: "title", label: t("title") },
                  { id: "summary", label: t("summary") },
                ]}
                languages={languages}
              >
                {({ language, text }) => <CourseTranslationField form={form} language={language} text={text} />}
              </TranslationsSheet>
            </FormLanguages>
            <form.Field key={`title-${languages.locale}`} name={`title.${languages.locale}`}>
              {(field) => (
                <LocalizedTextField
                  field={field}
                  id={`lesson-title-${languages.locale}`}
                  label={t("title")}
                  lang={languages.locale}
                  source={languages.texts.title}
                >
                  <CourseFieldError field={field} fieldId={`lesson-title-${languages.locale}`} />
                </LocalizedTextField>
              )}
            </form.Field>
            <form.Field key={`summary-${languages.locale}`} name={`summary.${languages.locale}`}>
              {(field) => (
                <LocalizedTextAreaField
                  field={field}
                  id={`lesson-summary-${languages.locale}`}
                  label={t("summary")}
                  lang={languages.locale}
                  source={languages.texts.summary}
                >
                  <CourseFieldError field={field} fieldId={`lesson-summary-${languages.locale}`} />
                </LocalizedTextAreaField>
              )}
            </form.Field>

            <form.Field name="slug">
              {(field) => (
                <LocalizedTextField className="font-mono" field={field} id="lesson-slug" label={t("slug")}>
                  <CourseFieldError field={field} fieldId="lesson-slug" />
                </LocalizedTextField>
              )}
            </form.Field>

            <div className="grid gap-4 @lg/field-group:grid-cols-2 @3xl/field-group:grid-cols-3">
              <form.Field name="access">
                {(field) => (
                  <OptionField label={t("access")} onChange={field.handleChange} options={LESSON_ACCESS_LEVELS} value={field.state.value}>
                    {(access) => t(`accessLevels.${access}`, { holders })}
                  </OptionField>
                )}
              </form.Field>
              <form.Field name="status">
                {(field) => (
                  <OptionField label={t("status")} onChange={field.handleChange} options={LESSON_STATUSES} value={field.state.value}>
                    {(status) => t(`statuses.${status}`)}
                  </OptionField>
                )}
              </form.Field>
              <form.Field name="format">
                {(field) => (
                  <OptionField label={t("format")} onChange={field.handleChange} options={LESSON_FORMATS} value={field.state.value}>
                    {(format) => t(`formats.${format}`)}
                  </OptionField>
                )}
              </form.Field>
            </div>
            <form.Subscribe selector={(state) => state.values.format}>
              {(format) => format === LESSON_FORMAT.VIDEO && <LessonDialogRecording form={form} />}
            </form.Subscribe>
          </FieldGroup>
          <DialogFooter>
            <Button isPending={isPending} type="submit">
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </Dialog>
    </DialogTrigger>
  )
}
