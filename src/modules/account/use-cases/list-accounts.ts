import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { asc, eq } from "drizzle-orm"

import { signedIn } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { HTTP } from "~/src/modules/_core/constants/http"
import { ACCOUNT } from "~/src/modules/account/account.constants"
import { account } from "~/src/modules/account/account.schema"

export const listAccounts = createServerFn({ method: HTTP.METHOD.GET })
  .middleware([signedIn])
  .handler(({ context }) =>
    db
      .select({ createdAt: account.createdAt, id: account.id, providerId: account.providerId })
      .from(account)
      .where(eq(account.userId, context.auth.user.id))
      .orderBy(asc(account.createdAt), asc(account.id)),
  )

export const accountsQuery = queryOptions({ queryFn: () => listAccounts(), queryKey: ACCOUNT.QUERY_KEYS.LIST })
