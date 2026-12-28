import { LESSON } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

interface LessonVisit {
  readonly access: Lesson["select"]["access"]
  readonly viewer: Lesson["viewer"] | undefined
}

const isEntitled = (viewer: Lesson["viewer"] | undefined): boolean => viewer?.ownsCourses === true && viewer.emailVerified

export const mustConfirmEmail = (viewer: Lesson["viewer"] | undefined): boolean => viewer?.ownsCourses === true && !viewer.emailVerified

export const hasLessonAccess = ({ access, viewer }: LessonVisit): boolean => {
  if (access === LESSON.ACCESS.PREVIEW) {
    return true
  }

  if (viewer) {
    return access === LESSON.ACCESS.ACCOUNT || viewer.isStaff || isEntitled(viewer)
  }

  return false
}

export const opensPurchase = ({ access, viewer }: LessonVisit): boolean => access === LESSON.ACCESS.PAID && isEntitled(viewer)
