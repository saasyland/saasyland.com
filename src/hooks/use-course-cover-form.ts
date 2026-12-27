import { useForm, useSelector } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE_COVER_QUALITY, COURSE_COVER_STORED_TYPES } from "~/src/modules/course/course.constants"
import { COVER_SIZES, coverFormData } from "~/src/modules/course/course.cover"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { removeCourseCoverMutation } from "~/src/modules/course/use-cases/remove-course-cover"
import { uploadCourseCoverMutation } from "~/src/modules/course/use-cases/upload-course-cover"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { attemptAsync } from "~/src/lib/errors/result"
import { encodeImages } from "~/src/lib/files/image-encoding"

const route = getRouteApi("/admin/courses/$courseId")

interface CoverValues {
  readonly file?: File
}

const NO_FILE: CoverValues = {}

const encodeCover = (file: File) =>
  encodeImages({
    fallbackType: COURSE_COVER_STORED_TYPES.jpg,
    file,
    preferredType: COURSE_COVER_STORED_TYPES.webp,
    quality: COURSE_COVER_QUALITY,
    sizes: COVER_SIZES,
  })

export const useCourseCoverForm = () => {
  const t = useTranslations("pages.admin.courses.cover")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const { courseId } = route.useParams()

  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }

  const upload = useMutation(
    courseEditorMutation({
      ...uploadCourseCoverMutation,
      onError,

      onSuccess: () => {
        toast.success(t("uploaded"))
      },

      queryClient,
    }),
  )

  const remove = useMutation(
    courseEditorMutation({
      ...removeCourseCoverMutation,
      onError,

      onSuccess: () => {
        toast.success(t("removed"))
      },

      queryClient,
    }),
  )

  const form = useForm({
    defaultValues: NO_FILE,
    listeners: { onBlur: validateOnBlur },

    onSubmit: async ({ formApi, value }) => {
      const { file } = courseZodSchemas.courseCoverSource.parse(value)

      const variants = await attemptAsync(() => encodeCover(file))
      if (variants.ok) {
        const uploaded = await attemptAsync(() => upload.mutateAsync(coverFormData({ courseId, variants: variants.value })))
        if (uploaded.ok) {
          formApi.reset()
        }

        return
      }

      toast.error(t("unreadable"))
    },

    validators: { onChange: courseZodSchemas.courseCoverSource },
  })

  const isUploading = useSelector(form.store, (state) => state.isSubmitting)

  return { form, isUploading, remove }
}
