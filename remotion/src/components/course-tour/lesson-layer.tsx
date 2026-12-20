import { Interactive, interpolate, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { CUE, FADE, LESSON_ACCESS, focusAt, lockedAt, pressAt, tourLessons } from "../../lib/course-tour"
import type { VideoProps } from "../../props"
import { CLAMP, EASE } from "../../timing"
import { BackLink } from "./back-link"
import { CoursePlayer } from "./course-player"
import { CourseView } from "./course-view"
import { Curriculum } from "./curriculum"
import { LessonHeading } from "./lesson-heading"
import { LockedPanel } from "./locked-panel"

const PRESSED = 0.004

interface LessonLayerProps extends Pick<VideoProps, "course"> {
  readonly offer: string
}

export function LessonLayer({ course, offer }: LessonLayerProps) {
  const t = useTranslations("pages.courses.lesson")
  const frame = useCurrentFrame()
  const lessons = tourLessons(course)
  const openLesson = lessons.findIndex(({ access }) => access === LESSON_ACCESS.PREVIEW)
  const lockedLesson = lessons.findIndex(({ access }) => access === LESSON_ACCESS.PAID)
  const locked = lockedAt(frame)
  const opacity = interpolate(
    frame,
    [CUE.LESSON_IN, CUE.LESSON_IN + FADE, CUE.PORTRAIT_IN + FADE, CUE.PORTRAIT_IN + FADE + 1],
    [0, 1, 1, 0],
    { easing: EASE.GLIDE, ...CLAMP },
  )

  return (
    <Interactive.Div className="absolute inset-0 bg-background" name="Lesson page" style={{ opacity }}>
      <CourseView>
        <div className="grid grid-cols-[minmax(0,1fr)_250px] gap-8 px-12 py-8.5">
          <div>
            <div className="relative aspect-video">
              <div className="absolute inset-0" style={{ opacity: 1 - locked }}>
                <CoursePlayer />
              </div>
              <div className="absolute inset-0" style={{ opacity: locked }}>
                <LockedPanel offer={offer} />
              </div>
            </div>
            <BackLink className="mt-4.5">{course.title}</BackLink>
            <div className="relative mt-2.5 h-16">
              <LessonHeading lesson={lessons[openLesson]} offer={offer} style={{ opacity: 1 - locked }} />
              <LessonHeading lesson={lessons[lockedLesson]} offer={offer} style={{ opacity: locked }} />
            </div>
          </div>
          <div>
            <div className="text-[17px] font-semibold tracking-[-0.01em]">{t("contents")}</div>
            <Curriculum
              active={locked > 0.5 ? lockedLesson : openLesson}
              className="mt-4"
              course={course}
              focus={focusAt({ frame, from: CUE.NEXT_FOCUS, until: CUE.LOCKED_IN })}
              focused={lockedLesson}
              isCompact
              style={{ scale: String(1 - pressAt({ frame, from: CUE.NEXT_PRESS }) * PRESSED) }}
            />
          </div>
        </div>
      </CourseView>
    </Interactive.Div>
  )
}
