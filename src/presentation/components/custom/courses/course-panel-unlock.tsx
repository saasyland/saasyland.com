import type { JSX } from "react"

import { useCoursePage } from "~/src/hooks/courses/use-course-page"

import { ConfirmEmailLink } from "~/src/presentation/components/custom/courses/confirm-email-link"
import { CourseLicenseLink } from "~/src/presentation/components/custom/courses/course-license-link"
import { SignInInstead } from "~/src/presentation/components/custom/courses/sign-in-instead"

export const CoursePanelUnlock = (): JSX.Element => {
  const { viewer } = useCoursePage()

  if (viewer.mustConfirmEmail) {
    return <ConfirmEmailLink />
  }

  return (
    <>
      <CourseLicenseLink signedIn={viewer.signedIn} />
      {!viewer.signedIn && <SignInInstead className="text-center" />}
    </>
  )
}
