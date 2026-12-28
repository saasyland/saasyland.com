import { type JSX, useState } from "react"

import { useMutation, useQueryClient } from "@tanstack/react-query"
import { getRouteApi, linkOptions } from "@tanstack/react-router"
import { Pencil, Trash2 } from "lucide-react"
import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { localize } from "~/src/modules/_core/utils/localized-text"
import type { Course } from "~/src/modules/course/course.types"
import { courseEditorMutation } from "~/src/modules/course/course.utils"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { deleteLessonMutation } from "~/src/modules/lesson/use-cases/delete-lesson"

import { useCourseAccessNames } from "~/src/hooks/courses/use-course-access-names"
import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Badge, type BadgeVariant } from "~/src/presentation/components/shadcn/badge"
import { DropdownMenuItem, DropdownMenuSeparator } from "~/src/presentation/components/shadcn/dropdown-menu"

import { CurriculumDeleteDialog } from "~/src/presentation/components/custom/admin/courses/curriculum-delete-dialog"
import { CurriculumLessonDetails } from "~/src/presentation/components/custom/admin/courses/curriculum-lesson-details"
import { CurriculumLessonVideoBadge } from "~/src/presentation/components/custom/admin/courses/curriculum-lesson-video-badge"
import { DragHandle } from "~/src/presentation/components/custom/admin/courses/drag-handle"
import { LessonAccessBadge } from "~/src/presentation/components/custom/courses/lesson-access-badge"
import { RowMenu } from "~/src/presentation/components/custom/data-grid/row-menu"

import { ROUTES } from "~/src/routes"

const LESSON_STATUS_BADGES: Record<Lesson["select"]["status"], BadgeVariant> = {
  [LESSON.STATUS.DRAFT]: "neutral",
  [LESSON.STATUS.PUBLISHED]: "accent",
}

const route = getRouteApi(ROUTES.ADMIN.COURSES.COURSE)

interface CurriculumLessonProps {
  readonly lesson: Course["editorLesson"]
  readonly number: number
}

export const CurriculumLesson = ({ lesson, number }: CurriculumLessonProps): JSX.Element => {
  const t = useTranslations("pages.admin.courses")
  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()
  const [isDeleting, setIsDeleting] = useState(false)
  const title = localize({ locale: getCurrentLocale(), text: lesson.title })

  const { courseId } = route.useParams()

  const { holders } = useCourseAccessNames()

  const remove = useMutation(
    courseEditorMutation({
      ...deleteLessonMutation,

      onError: (error) => {
        toast.error(errorMessage(error))
      },

      queryClient,
    }),
  )

  return (
    <div className="ml-4 grid grid-cols-[2rem_1.5rem_minmax(0,1fr)] items-baseline gap-x-2 gap-y-2 border-b border-l border-border py-3 pr-1 pl-2 sm:ml-6">
      <DragHandle />
      <span aria-hidden className="text-spec text-muted-foreground tabular-nums">
        {number}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-pretty text-foreground">{title}</p>
        <p className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-spec text-muted-foreground">
          <CurriculumLessonDetails lesson={lesson} />
        </p>
      </div>
      <div className="col-start-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <CurriculumLessonVideoBadge lesson={lesson} />
          <LessonAccessBadge access={lesson.access}>{t(`lesson.accessLevels.${lesson.access}`, { holders })}</LessonAccessBadge>
          <Badge variant={LESSON_STATUS_BADGES[lesson.status]}>{t(`lesson.statuses.${lesson.status}`)}</Badge>
        </div>
        <div className="ml-auto flex items-center">
          <RowMenu label={t("curriculum.menu", { name: title })}>
            <DropdownMenuItem
              href={linkOptions({ params: { courseId, lessonId: lesson.id }, to: ROUTES.ADMIN.COURSES.LESSON })}
              textValue={t("curriculum.edit")}
            >
              <Pencil aria-hidden />
              {t("curriculum.edit")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onAction={() => {
                setIsDeleting(true)
              }}
              variant="destructive"
              textValue={t("curriculum.delete")}
            >
              <Trash2 aria-hidden />
              {t("curriculum.delete")}
            </DropdownMenuItem>
          </RowMenu>
          <CurriculumDeleteDialog
            description={t("curriculum.deleteLessonBody", { name: title })}
            isOpen={isDeleting}
            onPress={() => {
              remove.mutate({ lessonId: lesson.id })
            }}
            onOpenChange={setIsDeleting}
            title={t("curriculum.deleteLessonTitle")}
          />
        </div>
      </div>
    </div>
  )
}
