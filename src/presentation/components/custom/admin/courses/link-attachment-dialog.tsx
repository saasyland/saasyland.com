import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE } from "~/src/modules/course/course.constants"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import type { LessonAttachment } from "~/src/modules/lesson-attachment/lesson-attachment.types"
import { lessonAttachmentZodSchemas } from "~/src/modules/lesson-attachment/lesson-attachment.zod"
import { createLessonAttachmentMutation } from "~/src/modules/lesson-attachment/use-cases/create-lesson-attachment"

import { useFormLanguages } from "~/src/hooks/forms/use-form-languages"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Dialog } from "~/src/presentation/components/shadcn/dialog"

import { CourseFieldError } from "~/src/presentation/components/custom/admin/courses/course-field-error"
import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"
import { LocalizedTextField } from "~/src/presentation/components/custom/admin/localized-text-field"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

import { ROUTE_IDS } from "~/src/routes"

const route = getRouteApi(ROUTE_IDS.ADMIN.COURSES.LESSON)

export const LinkAttachmentDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.materials")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const { lessonId } = route.useParams()

  const create = useMutation(
    courseEditorMutation({
      ...createLessonAttachmentMutation,

      onError: (error) => {
        toast.error(errorMessage(error))
      },

      queryClient,
    }),
  )

  const defaultValues: LessonAttachment["linkForm"] = { title: {}, url: "" }

  const form = useForm({
    defaultValues,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      create.mutate(
        { ...value, lessonId },
        {
          onSuccess: () => {
            toast.success(t("saved"))
            formApi.reset()
            dialog?.close()
          },
        },
      )
    },

    validators: { onChange: lessonAttachmentZodSchemas.linkForm },
  })

  const languages = useFormLanguages({ form, texts: ["title"] })

  return (
    <Dialog className="sm:max-w-lg">
      <DialogForm
        confirm={t("save")}
        form={form}
        isPending={create.isPending}
        revealInvalid={languages.showFirstInvalid}
        title={t("addLink")}
      >
        <CourseTextFields fields={[{ id: COURSE.TEXT.TITLE, label: t("titleLabel") }]} form={form} languages={languages} idPrefix="link" />
        <form.Field name="url">
          {(field) => (
            <LocalizedTextField className="font-mono" field={field} id="link-url" label={t("url")}>
              <CourseFieldError field={field} fieldId="link-url" />
            </LocalizedTextField>
          )}
        </form.Field>
      </DialogForm>
    </Dialog>
  )
}
