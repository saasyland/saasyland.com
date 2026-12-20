import type { LandingVideoCourse, LandingVideoValues } from "../../../../src/data/landing-videos"

import { ArrowLeft, Play } from "lucide-react"
import { Interactive, interpolate, useCurrentFrame } from "remotion"
import { useTranslations } from "use-intl/react"

import { CUE, LESSON_ACCESS, focusAt, lessonWith, pressAt } from "../../lib/course-tour"
import { CLAMP, EASE } from "../../timing"
import { Button } from "./button"
import { Curriculum } from "./curriculum"
import { Eyebrow } from "./eyebrow"

const SCROLL = 318
const SCROLL_BEFORE_PINNING = 20
const PRESSED = 0.005

interface CoursePageProps extends Pick<LandingVideoValues, "offerTier"> {
  readonly course: LandingVideoCourse
}

export function CoursePage({ course, offerTier }: CoursePageProps) {
  const t = useTranslations()
  const frame = useCurrentFrame()
  const offer = t(`components.custom.pricing.tiers.${offerTier}.name`)
  const openLesson = lessonWith({ access: LESSON_ACCESS.PREVIEW, course })
  const focus = focusAt({ frame, from: CUE.ROW_FOCUS })
  const scroll = interpolate(frame, [CUE.SCROLL_FROM, CUE.SCROLL_TO], [0, SCROLL], { easing: EASE.SCROLL, ...CLAMP })

  return (
    <Interactive.Div className="absolute inset-0 bg-background" name="Course page">
      <div className="grid grid-cols-[minmax(0,1fr)_270px] gap-10 px-16 py-13" style={{ translate: `0 ${(-scroll).toFixed(2)}px` }}>
        <div>
          <Eyebrow>
            <ArrowLeft />
            {t("pages.courses.course.breadcrumb")}
          </Eyebrow>
          <Eyebrow className="mt-7 gap-2.25 text-ring">
            <span className="size-1.25 rounded-[1.5px] bg-ring" />
            {t(`pages.courses.kinds.${course.kind}`)}
          </Eyebrow>
          <div className="mt-3.5 text-[50px] font-semibold tracking-[-0.035em] text-balance">{course.title}</div>
          <div className="mt-3 text-[17px] text-muted-foreground">{course.summary}</div>
          <Button className="mt-7">
            <Play className="fill-background" />
            {t("pages.courses.course.start")}
          </Button>
          <div className="mt-14 text-[26px] font-semibold tracking-[-0.02em]">{t("pages.courses.course.curriculum")}</div>
          <Curriculum
            active={focus > 0 && openLesson}
            className="mt-6"
            course={course}
            focus={focus}
            focused={openLesson}
            style={{ scale: 1 - pressAt({ frame, from: CUE.ROW_PRESS }) * PRESSED }}
          />
        </div>
        <div
          className="self-start rounded-xl border border-ring/45 bg-radial-[circle_at_50%_0%] from-ring/16 to-card to-70% p-6"
          style={{ translate: `0 ${Math.max(0, scroll - SCROLL_BEFORE_PINNING).toFixed(2)}px` }}
        >
          <div className="text-[17px] font-semibold tracking-[-0.01em]">{t("pages.courses.course.unlock.title", { offer })}</div>
          <div className="mt-2.5 text-[13px] leading-[1.6] text-muted-foreground">{t("pages.courses.course.unlock.body", { offer })}</div>
          <Button className="mt-5">{t("pages.courses.lesson.locked.paid.cta", { offer })}</Button>
        </div>
      </div>
    </Interactive.Div>
  )
}
