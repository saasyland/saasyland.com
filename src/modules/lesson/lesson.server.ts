import "@tanstack/react-start/server-only"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import type { Lesson } from "~/src/modules/lesson/lesson.types"
import { holdsCourseLicense } from "~/src/modules/license/use-cases/holds-course-license"

export const viewerOf = async ({ emailVerified, id, role }: Auth["session"]["user"]): Promise<Lesson["viewer"]> => ({
  emailVerified,
  isStaff: hasPermission({ permission: { course: ["read"] }, role }),
  ownsCourses: await holdsCourseLicense(id),
  userId: id,
})

export const resolveViewer = async ({
  headers,
  query,
}: {
  readonly headers: Headers
  readonly query?: { readonly disableCookieCache: boolean }
}) => {
  const session = await auth.api.getSession({ headers, query })

  return session?.user && viewerOf(session.user)
}
