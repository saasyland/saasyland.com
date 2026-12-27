import { use } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { OverlayTriggerStateContext } from "react-aria-components"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { importCoursesMutation } from "~/src/modules/course/use-cases/import-courses"

import { useErrorMessage } from "~/src/hooks/use-error-message"

export const useCourseImport = () => {
  const t = useTranslations("pages.admin.courses.transfer.dialog")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const dialog = use(OverlayTriggerStateContext)

  const onError = (error: Error): void => {
    toast.error(errorMessage(error))
  }

  const check = useMutation({ ...importCoursesMutation, onError })

  const apply = useMutation({
    ...importCoursesMutation,
    onError,

    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
      toast.success(t("imported"))
      dialog?.close()
    },
  })

  const defaultValues: Course["importForm"] = { document: "", removeMissing: false }

  const form = useForm({
    defaultValues,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      check.mutate({ document: value.document, dryRun: true, removeMissing: value.removeMissing })
    },

    validators: { onChange: courseZodSchemas.importForm },
  })

  const importDocument = (): void => {
    const { values } = form.state

    apply.mutate({ document: values.document, dryRun: false, removeMissing: values.removeMissing })
  }

  return { check, form, importDocument, isImporting: apply.isPending }
}
