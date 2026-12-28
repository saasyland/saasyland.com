import { type JSX, useState } from "react"

import { linkOptions } from "@tanstack/react-router"
import { ExternalLink, Link2, Pencil, Trash2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { localizeHref } from "~/src/integrations/use-intl/i18n.paths"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { COURSE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { coursePath } from "~/src/modules/course/course.utils"

import { copyText } from "~/src/lib/browser/copy-text"

import { DropdownMenuItem, DropdownMenuSeparator } from "~/src/presentation/components/shadcn/dropdown-menu"

import { DeleteCoursesDialog } from "~/src/presentation/components/custom/admin/courses/delete-courses-dialog"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

import { ROUTES } from "~/src/routes"

export const CourseActions = ({ course }: { readonly course: Course["listRow"] }): JSX.Element => {
  const t = useTranslations("pages.admin.courses.actions")
  const [isDeleting, setIsDeleting] = useState(false)
  const title = localize({ locale: getCurrentLocale(), text: course.title })
  const path = coursePath(course.slug)

  const copyLink = (): void => {
    const link = new URL(localizeHref({ href: path, locale: getCurrentLocale() }), globalThis.location.origin)

    void copyText({ copied: t("copied"), failed: t("copyFailed"), text: link.href })
  }

  return (
    <div className="flex justify-end">
      <RowMenu label={t("menu", { title })}>
        <DropdownMenuItem href={linkOptions({ params: { courseId: course.id }, to: ROUTES.ADMIN.COURSES.COURSE })} textValue={t("edit")}>
          <Pencil aria-hidden />
          {t("edit")}
        </DropdownMenuItem>
        {course.status === COURSE.STATUS.PUBLISHED && (
          <DropdownMenuItem href={path} target="_blank" textValue={t("view")}>
            <ExternalLink aria-hidden />
            {t("view")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onAction={copyLink} textValue={t("copyLink")}>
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
      <DeleteCoursesDialog courses={[course]} isOpen={isDeleting} onOpenChange={setIsDeleting} />
    </div>
  )
}
