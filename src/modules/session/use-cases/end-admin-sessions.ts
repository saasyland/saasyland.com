import "@tanstack/react-start/server-only"

import { and, eq, exists, inArray, ne } from "drizzle-orm"
import { alias } from "drizzle-orm/sqlite-core"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { session } from "~/src/modules/session/session.schema"
import type { Session } from "~/src/modules/session/session.types"
import { user } from "~/src/modules/user/user.schema"

export const endAdminSessions = async ({
  callerSessionId,
  userId,
}: Pick<Session["select"], "userId"> & { readonly callerSessionId: Session["select"]["id"] }): Promise<void> => {
  const callerSession = alias(session, "caller_session")
  const admins = db.select({ id: user.id }).from(user).where(eq(user.role, AUTH.ROLE.ADMIN))
  const otherAdmin = db
    .select({ id: callerSession.id })
    .from(callerSession)
    .where(and(eq(callerSession.id, callerSessionId), ne(callerSession.userId, userId), inArray(callerSession.userId, admins)))

  await db.delete(session).where(and(eq(session.userId, userId), inArray(session.userId, admins), exists(otherAdmin)))
}
