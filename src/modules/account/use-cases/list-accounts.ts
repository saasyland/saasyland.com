import { queryOptions } from "@tanstack/react-query"
import { createServerFn } from "@tanstack/react-start"
import { asc, eq } from "drizzle-orm"

import { authorized } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { ACCOUNT_QUERY_KEYS } from "~/src/modules/account/account.constants"
import { account } from "~/src/modules/account/account.schema"

export const listAccounts = createServerFn({ method: "GET" })
  .middleware([authorized()])
  .handler(({ context }) =>
    db
      .select({ createdAt: account.createdAt, id: account.id, providerId: account.providerId })
      .from(account)
      .where(eq(account.userId, context.auth.user.id))
      .orderBy(asc(account.createdAt), asc(account.id)),
  )

export const listAccountsQuery = queryOptions({ queryFn: ({ signal }) => listAccounts({ signal }), queryKey: ACCOUNT_QUERY_KEYS.LIST })
