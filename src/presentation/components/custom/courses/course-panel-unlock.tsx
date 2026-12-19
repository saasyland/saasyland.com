import type { JSX } from "react"

import type { Course } from "~/src/modules/course/course.types"
import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"

import { ConfirmEmailLink } from "~/src/presentation/components/custom/courses/confirm-email-link"
import { SignInInstead } from "~/src/presentation/components/custom/courses/sign-in-instead"
import { UnlockLink } from "~/src/presentation/components/custom/courses/unlock-link"

export const CoursePanelUnlock = ({ mustConfirmEmail, signedIn }: Readonly<Course["page"]["viewer"]>): JSX.Element => {
  if (mustConfirmEmail) {
    return <ConfirmEmailLink />
  }

  return (
    <>
      <UnlockLink access={LESSON_ACCESS.PAID} signedIn={signedIn} />
      {!signedIn && <SignInInstead access={LESSON_ACCESS.PAID} className="text-center" />}
    </>
  )
}
