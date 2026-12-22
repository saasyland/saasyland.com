import type { JSX } from "react"

import { Lock } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"
import { useLessonPage } from "~/src/hooks/use-lesson-page"

import { LockedLessonConfirm } from "~/src/presentation/components/custom/courses/locked-lesson-confirm"
import { LockedLessonPanel } from "~/src/presentation/components/custom/courses/locked-lesson-panel"
import { LockedLessonPrices } from "~/src/presentation/components/custom/courses/locked-lesson-prices"
import { SignInInstead } from "~/src/presentation/components/custom/courses/sign-in-instead"
import { UnlockLink } from "~/src/presentation/components/custom/courses/unlock-link"

export const LockedLesson = (): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.locked")
  const { lesson, viewer } = useLessonPage()

  const { offer } = useCourseAccessNames()
  const access = lesson.access === LESSON_ACCESS.ACCOUNT ? LESSON_ACCESS.ACCOUNT : LESSON_ACCESS.PAID

  if (access === LESSON_ACCESS.PAID && viewer.mustConfirmEmail) {
    return <LockedLessonConfirm />
  }

  return (
    <LockedLessonPanel body={t(`${access}.body`, { offer })} icon={<Lock />} title={t(`${access}.title`, { offer })}>
      {access === LESSON_ACCESS.PAID && <LockedLessonPrices />}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <UnlockLink access={access} signedIn={viewer.signedIn} />
      </div>
      {!viewer.signedIn && <SignInInstead access={access} className="mt-4" />}
    </LockedLessonPanel>
  )
}
