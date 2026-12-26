import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { getRequestSession, getStoredRequestSession } from "~/src/integrations/better-auth/auth.session"

import type { Viewer } from "~/src/modules/lesson/lesson.access"
import { holdsCourseLicense } from "~/src/modules/license/use-cases/holds-course-license"

const viewerOf = async ({
  emailVerified,
  id,
  role,
}: NonNullable<Awaited<ReturnType<typeof getRequestSession>>>["user"]): Promise<Viewer> => ({
  emailVerified,
  isStaff: hasPermission({ permission: { course: ["read"] }, role }),
  ownsCourses: await holdsCourseLicense(id),
  userId: id,
})

export const resolveViewer = async (): Promise<Viewer | undefined> => {
  const session = await getRequestSession(getRequest())

  return session?.user && viewerOf(session.user)
}

export const resolveStoredViewer = async (): Promise<Viewer | undefined> => {
  const session = await getStoredRequestSession(getRequest())

  return session?.user && viewerOf(session.user)
}
