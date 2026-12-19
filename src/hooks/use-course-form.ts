import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useRouter } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { COURSE_ICON, COURSE_KIND, COURSE_LEVEL, COURSE_QUERY_KEYS, COURSE_STATUS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation, courseFormValues } from "~/src/modules/course/course.utils"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { createCourseMutation } from "~/src/modules/course/use-cases/create-course"
import { updateCourseMutation } from "~/src/modules/course/use-cases/update-course"

import { useFormLocale } from "~/src/hooks/use-form-locale"
import { useSlugConflict } from "~/src/hooks/use-slug-conflict"

const NEW_COURSE: Course["courseForm"] = {
  icon: COURSE_ICON.BOOK_OPEN,
  kind: COURSE_KIND.COURSE,
  level: COURSE_LEVEL.BEGINNER,
  outcomes: {},
  prerequisites: {},
  slug: "",
  status: COURSE_STATUS.DRAFT,
  summary: { [I18N.DEFAULT_LOCALE]: "" },
  title: { [I18N.DEFAULT_LOCALE]: "" },
}

export const useCourseForm = (course: Course["select"] | undefined) => {
  const t = useTranslations("pages.admin.courses.form")
  const router = useRouter()
  const queryClient = useQueryClient()
  const refuseTakenSlug = useSlugConflict({ controlId: "course-slug", message: "courseSlugTaken" })

  const create = useMutation({
    ...createCourseMutation,

    onSuccess: async ({ id }) => {
      await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
      toast.success(t("created"))
      await router.navigate({ ignoreBlocker: true, params: { courseId: id }, to: "/admin/courses/$courseId" })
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
    defaultValues: course === undefined ? NEW_COURSE : courseFormValues(course),
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ formApi, value }) => {
      const fields = courseZodSchemas.courseForm.parse(value)
      const onError = refuseTakenSlug(formApi)
      if (course === undefined) {
        create.mutate(fields, { onError })

        return
      }

      update.mutate(
        { ...fields, courseId: course.id },
        {
          onError,

          onSuccess: (saved) => {
            formApi.reset(courseFormValues(saved), { keepDefaultValues: true })
          },
        },
      )
    },

    validators: { onChange: courseZodSchemas.courseForm },
  })

  const languages = useFormLocale({
    form,

    localized: ({ outcomes, prerequisites, summary, title }) => ({
      lists: [outcomes, prerequisites],
      texts: { summary, title },
    }),
  })

  return { form, isPending: create.isPending || update.isPending, languages }
}
