import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { and, eq } from "drizzle-orm"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SESSION } from "~/src/modules/session/session.constants"
import { session } from "~/src/modules/session/session.schema"
import type { Session } from "~/src/modules/session/session.types"
import { sessionZodSchemas } from "~/src/modules/session/session.zod"

export const revokeSession = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([signedIn])
  .validator((input: Session["sessionIdInput"]) => sessionZodSchemas.sessionIdInput.parse(input))
  .handler(async ({ context, data }) => {
    const [row] = await db
      .select({ token: session.token })
      .from(session)
      .where(and(eq(session.id, data.sessionId), eq(session.userId, context.auth.user.id)))
      .limit(1)
    if (row) {
      return auth.api.revokeSession({ body: { token: row.token }, headers: context.requestHeaders })
    }

    return { status: true }
  })

export const revokeSessionMutation = mutationOptions({
  mutationFn: (data: Session["sessionIdInput"]) => revokeSession({ data }),
  mutationKey: SESSION.MUTATION_KEYS.REVOKE,
})
