import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"
import * as zod from "zod"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { LESSON_ACCESS, LESSON_FORMAT, LESSON_SAVED_TOAST_ID, LESSON_STATUS } from "~/src/modules/lesson/lesson.constants"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { createLessonMutation } from "~/src/modules/lesson/use-cases/create-lesson"

import { useFormLocale } from "~/src/hooks/use-form-locale"
import { useSlugConflict } from "~/src/hooks/use-slug-conflict"
import { uploadLessonVideo } from "~/src/hooks/use-video-upload"

import { attemptAsync } from "~/src/lib/errors/result"

const lessonFormSchema = lessonZodSchemas.createLesson.omit({ chapterId: true }).extend({ recording: zod.file().optional() })

const NEW_LESSON: zod.input<typeof lessonFormSchema> = {
  access: LESSON_ACCESS.PAID,
  format: LESSON_FORMAT.VIDEO,
  slug: "",
  status: LESSON_STATUS.DRAFT,
  summary: { [I18N.DEFAULT_LOCALE]: "" },
  title: { [I18N.DEFAULT_LOCALE]: "" },
}

interface SavedRecording extends Pick<zod.output<typeof lessonFormSchema>, "format" | "recording"> {
  readonly id: string
}

export const useNewLessonForm = ({ chapterId, onSaved }: { readonly chapterId: string; readonly onSaved: () => void }) => {
  const t = useTranslations("pages.admin.courses.lesson")
  const queryClient = useQueryClient()
  const refuseTakenSlug = useSlugConflict({ controlId: "lesson-slug", message: "lessonSlugTaken" })
  const create = useMutation(courseEditorMutation({ ...createLessonMutation, queryClient }))

  const uploadRecording = ({ format, id, recording }: SavedRecording): string => {
    if (format === LESSON_FORMAT.VIDEO && recording) {
      void uploadLessonVideo({ file: recording, lessonId: id, queryClient })

      return t("savedUploading")
    }

    return t("saved")
  }

  const form = useForm({
    defaultValues: NEW_LESSON,
    listeners: { onBlur: validateOnBlur },

    onSubmit: async ({ formApi, value: { recording, ...lesson } }) => {
      const created = await attemptAsync(() => create.mutateAsync({ ...lesson, chapterId }))
      if (created.ok) {
        toast.success(uploadRecording({ format: lesson.format, id: created.value.id, recording }), { id: LESSON_SAVED_TOAST_ID })
        formApi.reset()
        onSaved()

        return
      }

      refuseTakenSlug(formApi)(created.error)
    },

    validators: { onChange: lessonFormSchema },
  })

  const languages = useFormLocale({ form, localized: ({ summary, title }) => ({ texts: { summary, title } }) })

  return { form, isPending: create.isPending, languages }
}
