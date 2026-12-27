import { type ComponentProps, type JSX, use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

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

import { CourseTextFields } from "~/src/presentation/components/custom/admin/courses/course-text-fields"

const route = getRouteApi("/admin/courses/$courseId")

interface ChapterDialogProps extends Pick<ComponentProps<typeof Dialog>, "isOpen" | "onOpenChange"> {
  readonly chapter?: Course["editorChapter"]
}

export const ChapterDialog = ({ chapter, ...props }: ChapterDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.chapter")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const { courseId } = route.useParams()

  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }

  const create = useMutation(courseEditorMutation({ ...createChapterMutation, onError, queryClient }))
  const update = useMutation(courseEditorMutation({ ...updateChapterMutation, onError, queryClient }))

  const form = useForm({
    defaultValues: { summary: chapter?.summary ?? {}, title: chapter?.title ?? {} },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      if (chapter) {
        update.mutate(
          { ...value, chapterId: chapter.id },
          {
            onSuccess: () => {
              toast.success(t("saved"))
              props.onOpenChange?.(false)
            },
          },
        )

        return
      }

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

  const languages = useFormLocale({ form, texts: ["summary", "title"] })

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
          <DialogTitle>{chapter ? t("edit") : t("add")}</DialogTitle>
        </DialogHeader>
        <FieldGroup>
          <CourseTextFields
            fields={[
              { id: "title", label: t("title") },
              { id: "summary", label: t("summary") },
            ]}
            form={form}
            languages={languages}
            idPrefix="chapter"
          />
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
