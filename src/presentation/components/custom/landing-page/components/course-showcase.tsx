import { type CSSProperties, type JSX, useRef } from "react"

import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowRight } from "lucide-react"
import { useInView } from "motion/react"
import { useTranslations } from "use-intl/react"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { COURSE_SHOWCASE } from "~/src/modules/course/course.constants"
import { courseShowcaseQuery } from "~/src/modules/course/use-cases/get-course-showcase"

import { COURSE_SHOWCASE_CLASSES } from "~/src/presentation/theme/course-showcase"

import { cn } from "~/src/lib/cn"

import { CourseTour } from "~/src/presentation/components/custom/landing-page/components/course-tour"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"
import { ShowcaseCourses } from "~/src/presentation/components/custom/landing-page/components/showcase-courses"
import { ShowcaseMessage } from "~/src/presentation/components/custom/landing-page/components/showcase-message"
import { ShowcasePending } from "~/src/presentation/components/custom/landing-page/components/showcase-pending"

import { ROUTES } from "~/src/routes"

const SHOWCASE_DELAY_MS = 100

const NEAR_VIEWPORT = "100% 0px 100% 0px"

const PHONE_TILE_LINES =
  "[--badge-wraps:1] [--fact-rows:2] [--kicker-lines:3] [--lesson-lines:11] [--lesson-title-lines:5] [--title-lines:3]"

const PHONE_TILE_HEIGHT = {
  facts:
    "var(--spacing) * 3 + var(--fact-rows) * var(--text-spec) * var(--text-spec--line-height) + (var(--fact-rows) - 1) * var(--spacing) * 2",
  kicker: "max(var(--spacing) * 16 / (var(--aspect-video)), var(--kicker-lines) * var(--text-label) * var(--text-label--line-height))",
  lessons: `var(--spacing) * 6 + 1px + ${String(COURSE_SHOWCASE.PHONE_LESSONS)} * var(--spacing) * 11.5 + var(--lesson-lines) * var(--text-body-sm) * var(--text-body-sm--line-height) + var(--badge-wraps) * var(--text-label) * var(--leading-tight)`,
  more: "var(--spacing) * 2 + var(--text-body-sm) * var(--text-body-sm--line-height)",
  padding: "var(--spacing) * 8",
  title: "var(--spacing) * 3 + var(--title-lines) * var(--text-title) * var(--text-title--line-height)",
}

const PHONE_TILE_ROOM: CSSProperties & Record<`--${string}`, string> = {
  "--phone-tile": `calc(${Object.values(PHONE_TILE_HEIGHT).join(" + ")})`,
}

export const CourseShowcase = (): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass")
  const locale = getCurrentLocale()
  const article = useRef<HTMLElement>(null)
  const isNear = useInView(article, { margin: NEAR_VIEWPORT, once: true })

  const { data, isError, isPending } = useQuery({ ...courseShowcaseQuery({ locale }), enabled: isNear })

  return (
    <Reveal className="mt-6" delay={SHOWCASE_DELAY_MS}>
      <article ref={article} aria-busy={isNear && isPending} className="overflow-hidden rounded-lg border border-border bg-card">
        <div className="p-7 md:p-9">
          <h3 className="text-headline-support text-balance text-foreground">{t("title")}</h3>
          <p className="mt-3 max-w-[68ch] text-body text-pretty text-muted-foreground">{t("body")}</p>
        </div>

        <div className="grid gap-7 border-y border-border bg-background px-7 py-8 md:px-9 md:py-10 lg:grid-cols-[1.35fr_1fr] lg:items-center lg:gap-12">
          <CourseTour />
        </div>

        <div className={cn(PHONE_TILE_LINES, "px-7 py-8 md:px-9 md:py-10")} style={PHONE_TILE_ROOM}>
          {isPending && (
            <div aria-hidden>
              <ShowcasePending />
            </div>
          )}
          {isError && <ShowcaseMessage message="error" />}
          {data && <ShowcaseCourses courses={data} />}
        </div>

        <div className="border-t border-border px-7 py-5 md:px-9">
          <Link
            className={cn(
              COURSE_SHOWCASE_CLASSES.LINK,
              "group inline-flex items-center gap-2 text-body-sm font-medium text-foreground hover:text-muted-foreground",
            )}
            to={ROUTES.COURSES}
          >
            {t("browse")}
            <ArrowRight
              aria-hidden
              className="size-3.5 transition-transform duration-200 ease-exp group-hover:translate-x-0.5 motion-reduce:transition-none"
            />
          </Link>
        </div>
      </article>
    </Reveal>
  )
}
