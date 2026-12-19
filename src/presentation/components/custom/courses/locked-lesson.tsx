import type { JSX } from "react"

import { Lock } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

import { useCourseAccessNames } from "~/src/hooks/use-course-access-names"

import { LockedLessonConfirm } from "~/src/presentation/components/custom/courses/locked-lesson-confirm"
import { LockedLessonPanel } from "~/src/presentation/components/custom/courses/locked-lesson-panel"
import { LockedLessonPrices } from "~/src/presentation/components/custom/courses/locked-lesson-prices"
import { SignInInstead } from "~/src/presentation/components/custom/courses/sign-in-instead"
import { UnlockLink } from "~/src/presentation/components/custom/courses/unlock-link"

interface LockedLessonProps {
  readonly access: Lesson["select"]["access"]
  readonly mustConfirmEmail: boolean
  readonly signedIn: boolean
}

export const LockedLesson = ({ access, mustConfirmEmail, signedIn }: LockedLessonProps): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.locked")

  const { offer } = useCourseAccessNames()
  const reason = access === LESSON_ACCESS.ACCOUNT ? LESSON_ACCESS.ACCOUNT : LESSON_ACCESS.PAID

  if (reason === LESSON_ACCESS.PAID && mustConfirmEmail) {
    return <LockedLessonConfirm />
  }

  return (
    <LockedLessonPanel body={t(`${reason}.body`, { offer })} icon={Lock} title={t(`${reason}.title`, { offer })}>
      {reason === LESSON_ACCESS.PAID && <LockedLessonPrices />}
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <UnlockLink access={reason} signedIn={signedIn} />
      </div>
      {!signedIn && <SignInInstead access={reason} className="mt-4" />}
    </LockedLessonPanel>
  )
}
