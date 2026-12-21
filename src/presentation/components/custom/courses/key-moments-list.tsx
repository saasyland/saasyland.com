import type { JSX } from "react"

import { useLessonPage } from "~/src/hooks/use-lesson-page"

import { KEY_MOMENT_CLASS } from "~/src/presentation/components/custom/courses/course-styles"
import { KeyMomentTime } from "~/src/presentation/components/custom/courses/key-moment-time"

export const KeyMomentsList = (): JSX.Element => {
  const { keyMoments } = useLessonPage().lesson

  return (
    <ol className="mt-4 flex flex-col">
      {keyMoments.map(({ label, seconds }) => (
        <li className={KEY_MOMENT_CLASS} key={seconds}>
          <KeyMomentTime seconds={seconds} /> <span className="min-w-0 flex-1 text-pretty text-muted-foreground">{label}</span>
        </li>
      ))}
    </ol>
  )
}
