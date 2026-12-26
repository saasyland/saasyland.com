import type { ComponentProps, JSX } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE_QUERY_KEYS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { deleteCoursesMutation } from "~/src/modules/course/use-cases/delete-courses"

import { useErrorMessage } from "~/src/hooks/use-error-message"

import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

interface DeleteCoursesDialogProps extends Pick<ComponentProps<typeof ConfirmDialog>, "isOpen" | "onOpenChange"> {
  readonly courses: readonly Course["listRow"][]
}

export const DeleteCoursesDialog = ({ courses, ...props }: DeleteCoursesDialogProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.delete")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const count = courses.length
  const title = courses.map((course) => localize({ locale: getCurrentLocale(), text: course.title })).join(", ")

  const remove = useMutation({
    ...deleteCoursesMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: async ({ ids }) => {
      await queryClient.invalidateQueries({ queryKey: COURSE_QUERY_KEYS.ALL })
      toast.success(t("success", { count: ids.length, title }))
    },
  })

  return (
    <ConfirmDialog
      {...props}
      cancel={t("cancel", { count })}
      confirm={t("confirm", { count })}
      description={t("body", { count, title })}
      onPress={() => {
        remove.mutate({ courseIds: courses.map((course) => course.id) })
      }}
      title={t("title", { count })}
    />
  )
}
