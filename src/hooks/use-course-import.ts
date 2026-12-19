import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"
import * as zod from "zod"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"

import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import { courseZodSchemas } from "~/src/modules/course/course.zod"
import { importCoursesMutation } from "~/src/modules/course/use-cases/import-courses"

import { useErrorMessage } from "~/src/hooks/use-error-message"

const importSchema = courseZodSchemas.importCourses.pick({ document: true, removeMissing: true })

const importFormSchema = importSchema.extend({ file: zod.file().optional() })

const NEW_IMPORT: zod.input<typeof importFormSchema> = { document: "", file: undefined, removeMissing: false }

export const useCourseImport = ({ onImported }: { readonly onImported: () => void }) => {
  const t = useTranslations("pages.admin.courses.transfer.dialog")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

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
      onImported()
    },
  })

  const form = useForm({
    defaultValues: NEW_IMPORT,
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      check.mutate({ ...importSchema.parse(value), dryRun: true })
    },

    validators: { onChange: importFormSchema },
  })

  const importDocument = (): void => {
    apply.mutate({ ...importSchema.parse(form.state.values), dryRun: false })
  }

  return { check, form, importDocument, isImporting: apply.isPending }
}
