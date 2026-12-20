import { type JSX, useState } from "react"

import { linkOptions } from "@tanstack/react-router"
import { ExternalLink, Link2, Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE_STATUS } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { coursePath } from "~/src/modules/course/course.utils"

import { DropdownMenuItem, DropdownMenuSeparator } from "~/src/presentation/components/shadcn/dropdown-menu"

import { DeleteCoursesDialog } from "~/src/presentation/components/custom/admin/courses/delete-courses-dialog"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

export const CourseActions = ({ row }: { readonly row: Course["listRow"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.actions")
  const [isDeleting, setIsDeleting] = useState(false)
  const title = localize({ locale: getCurrentLocale(), text: row.title })
  const path = coursePath(row.slug)

  const copyLink = async (): Promise<void> => {
    const link = new URL(localizeHref({ href: path, locale: getCurrentLocale() }), globalThis.location.origin)
    try {
      await navigator.clipboard.writeText(link.href)
    } catch {
      toast.error(t("copyFailed"))

      return
    }

    toast.success(t("copied"))
  }

  return (
    <div className="flex justify-end">
      <RowMenu label={t("menu", { title })}>
        <DropdownMenuItem href={linkOptions({ params: { courseId: row.id }, to: "/admin/courses/$courseId" })} textValue={t("edit")}>
          <Pencil aria-hidden />
          {t("edit")}
        </DropdownMenuItem>
        {row.status === COURSE_STATUS.PUBLISHED && (
          <DropdownMenuItem href={path} target="_blank" textValue={t("view")}>
            <ExternalLink aria-hidden />
            {t("view")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          onAction={() => {
            void copyLink()
          }}
          textValue={t("copyLink")}
        >
          <Link2 aria-hidden />
          {t("copyLink")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onAction={() => {
            setIsDeleting(true)
          }}
          variant="destructive"
          textValue={t("delete")}
        >
          <Trash2 aria-hidden />
          {t("delete")}
        </DropdownMenuItem>
      </RowMenu>
      <DeleteCoursesDialog courses={[row]} isOpen={isDeleting} onOpenChange={setIsDeleting} />
    </div>
  )
}
