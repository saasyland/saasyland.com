import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import type { Country } from "~/src/modules/_core/types/country"
import type { ErrorCodes } from "~/src/modules/_core/types/error-codes"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { AUDIT_LOG } from "~/src/modules/audit-log/audit-log.constants"
import type { AuditLog } from "~/src/modules/audit-log/audit-log.types"
import type { User } from "~/src/modules/user/user.types"

import { logger } from "~/src/lib/errors/logger"

export const logSecurityEvent = ({
  event,
  ...details
}: {
  readonly country: Country["code"] | undefined
  readonly event: (typeof LOG_EVENT.SECURITY)[keyof typeof LOG_EVENT.SECURITY]
  readonly method?: string
  readonly outcome: AuditLog["securityOutcome"]
  readonly reason?: string
  readonly userId: User["select"]["id"] | undefined
}): void => {
  if (details.outcome === AUDIT_LOG.SECURITY_OUTCOME.SUCCESS) {
    logger.info({ details, event })

    return
  }

  logger.warn({ details, event })
}

export const logPermissionRefusal = ({
  headers,
  userId,
  ...details
}: {
  readonly headers: Headers | undefined
  readonly method?: string
  readonly reason: ErrorCodes["code"]
  readonly userId: User["select"]["id"]
}): void => {
  logSecurityEvent({
    ...details,
    country: requestCountry(headers),
    event: LOG_EVENT.SECURITY.PERMISSION_REFUSED,
    outcome: AUDIT_LOG.SECURITY_OUTCOME.REFUSED,
    userId,
  })
}
