import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import type { User } from "~/src/modules/user/user.types"

export interface Viewer {
  readonly emailVerified: boolean
  readonly isStaff: boolean
  readonly ownsCourses?: boolean
  readonly userId: User["select"]["id"]
}

interface LessonVisit {
  readonly access: Lesson["select"]["access"]
  readonly viewer: Viewer | undefined
}

const isEntitled = (viewer: Viewer | undefined): boolean => viewer?.ownsCourses === true && viewer.emailVerified

export const mustConfirmEmail = (viewer: Viewer | undefined): boolean => viewer?.ownsCourses === true && !viewer.emailVerified

export const hasLessonAccess = ({ access, viewer }: LessonVisit): boolean => {
  if (access === LESSON_ACCESS.PREVIEW) {
    return true
  }

  if (viewer) {
    return access === LESSON_ACCESS.ACCOUNT || viewer.isStaff || isEntitled(viewer)
  }

  return false
}

export const opensPurchase = ({ access, viewer }: LessonVisit): boolean => access === LESSON_ACCESS.PAID && isEntitled(viewer)
