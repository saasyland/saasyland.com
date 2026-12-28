import type { Remotion } from "../remotion.types"
import { CoursePage } from "../components/course-tour/course-page"
import { LessonPage } from "../components/course-tour/lesson-page"
import { Portrait } from "../components/course-tour/portrait"
import { Plate } from "../components/plate"

export function CourseTour({ course, locale, messages, values }: Remotion["videoProps"]) {
  return (
    <Plate hasSeam={false} locale={locale} messages={messages}>
      <div className="absolute top-0 left-0 h-135 w-240 origin-top-left scale-[calc(5/3)] overflow-hidden">
        <CoursePage course={course} offerTier={values.offerTier} />
        <LessonPage course={course} offerTier={values.offerTier} />
      </div>
      <Portrait />
    </Plate>
  )
}
