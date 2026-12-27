import type { JSX } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { updateLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/update-lesson-attachment"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useFormLocale } from "~/src/hooks/use-form-locale"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"

import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"

interface AttachmentTitleDialogProps {
  readonly attachment: Course["editorAttachment"]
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

    validators: { onChange: lessonAttachmentZodSchemas.titleForm },
  })

  const languages = useFormLocale({ form, texts: ["title"] })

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
        <CourseTextFields fields={[{ id: "title", label: t("titleLabel") }]} form={form} languages={languages} idPrefix="attachment" />
        <DialogFooter>
          <Button isPending={update.isPending} type="submit">
            {t("save")}
          </Button>
        </DialogFooter>
      </form>
    </Dialog>
  )
}
