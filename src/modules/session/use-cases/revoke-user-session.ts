import { mutationOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SESSION } from "~/src/modules/session/session.constants"
import { session } from "~/src/modules/session/session.schema"
import type { Session } from "~/src/modules/session/session.types"
import { sessionZodSchemas } from "~/src/modules/session/session.zod"

export const revokeUserSession = createServerFn({ method: HTTP.METHOD.POST })
  .middleware([authorized({ session: ["revoke"] })])
  .validator((input: Session["sessionIdInput"]) => sessionZodSchemas.sessionIdInput.parse(input))
  .handler(async ({ context, data }) => {
    const [row] = await db.select({ token: session.token }).from(session).where(eq(session.id, data.sessionId)).limit(1)
    if (row) {
      return auth.api.revokeUserSession({ body: { sessionToken: row.token }, headers: context.requestHeaders })
    }

    return { success: true }
  })

export const revokeUserSessionMutation = mutationOptions({
  mutationFn: (data: Session["sessionIdInput"]) => revokeUserSession({ data }),
  mutationKey: SESSION.MUTATION_KEYS.REVOKE_USER,
})
