import type { LandingVideoCourse, LandingVideoValues } from "../../../../src/data/landing-videos"

import { ArrowLeft } from "lucide-react"
import { Interactive, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { CUE, LESSON_ACCESS, fadeAt, focusAt, lessonWith, pressAt } from "../../lib/course-tour"
import { CoursePlayer } from "./course-player"
import { Curriculum } from "./curriculum"
import { Eyebrow } from "./eyebrow"
import { LockedPanel } from "./locked-panel"

const PRESSED = 0.004

interface LessonPageProps extends Pick<LandingVideoValues, "offerTier"> {
  readonly course: LandingVideoCourse
}

export function LessonPage({ course, offerTier }: LessonPageProps) {
  const t = useTranslations()
  const frame = useCurrentFrame()
  const offer = t(`components.custom.pricing.tiers.${offerTier}.name`)
  const openLesson = lessonWith({ access: LESSON_ACCESS.PREVIEW, course })
  const lockedLesson = lessonWith({ access: LESSON_ACCESS.PAID, course })
  const locked = fadeAt({ frame, from: CUE.LOCKED_IN })
  const headings = [
    { lesson: openLesson, opacity: 1 - locked },
    { lesson: lockedLesson, opacity: locked },
  ]

  return (
    <Interactive.Div
      className="absolute inset-0 grid grid-cols-[minmax(0,1fr)_250px] gap-8 bg-background px-12 py-8.5"
      name="Lesson page"
      style={{ opacity: fadeAt({ frame, from: CUE.LESSON_IN }) }}
    >
      <div>
        <div className="relative aspect-video">
          <div className="absolute inset-0" style={{ opacity: 1 - locked }}>
            <CoursePlayer />
          </div>
          <div className="absolute inset-0" style={{ opacity: locked }}>
            <LockedPanel offer={offer} />
          </div>
        </div>
        <Eyebrow className="mt-4.5">
          <ArrowLeft />
          {course.title}
        </Eyebrow>
        <div className="relative mt-2.5 h-16">
          {headings.map(({ lesson, opacity }) => (
            <div className="absolute inset-0" key={lesson.title} style={{ opacity }}>
              <div className="text-[24px] font-semibold tracking-[-0.02em]">{lesson.title}</div>
              <Eyebrow className="mt-2.5 gap-2.25 text-ring">
                <span className="size-1.25 rounded-[1.5px] bg-ring" />
                {t(`components.custom.lesson-meta.access.${lesson.access}`, { offer })}
              </Eyebrow>
            </div>
          ))}
        </div>
      </div>
      <div>
        <div className="text-[17px] font-semibold tracking-[-0.01em]">{t("pages.courses.lesson.contents")}</div>
        <Curriculum
          active={locked > 0.5 ? lockedLesson : openLesson}
          className="mt-4"
          course={course}
          focus={focusAt({ frame, from: CUE.NEXT_FOCUS }) - focusAt({ frame, from: CUE.LOCKED_IN })}
          focused={lockedLesson}
          isCompact
          style={{ scale: 1 - pressAt({ frame, from: CUE.NEXT_PRESS }) * PRESSED }}
        />
      </div>
    </Interactive.Div>
  )
}
