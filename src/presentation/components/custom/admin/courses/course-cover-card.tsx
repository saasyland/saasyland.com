import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { getRouteApi } from "@tanstack/react-router"
import { Trash2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { submitForm } from "~/src/integrations/tanstack-form/form.submit"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"

import { localize } from "~/src/modules/_core/utils/localized-text"
import { courseEditorQuery } from "~/src/modules/course/use-cases/get-course-editor"

import { useCourseCoverForm } from "~/src/hooks/courses/use-course-cover-form"

import { AlertDialogTrigger } from "~/src/presentation/components/shadcn/alert-dialog"
import { Button } from "~/src/presentation/components/shadcn/button"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { CourseCoverField } from "~/src/presentation/components/custom/admin/courses/course-cover-field"
import { CourseCover } from "~/src/presentation/components/custom/courses/course-cover"
import { ConfirmDialog } from "~/src/presentation/components/custom/feedback/confirm-dialog"

import { ROUTES } from "~/src/routes"

const PREVIEW_SIZES = "28rem"

const route = getRouteApi(ROUTES.ADMIN.COURSES.COURSE)

export const CourseCoverCard = (): JSX.Element => {
  const t = useTranslations("pages.admin.courses.cover")

  const { courseId } = route.useParams()

  const { course } = useSuspenseQuery(courseEditorQuery({ courseId })).data
  const hasCover = Boolean(course.cover)

  const { form, isUploading, remove } = useCourseCoverForm()

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{t("title")}</h2>
          </CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <CourseCover
            className="w-full rounded-md border border-border"
            course={{ cover: course.cover, icon: course.icon, title: localize({ locale: getCurrentLocale(), text: course.title }) }}
            sizes={PREVIEW_SIZES}
          />
          <form.Field name="file">{(field) => <CourseCoverField field={field} />}</form.Field>
        </CardContent>
        <CardFooter className="flex-wrap justify-end gap-2">
          {hasCover && (
            <AlertDialogTrigger>
              <Button isPending={remove.isPending} size="sm" variant="outline">
                <Trash2 aria-hidden className="size-4" />
                {t("remove")}
              </Button>
              <ConfirmDialog
                cancel={t("removeDialog.cancel")}
                confirm={t("removeDialog.confirm")}
                description={t("removeDialog.description")}
                onPress={() => {
                  remove.mutate({ courseId })
                }}
                title={t("removeDialog.title")}
              />
            </AlertDialogTrigger>
          )}
          <Button isPending={isUploading} size="sm" type="submit">
            {hasCover ? t("replace") : t("upload")}
          </Button>
        </CardFooter>
      </Card>
    </form>
  )
}
