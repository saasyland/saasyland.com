import { type JSX, useState } from "react"

import { Trash2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { Course } from "~/src/modules/course/course.types"

import { Button } from "~/src/presentation/components/shadcn/button"

import { DeleteCoursesDialog } from "~/src/presentation/components/custom/admin/courses/delete-courses-dialog"

export const DeleteCoursesButton = ({ courses }: { readonly courses: readonly Course["listRow"][] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.delete")
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <Button
        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
        onPress={() => {
          setIsOpen(true)
        }}
        size="sm"
        variant="outline"
      >
        <Trash2 aria-hidden />
        {t("confirm", { count: courses.length })}
      </Button>
      <DeleteCoursesDialog courses={courses} isOpen={isOpen} onOpenChange={setIsOpen} />
    </>
  )
}
