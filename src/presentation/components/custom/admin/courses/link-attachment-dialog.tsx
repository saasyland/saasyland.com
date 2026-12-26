import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import type { LocalizedText } from "~/src/modules/_core/utils/localized-text"
import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { createLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/create-lesson-attachment"
import { updateLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/update-lesson-attachment"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useFormLocale } from "~/src/hooks/use-form-locale"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTranslationField } from "~/src/presentation/components/custom/admin/courses/course-translation-field"
import { FormLanguages } from "~/src/presentation/components/custom/admin/form-languages"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { TranslationsSheet } from "~/src/presentation/components/custom/admin/translations-sheet"

const linkSchema = lessonAttachmentZodSchemas.createLessonAttachment.pick({ title: true, url: true })

const route = getRouteApi("/admin/courses/$courseId_/lessons/$lessonId")

interface LinkAttachmentDialogProps {
  readonly isOpen: boolean
  readonly link?: { readonly id: string; readonly title: LocalizedText; readonly url: string }
  readonly onOpenChange: (isOpen: boolean) => void
}

export const LinkAttachmentDialog = ({ isOpen, link, onOpenChange }: LinkAttachmentDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { lessonId } = route.useParams()

  const onSuccess = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
    toast.success(t("saved"))
    onOpenChange(false)
  }
  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }
  const create = useMutation({ ...createLessonAttachmentMutation, onError, onSuccess })
  const update = useMutation({ ...updateLessonAttachmentMutation, onError, onSuccess })

  const form = useForm({
    defaultValues: { title: link?.title ?? { [I18N.DEFAULT_LOCALE]: "" }, url: link?.url ?? "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      if (link) {
        update.mutate({ ...value, attachmentId: link.id })

        return
      }

      create.mutate({ ...value, lessonId })
    },

    validators: { onChange: linkSchema },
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
          <DialogTitle>{link ? t("editLink") : t("addLink")}</DialogTitle>
        </DialogHeader>
        <FieldGroup>
          <FormLanguages languages={languages}>
            <TranslationsSheet fields={[{ id: "title", label: t("titleLabel") }]} languages={languages}>
              {({ language, text }) => <CourseTranslationField form={form} language={language} text={text} />}
            </TranslationsSheet>
          </FormLanguages>
          <form.Field key={languages.locale} name={`title.${languages.locale}`}>
            {(field) => (
              <LocalizedTextField
                field={field}
                id={`link-title-${languages.locale}`}
                label={t("titleLabel")}
                lang={languages.locale}
                source={languages.texts.title}
              >
                <CourseFieldError field={field} fieldId={`link-title-${languages.locale}`} />
              </LocalizedTextField>
            )}
          </form.Field>
          <form.Field name="url">
            {(field) => (
              <LocalizedTextField className="font-mono" field={field} id="link-url" label={t("url")}>
                <CourseFieldError field={field} fieldId="link-url" />
              </LocalizedTextField>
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
