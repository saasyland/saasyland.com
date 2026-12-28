import { eq } from "drizzle-orm"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import type { Testing } from "~/src/modules/_core/types/testing"
import { account } from "~/src/modules/account/account.schema"
import { session } from "~/src/modules/session/session.schema"
import { twoFactor } from "~/src/modules/two-factor/two-factor.schema"
import { verification } from "~/src/modules/verification/verification.schema"

export const AUTH_ROWS = [
  {
    insert: ({ expiresAt, userId }) => [
      db.insert(account).values({ accountId: userId, id: "schema-account", providerId: AUTH.PROVIDER.CREDENTIAL, userId }).returning(),
      db.insert(session).values({ expiresAt, id: "schema-session", token: "schema-token", userId }).returning(),
      db.insert(twoFactor).values({ backupCodes: "[]", id: "schema-two-factor", secret: "secret", userId }).returning(),
      db.insert(verification).values({ expiresAt, id: "schema-verification", identifier: "schema-identifier", value: "value" }).returning(),
    ],

    owned: (userId) => db.select().from(session).where(eq(session.userId, userId)),
  },
] as const satisfies readonly Testing["tableRows"][]
