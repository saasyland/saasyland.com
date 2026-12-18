import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { getRequestSession } from "~/src/integrations/better-auth/auth.session"

import { GUEST, type Viewer, holdsCourseAccess, recordCourseAccessUse } from "~/src/modules/lesson/lesson.access"
import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

export const resolveViewer = async (): Promise<Viewer> => {
  const session = await getRequestSession(getRequest())
  if (!session) {
    return GUEST
  }

  const holdsAccess = await holdsCourseAccess(session.user.id)

  return {
    entitled: holdsAccess && session.user.emailVerified,
    isStaff: hasPermission({ permission: { course: ["read"] }, role: session.user.role }),
    mustConfirmEmail: holdsAccess && !session.user.emailVerified,
    userId: session.user.id,
  }
}

type RecordedViewer = Extract<Viewer, { readonly userId: string }> & { readonly entitled: true }

export const recordsOpening = (lesson: Pick<Lesson["select"], "access">, viewer: Viewer): viewer is RecordedViewer =>
  lesson.access === LESSON_ACCESS.PAID && viewer.entitled

export const recordPaidLessonOpened = async ({
  lesson,
  viewer,
}: {
  readonly lesson: Pick<Lesson["select"], "access" | "id">
  readonly viewer: Viewer
}): Promise<void> => {
  if (!recordsOpening(lesson, viewer)) {
    return
  }

  await recordCourseAccessUse({ lessonId: lesson.id, userId: viewer.userId })
}
