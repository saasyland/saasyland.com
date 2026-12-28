import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { LICENSE } from "~/src/modules/license/license.constants"

import { APP_DOMAIN, APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const CHANNEL = {
  ACCOUNT: "account",
  PUBLIC: "public",
} as const

const ELIGIBILITY = {
  ...LICENSE.REFUND_ELIGIBILITY,
  UNMATCHED: "unmatched",
} as const

export const WITHDRAWAL = {
  CHANNEL,
  CHANNELS: [CHANNEL.ACCOUNT, CHANNEL.PUBLIC],
  CONSENT_FIELD: {
    label: `I ask ${APP_NAME} to supply my purchase immediately, and I acknowledge that I lose my ${REFUND_TERMS.WITHDRAWAL_DAYS}-day right of withdrawal once supply begins, when my licence key is issued. [Refund Policy](https://${APP_DOMAIN}${ROUTES.REFUNDS})`,
    name: "Consent to immediate supply",
    slug: LICENSE.CHECKOUT_FIELD.WITHDRAWAL_CONSENT,
    type: POLAR.CUSTOM_FIELD_TYPE.CHECKBOX,
  },
  ELIGIBILITIES: [ELIGIBILITY.STATUTORY_WITHDRAWAL, ELIGIBILITY.REFUNDABLE, ELIGIBILITY.USED, ELIGIBILITY.EXPIRED, ELIGIBILITY.UNMATCHED],
  ELIGIBILITY,
  EMAIL_PURPOSE: {
    WITHDRAWAL_ACKNOWLEDGEMENT: "withdrawal-acknowledgement",
    WITHDRAWAL_NOTIFICATION: "withdrawal-notification",
  },
  LIMITS: { emailMaxLength: AUTH.LIMITS.emailMaxLength, nameMaxLength: AUTH.LIMITS.nameMaxLength, referenceMaxLength: 128 },
  MUTATION_KEYS: {
    SUBMIT: ["withdrawal", "submitWithdrawal"],
  },
  QUERY_KEYS: {
    ALL: ["withdrawal"],
    CONTRACT: ["withdrawal", "getWithdrawalContract"],
    USER: ["withdrawal", "getUserWithdrawals"],
  },
} as const
