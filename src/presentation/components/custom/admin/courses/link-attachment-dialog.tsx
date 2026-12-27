import { type ComponentProps, type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import type { LESSON_ATTACHMENT_KIND } from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { createLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/create-lesson-attachment"
import { updateLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/update-lesson-attachment"

import { useErrorMessage } from "~/src/hooks/use-error-message"
import { useFormLocale } from "~/src/hooks/use-form-locale"

import { Button } from "~/src/presentation/components/shadcn/button"
import { Dialog, DialogFooter, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"
import { FieldGroup } from "~/src/presentation/components/shadcn/field"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"

const route = getRouteApi("/admin/courses/$courseId_/lessons/$lessonId")

interface LinkAttachmentDialogProps extends Pick<ComponentProps<typeof Dialog>, "isOpen" | "onOpenChange"> {
  readonly link?: Extract<Course["editorAttachment"], { kind: typeof LESSON_ATTACHMENT_KIND.LINK }>
}

export const LinkAttachmentDialog = ({ link, ...props }: LinkAttachmentDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const { lessonId } = route.useParams()

  const onSuccess = async (): Promise<void> => {
    await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
    toast.success(t("saved"))
  }

  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }

  const create = useMutation({ ...createLessonAttachmentMutation, onError, onSuccess })
  const update = useMutation({ ...updateLessonAttachmentMutation, onError, onSuccess })

  const form = useForm({
    defaultValues: { title: link?.title ?? {}, url: link?.url ?? "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      if (link) {
        update.mutate(
          { ...value, attachmentId: link.id },
          {
            onSuccess: () => {
              props.onOpenChange?.(false)
            },
          },
        )

        return
      }

      create.mutate(
        { ...value, lessonId },
        {
          onSuccess: () => {
            formApi.reset()
            dialog?.close()
          },
        },
      )
    },

    validators: { onChange: lessonAttachmentZodSchemas.linkForm },
  })

  const languages = useFormLocale({ form, texts: ["title"] })

  return (
    <Dialog {...props} className="sm:max-w-lg">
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
          <CourseTextFields fields={[{ id: "title", label: t("titleLabel") }]} form={form} languages={languages} idPrefix="link" />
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
