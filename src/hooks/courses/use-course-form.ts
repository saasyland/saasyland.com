import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE } from "~/src/modules/course/course.constants"
import { courseFormValues, newCourseValues } from "~/src/modules/course/course.form"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { createCourseMutation } from "~/src/modules/course/use-cases/create-course"
import { updateCourseMutation } from "~/src/modules/course/use-cases/update-course"

import { useFormLanguages } from "~/src/hooks/forms/use-form-languages"
import { useSlugConflict } from "~/src/hooks/forms/use-slug-conflict"

import { ROUTES } from "~/src/routes"

export const useCourseForm = (course?: Course["select"]) => {
  const t = useTranslations("pages.admin.courses.form")
  const router = useRouter()
  const queryClient = useQueryClient()
  const refuseTakenSlug = useSlugConflict(COURSE.SLUG_FIELD)

  const create = useMutation({
    ...createCourseMutation,

    onSuccess: async ({ id }) => {
      await queryClient.invalidateQueries({ queryKey: COURSE.QUERY_KEYS.ALL, refetchType: "none" })
      toast.success(t("created"))
      await router.navigate({ ignoreBlocker: true, params: { courseId: id }, to: ROUTES.ADMIN.COURSES.COURSE })
    },
  })

  const update = useMutation(
    courseEditorMutation({
      ...updateCourseMutation,

      onSuccess: () => {
        toast.success(t("saved"))
      },

      queryClient,
    }),
  )

  const form = useForm({
    defaultValues: course ? courseFormValues(course) : newCourseValues(),
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      const fields = courseZodSchemas.courseForm.parse(value)

      const onError = (error: Error): void => {
        refuseTakenSlug({ error, form: formApi })
      }

      if (course) {
        update.mutate(
          { ...fields, courseId: course.id },
          {
            onError,

            onSuccess: (saved) => {
              formApi.reset(courseFormValues(saved), { keepDefaultValues: true })
            },
          },
        )

        return
      }

      create.mutate(fields, { onError })
    },

    validators: { onChange: courseZodSchemas.courseForm },
  })

  const languages = useFormLanguages({
    form,
    lists: ({ outcomes, prerequisites }) => [outcomes, prerequisites],
    texts: ["summary", "title"],
  })

  return { form, isPending: create.isPending || update.isPending, languages }
}
