import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { lessonFormValues } from "~/src/modules/course/course.utils"
import { LESSON_SAVED_TOAST_ID } from "~/src/modules/lesson/lesson.constants"
import { lessonZodSchemas } from "~/src/modules/lesson/lesson.zod"
import { updateLessonMutation } from "~/src/modules/lesson/use-cases/update-lesson"

import { useFormLocale } from "~/src/hooks/use-form-locale"
import { useSlugConflict } from "~/src/hooks/use-slug-conflict"

export const useLessonForm = (lesson: Course["editorLesson"]) => {
  const t = useTranslations("pages.admin.courses.lessonEditor")
  const queryClient = useQueryClient()
  const refuseTakenSlug = useSlugConflict({ controlId: "lesson-slug", message: "lessonSlugTaken" })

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
          onError: refuseTakenSlug(formApi),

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

    localized: ({ description, keyMoments, summary, title }) => ({
      lists: keyMoments.map(({ label }) => label),
      texts: { description, summary, title },
    }),
  })

  return { form, isPending: update.isPending, languages }
}
