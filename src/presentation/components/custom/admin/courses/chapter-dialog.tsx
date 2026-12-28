import { type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import type { Chapter } from "~/src/modules/chapter/chapter.types"
import { chapterZodSchemas } from "~/src/modules/chapter/chapter.zod"
import { createChapterMutation } from "~/src/modules/chapter/use-cases/create-chapter"
import { COURSE } from "~/src/modules/course/course.constants"
import { courseEditorMutation } from "~/src/modules/course/course.utils"

import { useFormLanguages } from "~/src/hooks/forms/use-form-languages"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Dialog } from "~/src/presentation/components/shadcn/dialog"

import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"
import { DialogForm } from "~/src/presentation/components/custom/feedback/dialog-form"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.ADMIN.COURSES.COURSE)

export const ChapterDialog = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.chapter")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const { courseId } = route.useParams()

  const create = useMutation(
    courseEditorMutation({
      ...createChapterMutation,

      onError: (error) => {
        toast.error(errorMessage(error))
      },

      queryClient,
    }),
  )

  const defaultValues: Chapter["chapterForm"] = { summary: {}, title: {} }

  const form = useForm({
    defaultValues,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      create.mutate(
        { ...value, courseId },
        {
          onSuccess: () => {
            toast.success(t("saved"))
            formApi.reset()
            dialog?.close()
          },
        },
      )
    },

    validators: { onChange: chapterZodSchemas.chapterForm },
  })

  const languages = useFormLanguages({ form, texts: ["summary", "title"] })

  return (
    <Dialog className="sm:max-w-lg">
      <DialogForm confirm={t("save")} form={form} isPending={create.isPending} revealInvalid={languages.showFirstInvalid} title={t("add")}>
        <CourseTextFields
          fields={[
            { id: COURSE.TEXT.TITLE, label: t("title") },
            { id: COURSE.TEXT.SUMMARY, label: t("summary") },
          ]}
          form={form}
          languages={languages}
          idPrefix="chapter"
        />
      </DialogForm>
    </Dialog>
  )
}
