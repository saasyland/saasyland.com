import { CoursePages } from "../components/course-tour/course-pages"
import { Plate } from "../components/plate"
import type { VideoProps } from "../props"

export function CourseTour({ course, locale, messages, values }: VideoProps) {
  return (
    <Plate hasSeam={false} locale={locale} messages={messages}>
      <CoursePages course={course} offerTier={values.offerTier} />
    </Plate>
  )
}
