import type { JSX } from "react"

import { LESSON } from "~/src/modules/lesson/lesson.constants"

import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { LockedAccountLesson } from "~/src/presentation/components/custom/courses/locked-account-lesson"
import { LockedLessonConfirm } from "~/src/presentation/components/custom/courses/locked-lesson-confirm"
import { LockedPaidLesson } from "~/src/presentation/components/custom/courses/locked-paid-lesson"

export const LockedLesson = (): JSX.Element => {
  const { lesson, viewer } = useLessonPage()

  if (lesson.access === LESSON.ACCESS.ACCOUNT) {
    return <LockedAccountLesson />
  }

  if (viewer.mustConfirmEmail) {
    return <LockedLessonConfirm />
  }

  return <LockedPaidLesson />
}
