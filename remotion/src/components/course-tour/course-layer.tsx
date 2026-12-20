import { Easing, Interactive, interpolate, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { CUE, FADE, LESSON_ACCESS, focusAt, pressAt, tourLessons } from "../../lib/course-tour"
import type { VideoProps } from "../../props"
import { CLAMP } from "../../timing"
import { AccentLabel } from "./accent-label"
import { BackLink } from "./back-link"
import { Button } from "./button"
import { CourseView } from "./course-view"
import { Curriculum } from "./curriculum"
import { PlayIcon } from "./play-icon"

const SCROLLED = -318
const PINNED_AFTER = 20
const PRESSED = 0.005

const GLIDE = Easing.bezier(0.65, 0, 0.35, 1)

interface CourseLayerProps extends Pick<VideoProps, "course"> {
  readonly offer: string
}

export function CourseLayer({ course, offer }: CourseLayerProps) {
  const t = useTranslations("pages.courses")
  const frame = useCurrentFrame()
  const openLesson = tourLessons(course).findIndex(({ access }) => access === LESSON_ACCESS.PREVIEW)
  const focus = focusAt({ frame, from: CUE.ROW_FOCUS })
  const scroll = interpolate(frame, [CUE.SCROLL_FROM, CUE.SCROLL_TO], [0, SCROLLED], { easing: GLIDE, ...CLAMP })
  const opacity = interpolate(
    frame,
    [CUE.PORTRAIT_OUT - 1, CUE.PORTRAIT_OUT, CUE.LESSON_IN + FADE, CUE.LESSON_IN + FADE + 1],
    [0, 1, 1, 0],
    CLAMP,
  )

  return (
    <Interactive.Div className="absolute inset-0 bg-background" name="Course page" style={{ opacity }}>
      <CourseView>
        <div className="grid grid-cols-[minmax(0,1fr)_270px] gap-10 px-16 py-13" style={{ translate: `0px ${scroll.toFixed(2)}px` }}>
          <div className="flex flex-col">
            <BackLink>{t("course.breadcrumb")}</BackLink>
            <AccentLabel className="mt-7">{t(`kinds.${course.kind}`)}</AccentLabel>
            <div className="mt-3.5 text-[50px] font-semibold tracking-[-0.035em] text-balance">{course.title}</div>
            <div className="mt-3 text-[17px] text-muted-foreground">{course.summary}</div>
            <Button className="mt-7">
              <PlayIcon className="size-3 fill-background" />
              {t("course.start")}
            </Button>
            <div className="mt-14 text-[26px] font-semibold tracking-[-0.02em]">{t("course.curriculum")}</div>
            <Curriculum
              active={focus > 0 ? openLesson : -1}
              className="mt-6"
              course={course}
              focus={focus}
              focused={openLesson}
              style={{ scale: String(1 - pressAt({ frame, from: CUE.ROW_PRESS }) * PRESSED) }}
            />
          </div>
          <div
            className="self-start rounded-xl border border-ring/45 bg-radial-[circle_at_50%_0%] from-ring/16 to-card to-70% p-6"
            style={{ translate: `0px ${Math.max(0, -PINNED_AFTER - scroll).toFixed(2)}px` }}
          >
            <div className="text-[17px] font-semibold tracking-[-0.01em]">{t("course.unlock.title", { offer })}</div>
            <div className="mt-2.5 text-[13px] leading-[1.6] text-muted-foreground">{t("course.unlock.body", { offer })}</div>
            <Button className="mt-5">{t("lesson.locked.paid.cta", { offer })}</Button>
          </div>
        </div>
      </CourseView>
    </Interactive.Div>
  )
}
