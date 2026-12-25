import "@tanstack/react-start/server-only"

import type { models } from "@polar-sh/sdk/2026-10"
import { type SQL, sql } from "drizzle-orm"

import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_REQUEST_TIMEOUT_SECONDS } from "~/src/integrations/polar/polar.constants"
import { isPolarStatus } from "~/src/integrations/polar/polar.errors"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { user } from "~/src/modules/user/user.schema"

import { logger } from "~/src/lib/logger"
import { attemptAsync } from "~/src/lib/result"

interface AccountEmail {
  readonly email: string
  readonly id: string
}

export const polarCustomerAccount = ({ external_id: externalId }: Pick<models.OrderCustomer, "external_id">): SQL =>
  typeof externalId === "string" ? sql`(select ${user.id} from ${user} where ${user.id} = ${externalId})` : sql`null`

export const updatePolarCustomerEmail = async ({ email, id }: AccountEmail): Promise<void> => {
  const updated = await attemptAsync(() => polar.customers.updateExternal(id, { email }, { timeout: POLAR_REQUEST_TIMEOUT_SECONDS }))

  if (updated.ok || isPolarStatus(updated.error, HTTP_STATUS.NOT_FOUND)) {
    return
  }

  logger.error({ details: { userId: id }, error: updated.error, event: LOG_EVENT.POLAR.CUSTOMER_EMAIL })
}
