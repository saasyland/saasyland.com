import type { JSX } from "react"

import { Lock } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useCourseAccessNames } from "~/src/hooks/courses/use-course-access-names"
import { useLessonPage } from "~/src/hooks/courses/use-lesson-page"

import { CourseLicenseLink } from "~/src/presentation/components/custom/courses/course-license-link"
import { CourseLicensePrice } from "~/src/presentation/components/custom/courses/course-license-price"
import { LockedLessonPanel } from "~/src/presentation/components/custom/courses/locked-lesson-panel"
import { SignInInstead } from "~/src/presentation/components/custom/courses/sign-in-instead"

export const LockedPaidLesson = (): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.locked.paid")
  const { viewer } = useLessonPage()

  const { offer } = useCourseAccessNames()

  return (
    <LockedLessonPanel body={t("body", { offer })} icon={<Lock className="size-4" strokeWidth={2.25} />} title={t("title", { offer })}>
      <CourseLicensePrice />
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <CourseLicenseLink signedIn={viewer.signedIn} />
      </div>
      {!viewer.signedIn && <SignInInstead className="mt-4" />}
    </LockedLessonPanel>
  )
}
