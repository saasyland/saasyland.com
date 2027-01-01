import "@tanstack/react-start/server-only"

import { waitUntil } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { type SQL, sql } from "drizzle-orm"

import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"
import { isPolarStatus } from "~/src/integrations/polar/polar.errors"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { user } from "~/src/modules/user/user.schema"
import type { User } from "~/src/modules/user/user.types"

import { logger } from "~/src/lib/errors/logger"
import { attemptAsync } from "~/src/lib/errors/result"

export const polarCustomerAccount = ({ external_id: externalId }: Pick<models.OrderCustomer, "external_id">): SQL =>
  externalId ? sql`(select ${user.id} from ${user} where ${user.id} = ${externalId})` : sql`null`

const updateCustomerEmail = async ({ email, id }: Pick<User["select"], "email" | "id">): Promise<void> => {
  const updated = await attemptAsync(() => polar.customers.updateExternal(id, { email }, { timeout: POLAR.REQUEST_TIMEOUT_SECONDS }))

  if (updated.ok || isPolarStatus(updated.error, HTTP.STATUS.NOT_FOUND)) {
    return
  }

  logger.error({ details: { userId: id }, error: updated.error, event: LOG_EVENT.POLAR.CUSTOMER_EMAIL })
}

export const updatePolarCustomerEmail = (account: Pick<User["select"], "email" | "id">): Promise<void> => {
  waitUntil(updateCustomerEmail(account))

  return Promise.resolve()
}
