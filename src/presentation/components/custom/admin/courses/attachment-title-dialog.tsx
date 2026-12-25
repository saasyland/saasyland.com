import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"
import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { updateLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/update-lesson-attachment"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useFormLocale } from "~/src/hooks/use-form-locale"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTranslationField } from "~/src/presentation/components/custom/admin/courses/course-translation-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

const titleSchema = lessonAttachmentZodSchemas.updateLessonAttachment.pick({ title: true })

interface AttachmentTitleDialogProps {
  readonly attachment: { readonly id: string; readonly title: LocalizedText }
  readonly isOpen: boolean
  readonly onOpenChange: (isOpen: boolean) => void
}

export const AttachmentTitleDialog = ({ attachment, isOpen, onOpenChange }: AttachmentTitleDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const update = useMutation({
    ...updateLessonAttachmentMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
      toast.success(t("saved"))
      onOpenChange(false)
    },
  })

  const form = useForm({
    defaultValues: { title: attachment.title },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      update.mutate({ attachmentId: attachment.id, title: value.title })
    },

    validators: { onChange: titleSchema },
  })

  const languages = useFormLocale({ form, localized: ({ title }) => ({ texts: { title } }) })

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
          <DialogTitle>{t("editFile")}</DialogTitle>
        </DialogHeader>
        <FormLanguages languages={languages}>
          <TranslationsSheet fields={[{ id: "title", label: t("titleLabel") }]} languages={languages}>
            {({ language, text }) => <CourseTranslationField form={form} language={language} text={text} />}
          </TranslationsSheet>
        </FormLanguages>
        <form.Field key={languages.locale} name={`title.${languages.locale}`}>
          {(field) => (
            <LocalizedTextField
              field={field}
              id={`attachment-title-${languages.locale}`}
              label={t("titleLabel")}
              lang={languages.locale}
              source={languages.texts.title}
            >
              <CourseFieldError field={field} fieldId={`attachment-title-${languages.locale}`} />
            </LocalizedTextField>
          )}
        </form.Field>
        <DialogFooter>
          <Button isPending={update.isPending} type="submit">
            {t("save")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
