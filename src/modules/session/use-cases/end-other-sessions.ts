import "@tanstack/react-start/server-only"

import { and, eq, ne } from "drizzle-orm"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { session } from "~/src/modules/session/session.schema"
import type { Session } from "~/src/modules/session/session.types"

export const endOtherSessions = async ({ id, userId }: Pick<Session["select"], "id" | "userId">): Promise<void> => {
  await db.delete(session).where(and(eq(session.userId, userId), ne(session.id, id)))
}
