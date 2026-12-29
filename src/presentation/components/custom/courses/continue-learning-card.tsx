import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { Card, CardAction, CardContent, CardHeader, CardTitle } from "~/src/presentation/components/shadcn/card"

import { ContinueLearningCourse } from "~/src/presentation/components/custom/courses/continue-learning-course"

import { ROUTES } from "~/src/routes"

export const ContinueLearningCard = (): JSX.Element => {
  const t = useTranslations("components.custom.continue-learning")

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>
          <h2>{t("title")}</h2>
        </CardTitle>
        <CardAction>
          <Link
            className="rounded-sm text-body-sm text-muted-foreground transition-colors duration-200 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            to={ROUTES.COURSES.INDEX}
          >
            {t("all")}
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col justify-center">
        <ContinueLearningCourse />
      </CardContent>
    </Card>
  )
}
