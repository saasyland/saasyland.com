import type { JSX } from "react"

import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"

import { useCoursePage } from "~/src/hooks/use-course-page"

import { ConfirmEmailLink } from "~/src/presentation/components/custom/courses/confirm-email-link"
import { SignInInstead } from "~/src/presentation/components/custom/courses/sign-in-instead"
import { UnlockLink } from "~/src/presentation/components/custom/courses/unlock-link"

export const CoursePanelUnlock = (): JSX.Element => {
  const { viewer } = useCoursePage()

  if (viewer.mustConfirmEmail) {
    return <ConfirmEmailLink />
  }

  return (
    <>
      <UnlockLink access={LESSON_ACCESS.PAID} signedIn={viewer.signedIn} />
      {!viewer.signedIn && <SignInInstead access={LESSON_ACCESS.PAID} className="text-center" />}
    </>
  )
}
