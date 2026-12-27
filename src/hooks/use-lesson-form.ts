import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { LESSON_SAVED_TOAST_ID, LESSON_SLUG_FIELD } from "~/src/modules/lesson/lesson.constants"
import { lessonFormValues } from "~/src/modules/lesson/lesson.form"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { updateLessonMutation } from "~/src/modules/lesson/use-cases/update-lesson"

import { useEditorLesson } from "~/src/hooks/use-editor-lesson"
import { useFormLocale } from "~/src/hooks/use-form-locale"
import { useSlugConflict } from "~/src/hooks/use-slug-conflict"

export const useLessonForm = () => {
  const t = useTranslations("pages.admin.courses.lessonEditor")
  const queryClient = useQueryClient()
  const lesson = useEditorLesson()
  const refuseTakenSlug = useSlugConflict(LESSON_SLUG_FIELD)

  const update = useMutation({
    ...updateLessonMutation,

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
      toast.success(t("saved"), { id: LESSON_SAVED_TOAST_ID })
    },
  })

  const form = useForm({
    defaultValues: lessonFormValues(lesson),
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      update.mutate(
        { ...lessonZodSchemas.lessonForm.parse(value), lessonId: lesson.id },
        {
          onError: (error) => {
            refuseTakenSlug({ error, form: formApi })
          },

          onSuccess: () => {
            formApi.reset(value, { keepDefaultValues: true })
          },
        },
      )
    },

    validators: { onChange: lessonZodSchemas.lessonForm },
  })

  const languages = useFormLocale({
    form,
    lists: ({ keyMoments }) => keyMoments.map(({ label }) => label),
    texts: ["description", "summary", "title"],
  })

  return { form, isPending: update.isPending, languages }
}
