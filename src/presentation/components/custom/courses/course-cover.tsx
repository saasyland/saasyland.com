import type { ComponentProps, JSX } from "react"

import { COURSE_COVER_SIZE, courseCoverImage } from "~/src/modules/course/course.cover"
import type { Course } from "~/src/modules/course/course.types"

import { cn } from "~/src/lib/cn"

import { COURSE_ICON_COMPONENTS } from "~/src/presentation/components/custom/courses/course-icons"

interface CourseCoverProps
  extends Pick<ComponentProps<"img">, "aria-hidden" | "className">, Required<Pick<ComponentProps<"img">, "sizes">> {
  readonly course: Pick<Course["catalogueCourse"], "cover" | "icon" | "title">
  readonly isPriority?: boolean
}

export const CourseCover = ({ "aria-hidden": ariaHidden, className, course, isPriority = false, sizes }: CourseCoverProps): JSX.Element => {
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
      aria-hidden={ariaHidden}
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
