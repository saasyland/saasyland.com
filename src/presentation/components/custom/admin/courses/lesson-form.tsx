import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { RICH_TEXT_CODE_MARK } from "~/src/modules/_core/constants/text"
import type { Course } from "~/src/modules/course/course.types"
import { LESSON_ACCESS_LEVELS, LESSON_FORMAT, LESSON_KEY_MOMENTS_MAX_ITEMS, LESSON_STATUSES } from "~/src/modules/lesson/lesson.constants"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"
import { useEditableList } from "~/src/hooks/use-editable-list"
import type { FormLocale } from "~/src/hooks/use-form-locale"
import { useLessonForm } from "~/src/hooks/use-lesson-form"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"
import { FieldDescription, FieldGroup, FieldLegend, FieldSet } from "~/src/presentation/components/shadcn/field"

import {
  CourseCompactField,
  CourseOptionField,
  CourseRichTextField,
  CourseTextAreaField,
  CourseTextField,
  RemoveItemButton,
} from "~/src/presentation/components/custom/admin/courses/course-fields"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"
import { UnsavedChangesDialog } from "~/src/presentation/components/custom/admin/unsaved-changes-dialog"

const MOMENT_NUMBER_BASE = 1
const DESCRIPTION_HINT = { example: `${RICH_TEXT_CODE_MARK}bun run dev${RICH_TEXT_CODE_MARK}`, mark: RICH_TEXT_CODE_MARK }

type LessonFormApi = ReturnType<typeof useLessonForm>["form"]

const KeyMomentsField = ({ form, locale }: { readonly form: LessonFormApi; readonly locale: SupportedLocale }): JSX.Element => {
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
                          field={at}
                          id={`key-moment-at-${String(index)}`}
                          isCode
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
                    label={t("remove", { number: index + MOMENT_NUMBER_BASE })}
                    onRemove={() => {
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

interface LessonTextsProps {
  readonly form: LessonFormApi
  readonly languages: FormLocale<"description" | "summary" | "title">
}

const LessonTexts = ({ form, languages }: LessonTextsProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses")

  const { locale, texts } = languages

  return (
    <>
      <FormLanguages languages={languages}>
        <TranslationsSheet
          fields={[
            { id: "title", label: t("lesson.title") },
            { id: "summary", label: t("lesson.summary") },
            { id: "description", label: t("lessonEditor.description") },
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
                  {text !== "title" && (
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
            id={`lesson-title-${locale}`}
            label={t("lesson.title")}
            lang={locale}
            source={texts.title[I18N.DEFAULT_LOCALE]}
          />
        )}
      </form.Field>
      <form.Field key={`summary-${locale}`} name={`summary.${locale}`}>
        {(field) => (
          <CourseTextAreaField
            field={field}
            id={`lesson-summary-${locale}`}
            label={t("lesson.summary")}
            lang={locale}
            source={texts.summary[I18N.DEFAULT_LOCALE]}
          />
        )}
      </form.Field>
      <form.Field key={`description-${locale}`} name={`description.${locale}`}>
        {(field) => (
          <CourseRichTextField
            field={field}
            hint={t("lessonEditor.descriptionHint", DESCRIPTION_HINT)}
            id={`lesson-description-${locale}`}
            label={t("lessonEditor.description")}
            lang={locale}
            previewLabel={t("lessonEditor.descriptionPreview")}
            source={texts.description[I18N.DEFAULT_LOCALE]}
          />
        )}
      </form.Field>
    </>
  )
}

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
            <LessonTexts form={form} languages={languages} />

            <form.Field name="slug">
              {(field) => <CourseTextField field={field} id="lesson-slug" isCode label={t("lesson.slug")} />}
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

            {lesson.format === LESSON_FORMAT.VIDEO && <KeyMomentsField form={form} locale={languages.locale} />}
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
