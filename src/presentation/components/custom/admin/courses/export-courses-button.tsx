import type { JSX } from "react"

import { useMutation } from "@tanstack/react-query"
import { Download } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { exportCoursesMutation } from "~/src/modules/course/use-cases/export-courses"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { jsonFileText } from "~/src/lib/encoding/json-file"
import { downloadFile } from "~/src/lib/files/download"
import { isoDate } from "~/src/lib/time/iso-date"

import { Button } from "~/src/presentation/components/shadcn/button"

interface ExportCoursesButtonProps {
  readonly course?: Pick<Course["select"], "id" | "slug">
}

export const ExportCoursesButton = ({ course }: ExportCoursesButtonProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses.transfer")
  const errorMessage = useErrorMessage()

  const { isPending, mutate } = useMutation({
    ...exportCoursesMutation,

    onError: (error) => {
      toast.error(errorMessage(error))
    },

    onSuccess: (document) => {
      const fileName = `${course?.slug ?? "courses"}-${isoDate(new Date())}.json`
      downloadFile({ content: jsonFileText(document), fileName, type: COURSE.DOCUMENT_MEDIA_TYPE })
      toast.success(t("exported", { fileName }))
    },
  })

  return (
    <Button
      className="h-9 gap-2"
      isPending={isPending}
      onPress={() => {
        mutate(course ? { courseId: course.id } : {})
      }}
      size="sm"
      variant="outline"
    >
      <Download aria-hidden className="size-4" />
      {course ? t("export") : t("exportAll")}
    </Button>
  )
}
