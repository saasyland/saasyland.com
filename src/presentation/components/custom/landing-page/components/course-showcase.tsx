import { type CSSProperties, type JSX, useRef, useState } from "react"

import { useQuery } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowRight, FileText, Lock, Play } from "lucide-react"
import { useInView } from "motion/react"
import { Button } from "react-aria-components"
import { useTranslations } from "use-intl/react"
import * as zod from "zod"

import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { COURSE_SHOWCASE } from "~/src/modules/course/course.constants"
import type { Course } from "~/src/modules/course/course.types"
import { courseShowcaseQuery } from "~/src/modules/course/use-cases/get-course-showcase"
import { LESSON_FORMAT } from "~/src/modules/lesson/lesson.constants"

import { LANDING_VIDEO_POSTER_WIDTHS, LANDING_VIDEO_SIZES } from "~/src/data/landing-videos"
import { TEXT_SEPARATOR } from "~/src/presentation/theme/typography"

import { cn } from "~/src/lib/cn"

import { Skeleton } from "~/src/presentation/components/shadcn/skeleton"

import { CourseCover } from "~/src/presentation/components/custom/courses/course-cover"
import { CourseFacts } from "~/src/presentation/components/custom/courses/course-facts"
import { LessonMeta } from "~/src/presentation/components/custom/courses/lesson-meta"
import { LessonNumber } from "~/src/presentation/components/custom/courses/lesson-number"
import { HighlightGroup, HighlightItem } from "~/src/presentation/components/custom/highlight"
import { Reveal } from "~/src/presentation/components/custom/landing-page/components/reveal"

import { ROUTES } from "~/src/routes"

const TOUR_MEDIA = import.meta.glob<string>("./*/course-tour*.{avif,mp4,webm,webp}", {
  base: "/src/presentation/assets/motion",
  eager: true,
  import: "default",
  query: "?url",
})

const TOUR = LANDING_VIDEO_SIZES["course-tour"]
const SHOWCASE_DELAY_MS = 100
const [TOUR_POSTER_SMALL_WIDTH] = LANDING_VIDEO_POSTER_WIDTHS["course-tour"]

const TOUR_SIZES =
  "(min-width: 80rem) calc((80rem - 12.5rem - 2px) * 1.35 / 2.35), (min-width: 64rem) calc((100vw - 12.5rem - 2px) * 1.35 / 2.35), (min-width: 48rem) calc(100vw - 9.5rem - 2px), calc(100vw - 6.5rem - 2px)"

const NEAR_VIEWPORT = "100% 0px 100% 0px"

const LINK_CLASSNAME =
  "rounded-sm transition-colors duration-200 ease-exp focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"

const COURSE_GRID =
  "relative grid snap-x snap-mandatory auto-cols-[minmax(88%,1fr)] grid-flow-col gap-3 overflow-x-auto overflow-y-hidden [scrollbar-width:none] max-md:-mx-7 max-md:scroll-px-4 max-md:px-4 md:grid-flow-row md:grid-cols-2 md:gap-4 md:overflow-visible"

const COURSE_TILE =
  "group/tile grid min-w-0 snap-start rounded-lg border border-border bg-background md:row-span-3 md:grid-rows-subgrid md:first:col-span-2 md:first:[--lesson-lines:7] md:first:[--lesson-title-lines:3] md:first:[--title-lines:1] lg:first:[--lesson-lines:4] lg:first:[--lesson-title-lines:2] xl:first:[--lesson-lines:3] xl:first:[--lesson-title-lines:1]"

const COURSE_TILE_CONTENT = "flex flex-col p-4 max-md:min-h-(--phone-tile) md:row-span-3 md:grid md:grid-rows-subgrid md:gap-y-0 md:p-6"

const COURSE_THUMBNAIL = "aspect-video w-16 shrink-0 overflow-hidden rounded-md border border-border md:w-28"

const THUMBNAIL_SIZES = "7rem"

const COURSE_LESSONS =
  "mt-4 grid content-start border-t border-border pt-2 text-body-sm md:min-h-[calc(1px+--spacing(2)+var(--lessons)*--spacing(11.5)+var(--lesson-lines)*1lh)] md:group-first/tile:min-h-[calc(1px+--spacing(2)+var(--lesson-rows)*--spacing(11.5)+var(--lesson-lines)*1lh)] md:group-first/tile:auto-cols-fr md:group-first/tile:grid-flow-col md:group-first/tile:grid-rows-[repeat(var(--lesson-rows),auto)] md:group-first/tile:gap-x-8"

const COURSE_LESSON_ITEM = "-mx-2 rounded-md"

const COURSE_LESSON = "grid grid-cols-[1rem_1.25rem_minmax(0,1fr)] items-start gap-x-3 rounded-md px-2 py-2 text-body-sm"

const LESSON_META = "col-span-2 col-start-2 mt-2 md:col-span-1 md:col-start-3 md:h-5.5"

const LESSON_BADGE_WRAP =
  "max-md:**:data-[slot=badge]:h-auto max-md:**:data-[slot=badge]:shrink max-md:**:data-[slot=badge]:py-[calc((--spacing(5)-1cap)/2)] max-md:**:data-[slot=badge]:leading-tight max-md:**:data-[slot=badge]:whitespace-normal"

const COURSE_LESSON_LINK =
  "transition-colors duration-200 ease-exp hover:bg-muted/40 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"

const COURSE_HEADER = "grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 md:gap-x-4"

const COURSE_COVER = "row-start-1 lg:row-span-3 lg:self-start"

const COURSE_KICKER =
  "col-start-2 row-start-1 text-label wrap-break-word lg:min-h-[calc(var(--kicker-lines)*1lh)] lg:content-end lg:self-end"

const COURSE_TITLE =
  "col-span-2 row-start-2 mt-3 text-title wrap-break-word md:min-h-[calc(var(--title-lines)*1lh)] lg:col-span-1 lg:col-start-2 lg:mt-1 lg:self-start lg:text-title-lg"

const COURSE_FACTS =
  "col-span-2 row-start-3 mt-3 content-start gap-x-4 gap-y-2 text-spec max-h-[calc(var(--fact-rows)*1lh+(var(--fact-rows)-1)*--spacing(2))] overflow-y-clip md:min-h-[calc(var(--fact-rows)*1lh+(var(--fact-rows)-1)*--spacing(2))] lg:col-span-1 lg:col-start-2 lg:mt-0"

const COMING_COLLAPSE = "@container @max-[19rem]:**:data-[slot=lesson-coming]:sr-only"

const COURSE_MORE = "mt-auto pt-2 text-body-sm md:mt-2 md:h-lh md:pt-0"

const TILE_PART_LINES = [
  "[--badge-wraps:1] [--fact-rows:2] [--kicker-lines:3] [--lesson-lines:11] [--lesson-title-lines:5] [--title-lines:3]",
  "md:[--fact-rows:2] md:[--lesson-lines:16] md:[--lesson-title-lines:4] md:[--title-lines:2]",
  "lg:[--kicker-lines:2] lg:[--lesson-lines:10] lg:[--lesson-title-lines:2] lg:[--title-lines:3]",
  "xl:[--fact-rows:1] xl:[--kicker-lines:1] xl:[--lesson-lines:7] xl:[--title-lines:2]",
].join(" ")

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

const lessonItem = (index: number): string => cn(COURSE_LESSON_ITEM, { "max-md:hidden": index >= COURSE_SHOWCASE.PHONE_LESSONS })

const LESSON_ROWS: CSSProperties & Record<`--${string}`, string> = {
  "--lesson-rows": String(COURSE_SHOWCASE.LESSONS / COURSE_SHOWCASE.LESSON_COLUMNS),
  "--lessons": String(COURSE_SHOWCASE.LESSONS),
}

const tourMedia = (file: string): string => zod.string().parse(TOUR_MEDIA[`./${getCurrentLocale()}/${file}`])

const smallTourPoster = (format: string): string => `course-tour-${String(TOUR_POSTER_SMALL_WIDTH)}.${format}`

const tourPoster = (format: string): string => `course-tour.${format}`

const posterSet = (format: string): string =>
  `${tourMedia(smallTourPoster(format))} ${String(TOUR_POSTER_SMALL_WIDTH)}w, ${tourMedia(tourPoster(format))} ${String(TOUR.width)}w`

const takeOver = (video: HTMLVideoElement): (() => void) => {
  video.focus({ preventScroll: true })

  return () => {
    video.pause()
  }
}

const CourseTour = (): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass.tour")
  const [isStarted, setIsStarted] = useState(false)
  const [isPlaying, setIsPlaying] = useState(false)

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-border bg-card">
      {isStarted && (
        <video
          ref={takeOver}
          aria-describedby="course-tour-body"
          aria-label={t("label")}
          autoPlay
          className="absolute inset-0 size-full"
          controls
          height={TOUR.height}
          muted
          onPlaying={() => {
            setIsPlaying(true)
          }}
          playsInline
          width={TOUR.width}
        >
          <source src={tourMedia("course-tour.webm")} type="video/webm" />
          <source src={tourMedia("course-tour.mp4")} type="video/mp4" />
        </video>
      )}
      <picture className={cn("pointer-events-none absolute inset-0", { invisible: isPlaying })}>
        <source sizes={TOUR_SIZES} srcSet={posterSet("avif")} type="image/avif" />
        <img
          alt={t("label")}
          aria-hidden
          className="size-full"
          decoding="async"
          height={TOUR.height}
          loading="lazy"
          sizes={TOUR_SIZES}
          src={tourMedia("course-tour.webp")}
          srcSet={posterSet("webp")}
          width={TOUR.width}
        />
      </picture>
      {!isStarted && (
        <Button
          className="group absolute inset-0 flex cursor-pointer items-center justify-center data-focus-visible:outline-2 data-focus-visible:-outline-offset-2 data-focus-visible:outline-ring"
          onPress={() => {
            setIsStarted(true)
          }}
        >
          <span className="flex size-12 items-center justify-center rounded-full border border-ring/50 bg-background/72 shadow-[0_8px_24px_-8px_oklch(0_0_0/0.6)] backdrop-blur-sm transition-[scale,background-color] duration-300 ease-exp group-hover:scale-106 group-hover:bg-background/86 motion-reduce:transition-none md:size-16">
            <Play aria-hidden className="size-4 translate-x-0.5 fill-current text-ring md:size-5" strokeWidth={0} />
          </span>
          <span className="sr-only">{t("play")}</span>
        </Button>
      )}
    </div>
  )
}

type ShowcaseLesson = Course["showcase"][number]["lessons"][number]

const LessonIcon = ({ lesson }: { readonly lesson: ShowcaseLesson }): JSX.Element => {
  if (lesson.locked) {
    return <Lock aria-hidden className="size-3 text-muted-foreground" strokeWidth={2.25} />
  }

  if (lesson.recording) {
    return <Play aria-hidden className="size-3 text-muted-foreground" strokeWidth={2} />
  }

  if (lesson.format === LESSON_FORMAT.TEXT) {
    return <FileText aria-hidden className="size-3 text-ring" />
  }

  return <Play aria-hidden className="size-3 fill-current text-ring" strokeWidth={0} />
}

interface LessonStateProps {
  readonly lesson: ShowcaseLesson
  readonly lessons: readonly ShowcaseLesson[]
}

const LessonState = ({ lesson, lessons }: LessonStateProps): JSX.Element => (
  <>
    <span className="flex h-lh items-center justify-center" data-slot="lesson-icon">
      <LessonIcon lesson={lesson} />
    </span>
    <LessonNumber lessons={lessons} slug={lesson.slug} />
    <span className="line-clamp-(--lesson-title-lines) font-medium text-pretty wrap-break-word text-foreground" data-slot="lesson-title">
      {lesson.title}
    </span>{" "}
    <LessonMeta className={cn(COMING_COLLAPSE, LESSON_BADGE_WRAP, LESSON_META, "flex-nowrap overflow-hidden")} lesson={lesson} />
  </>
)

interface MoreLessonsProps {
  readonly className: string
  readonly count: number
  readonly slug: string
}

const MoreLessons = ({ className, count, slug }: MoreLessonsProps): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass")

  return (
    <Link
      className={cn(LINK_CLASSNAME, "font-medium text-muted-foreground hover:text-foreground", className)}
      params={{ course: slug }}
      to="/courses/$course"
    >
      {t("more", { count })}
    </Link>
  )
}

const ShowcaseCourse = ({ course }: { readonly course: Course["showcase"][number] }): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass")
  const more = course.lessonCount - course.lessons.length
  const phoneMore = course.lessonCount - Math.min(course.lessons.length, COURSE_SHOWCASE.PHONE_LESSONS)

  return (
    <HighlightItem className={COURSE_TILE} contentClassName={COURSE_TILE_CONTENT} id={course.id}>
      <div className={COURSE_HEADER}>
        <div className={cn(COURSE_THUMBNAIL, COURSE_COVER)}>
          <CourseCover className="size-full" course={course} isDecorative sizes={THUMBNAIL_SIZES} />
        </div>
        <p className={cn(COURSE_KICKER, "text-muted-foreground uppercase")}>
          <span className="line-clamp-(--kicker-lines)">
            {t(`kinds.${course.kind}`)}
            {TEXT_SEPARATOR}
            {t(`levels.${course.level}`)}
          </span>
        </p>
        <h4 className={COURSE_TITLE}>
          <Link
            className={cn(LINK_CLASSNAME, "line-clamp-(--title-lines) w-fit text-foreground hover:text-ring")}
            params={{ course: course.slug }}
            to="/courses/$course"
          >
            {course.title}
          </Link>
        </h4>
        <CourseFacts
          className={COURSE_FACTS}
          course={{
            durationMs: course.durationMs,
            lessons: course.lessonCount,
            previews: course.previewCount,
            recorded: course.recordedCount,
          }}
        />
      </div>
      <ol className={COURSE_LESSONS} style={LESSON_ROWS}>
        {course.lessons.map((lesson, index) => (
          <li className={lessonItem(index)} key={lesson.slug}>
            <Link
              className={cn(COURSE_LESSON, COURSE_LESSON_LINK)}
              params={{ course: course.slug, lesson: lesson.slug }}
              to="/courses/$course/$lesson"
            >
              <LessonState lesson={lesson} lessons={course.lessons} />
            </Link>
          </li>
        ))}
      </ol>
      <div className={COURSE_MORE}>
        {more > 0 && <MoreLessons className={cn({ "max-md:hidden": phoneMore > more })} count={more} slug={course.slug} />}
        {phoneMore > more && <MoreLessons className="md:hidden" count={phoneMore} slug={course.slug} />}
      </div>
    </HighlightItem>
  )
}

const ShowcaseCoursePending = (): JSX.Element => (
  <div className={COURSE_TILE}>
    <div className={COURSE_TILE_CONTENT}>
      <div className={COURSE_HEADER}>
        <Skeleton className={cn(COURSE_THUMBNAIL, COURSE_COVER)} />
        <div className={COURSE_KICKER}>
          <Skeleton className="h-lh w-3/4 scale-y-70" />
        </div>
        <div className={cn(COURSE_TITLE, "flex flex-col")}>
          <Skeleton className="h-lh w-2/3 scale-y-70" />
          <Skeleton className="h-lh w-1/3 scale-y-70 md:group-first/tile:hidden lg:hidden" />
        </div>
        <div className={COURSE_FACTS}>
          <Skeleton className="h-lh w-1/2 scale-y-70" />
        </div>
      </div>
      <div className={COURSE_LESSONS} style={LESSON_ROWS}>
        {Array.from({ length: COURSE_SHOWCASE.LESSONS }, (_, lesson) => (
          <div className={cn(lessonItem(lesson), COURSE_LESSON)} key={lesson}>
            <Skeleton className="h-lh w-3 scale-y-30 justify-self-center" />
            <Skeleton className="h-lh w-4 scale-y-70" />
            <Skeleton className="h-lh w-4/5 scale-y-70" />
            <Skeleton className={cn(LESSON_META, "h-5.5 w-28 rounded-md")} />
          </div>
        ))}
      </div>
      <div className={COURSE_MORE}>
        <Skeleton className="h-lh w-28 scale-y-70" />
      </div>
    </div>
  </div>
)

const ShowcasePending = (): JSX.Element => (
  <div className={cn(COURSE_GRID, "max-md:*:not-first:hidden")}>
    {Array.from({ length: COURSE_SHOWCASE.COURSES }, (_, course) => (
      <ShowcaseCoursePending key={course} />
    ))}
  </div>
)

const ShowcaseMessage = ({ message }: { readonly message: "empty" | "error" }): JSX.Element => {
  const t = useTranslations("pages.landing.studio.masterclass")

  return <p className="text-body text-pretty text-muted-foreground">{t(message)}</p>
}

const ShowcaseCourses = ({ courses }: { readonly courses: Course["showcase"] }): JSX.Element => {
  if (courses.length === 0) {
    return <ShowcaseMessage message="empty" />
  }

  return (
    <HighlightGroup className={COURSE_GRID} element="ul" name="showcase-highlight">
      {courses.map((course) => (
        <ShowcaseCourse course={course} key={course.id} />
      ))}
    </HighlightGroup>
  )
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
          <div className="min-w-0">
            <p className="text-title text-balance text-foreground">{t("tour.title")}</p>
            <p className="mt-2 max-w-[46ch] text-body-sm text-pretty text-muted-foreground" id="course-tour-body">
              {t("tour.body")}
            </p>
          </div>
        </div>

        <div className={cn(TILE_PART_LINES, "px-7 py-8 md:px-9 md:py-10")} style={PHONE_TILE_ROOM}>
          {isPending && (
            <div aria-hidden>
              <ShowcasePending />
            </div>
          )}
          {isError && <ShowcaseMessage message="error" />}
          {data !== undefined && <ShowcaseCourses courses={data} />}
        </div>

        <div className="border-t border-border px-7 py-5 md:px-9">
          <Link
            className={cn(
              LINK_CLASSNAME,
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
