import type { JSX } from "react"

import { Link } from "@tanstack/react-router"
import { ArrowLeft, ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { ROUTES } from "~/src/routes"

interface LessonNeighbourLinkProps {
  readonly direction: keyof Pick<ReturnType<typeof useLessonPage>, "next" | "previous">
}

export const LessonNeighbourLink = ({ direction }: LessonNeighbourLinkProps): JSX.Element | undefined => {
  const t = useTranslations("pages.courses.lesson")
  const page = useLessonPage()

  const neighbour = page[direction]
  if (neighbour) {
    return (
      <Link
        className="group flex min-w-0 flex-1 flex-col gap-1 rounded-lg border border-border p-4 transition-colors duration-200 ease-exp hover:border-ring/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        params={{ course: page.course.slug, lesson: neighbour.slug }}
        to={ROUTES.COURSES.LESSON}
      >
        <span
          className={cn("inline-flex items-center gap-1.5 text-label text-muted-foreground uppercase", {
            "self-end": direction === "next",
          })}
        >
          {direction === "previous" && <ArrowLeft aria-hidden className="size-3" />}
          {t(direction)}
          {direction === "next" && <ArrowRight aria-hidden className="size-3" />}
        </span>
        <span className={cn("text-body-sm text-pretty text-foreground", { "text-right": direction === "next" })}>{neighbour.title}</span>
      </Link>
    )
  }
}
