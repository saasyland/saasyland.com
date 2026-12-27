import type { JSX } from "react"

import { Trash2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useTableContext } from "~/src/integrations/tanstack-table/table.hook"

import type { Course } from "~/src/modules/course/course.types"

import { AlertDialogTrigger } from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"

import { DeleteCoursesDialog } from "~/src/presentation/components/custom/admin/courses/delete-courses-dialog"

export const DeleteCoursesButton = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.delete")
  const courses = useTableContext<Course["listRow"]>()
    .getSelectedRowModel()
    .rows.map(({ original }) => original)

  return (
    <AlertDialogTrigger>
      <Button className="text-destructive hover:bg-destructive/10 hover:text-destructive" size="sm" variant="outline">
        <Trash2 aria-hidden />
        {t("confirm", { count: courses.length })}
      </Button>
      <DeleteCoursesDialog courses={courses} />
    </AlertDialogTrigger>
  )
}
