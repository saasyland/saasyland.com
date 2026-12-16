import type { JSX } from "react"

import { BookOpen, Bot, Code, Layers, type LucideIcon, MapIcon, MessagesSquare, Rocket, Scale, ShieldCheck, Sparkles } from "lucide-react"

import { COURSE_ICON, type CourseIcon } from "~/src/modules/course/course.constants"
import { COURSE_COVER_SIZE, courseCoverImage } from "~/src/modules/course/course.cover"

import { cn } from "~/src/lib/cn"

export const COURSE_ICON_COMPONENTS = {
  [COURSE_ICON.BOOK_OPEN]: BookOpen,
  [COURSE_ICON.BOT]: Bot,
  [COURSE_ICON.CODE]: Code,
  [COURSE_ICON.LAYERS]: Layers,
  [COURSE_ICON.MAP]: MapIcon,
  [COURSE_ICON.MESSAGES_SQUARE]: MessagesSquare,
  [COURSE_ICON.ROCKET]: Rocket,
  [COURSE_ICON.SCALE]: Scale,
  [COURSE_ICON.SHIELD_CHECK]: ShieldCheck,
  [COURSE_ICON.SPARKLES]: Sparkles,
} as const satisfies Record<CourseIcon, LucideIcon>

const DECORATIVE = { "aria-hidden": true } as const

interface CourseCoverProps {
  readonly className?: string
  readonly course: { readonly cover: string | null; readonly icon: CourseIcon; readonly title: string }
  readonly isDecorative?: boolean
  readonly isPriority?: boolean
  readonly sizes: string
}

export const CourseCover = ({ className, course, isDecorative = false, isPriority = false, sizes }: CourseCoverProps): JSX.Element => {
  if (course.cover === null) {
    const Icon = COURSE_ICON_COMPONENTS[course.icon]

    return (
      <div
        aria-hidden
        className={cn(
          "flex aspect-video items-center justify-center bg-radial-[at_50%_85%] from-ring/30 via-card via-55% to-background",
          className,
        )}
        data-slot="course-cover"
      >
        <Icon className="size-1/4 text-ring/80" strokeWidth={0.75} />
      </div>
    )
  }

  const cover = courseCoverImage(course.cover)

  return (
    <img
      alt={course.title}
      {...(isDecorative && DECORATIVE)}
      className={cn("aspect-video object-cover", className)}
      data-slot="course-cover"
      decoding="async"
      fetchPriority={isPriority ? "high" : "auto"}
      height={COURSE_COVER_SIZE.height}
      loading={isPriority ? "eager" : "lazy"}
      sizes={sizes}
      src={cover.src}
      srcSet={cover.srcSet}
      width={COURSE_COVER_SIZE.width}
    />
  )
}
