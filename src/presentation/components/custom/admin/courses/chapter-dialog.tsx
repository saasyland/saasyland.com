import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { chapterZodSchemas } from "~/src/modules/chapter/chapter.zod"
import { createChapterMutation } from "~/src/modules/chapter/use-cases/create-chapter"
import { updateChapterMutation } from "~/src/modules/chapter/use-cases/update-chapter"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useFormLocale } from "~/src/hooks/use-form-locale"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTranslationField } from "~/src/presentation/components/custom/admin/courses/course-translation-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { LocalizedTextAreaField } from "~/src/presentation/components/custom/admin/localized-text-area-field"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

const chapterSchema = chapterZodSchemas.updateChapter.pick({ summary: true, title: true })

const route = getRouteApi("/admin/courses/$courseId")

interface ChapterDialogProps {
  readonly chapter?: Course["editorChapter"]
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
}

export const ChapterDialog = ({ chapter, isOpen, onOpenChange }: ChapterDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.chapter")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { courseId } = route.useParams()

  const onSuccess = (): void => {
    toast.success(t("saved"))
    onOpenChange(false)
  }
  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }
  const create = useMutation(courseEditorMutation({ ...createChapterMutation, onError, onSuccess, queryClient }))
  const update = useMutation(courseEditorMutation({ ...updateChapterMutation, onError, onSuccess, queryClient }))

  const form = useForm({
    defaultValues: { summary: chapter?.summary ?? {}, title: chapter?.title ?? { [I18N.DEFAULT_LOCALE]: "" } },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      if (chapter) {
        update.mutate({ ...value, chapterId: chapter.id })

        return
      }

      create.mutate({ ...value, courseId })
    },

    validators: { onChange: chapterSchema },
  })

  const languages = useFormLocale({ form, localized: ({ summary, title }) => ({ texts: { summary, title } }) })

  return (
    <Dialog isOpen={isOpen} onOpenChange={onOpenChange} className="sm:max-w-lg">
      <form
        className="flex flex-col gap-4"
        method="post"
        noValidate
        onSubmit={(event) => {
          void submitForm({ event, form, revealInvalid: languages.showFirstInvalid })
        }}
      >
        <DialogHeader>
          <DialogTitle>{chapter ? t("edit") : t("add")}</DialogTitle>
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
                id={`chapter-title-${languages.locale}`}
                label={t("title")}
                lang={languages.locale}
                source={languages.texts.title}
              >
                <CourseFieldError field={field} fieldId={`chapter-title-${languages.locale}`} />
              </LocalizedTextField>
            )}
          </form.Field>
          <form.Field key={`summary-${languages.locale}`} name={`summary.${languages.locale}`}>
            {(field) => (
              <LocalizedTextAreaField
                field={field}
                id={`chapter-summary-${languages.locale}`}
                label={t("summary")}
                lang={languages.locale}
                source={languages.texts.summary}
              >
                <CourseFieldError field={field} fieldId={`chapter-summary-${languages.locale}`} />
              </LocalizedTextAreaField>
            )}
          </form.Field>
        </FieldGroup>
        <DialogFooter>
          <Button isPending={create.isPending || update.isPending} type="submit">
            {t("save")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
