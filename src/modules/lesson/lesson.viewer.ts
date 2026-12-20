import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { getRequestSession, getStoredRequestSession } from "~/src/integrations/better-auth/auth.session"

import { GUEST, type Viewer, holdsCourseAccess, recordCourseAccessUse } from "~/src/modules/lesson/lesson.access"
import { LESSON_ACCESS } from "~/src/modules/lesson/lesson.constants"
import type { Lesson } from "~/src/modules/lesson/lesson.types"

const viewerOf = async (session: Awaited<ReturnType<typeof getRequestSession>>): Promise<Viewer> => {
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

export const resolveViewer = async (): Promise<Viewer> => viewerOf(await getRequestSession(getRequest()))

export const resolveStoredViewer = async (): Promise<Viewer> => viewerOf(await getStoredRequestSession(getRequest()))

type SignedInViewer = Extract<Viewer, { readonly userId: string }>

export const isSignedIn = (viewer: Viewer): viewer is SignedInViewer => Boolean(viewer.userId)

interface RecordedViewer extends SignedInViewer {
  readonly entitled: true
}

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
