import { EMAIL_MAX_LENGTH, NAME_MAX_LENGTH } from "~/src/integrations/better-auth/auth.constants"
import { POLAR_CUSTOM_FIELD_TYPE } from "~/src/integrations/polar/polar.constants"

import { DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { LICENSE_CHECKOUT_FIELD, REFUND_ELIGIBILITY } from "~/src/modules/license/license.constants"

import { REFUND_TERMS } from "~/src/data/refunds"

import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const WITHDRAWAL_CHANNEL = {
  ACCOUNT: "account",
  PUBLIC: "public",
} as const

export const WITHDRAWAL_CHANNELS = [WITHDRAWAL_CHANNEL.ACCOUNT, WITHDRAWAL_CHANNEL.PUBLIC] as const

export type WithdrawalChannel = (typeof WITHDRAWAL_CHANNELS)[number]

export const WITHDRAWAL_CONSENT_FIELD = {
  label: `I ask ${APP_NAME} to supply my purchase immediately, and I acknowledge that I lose my ${REFUND_TERMS.WITHDRAWAL_DAYS}-day right of withdrawal once supply begins, when my licence key is issued. [Refund Policy](https://${DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]}${ROUTES.REFUNDS})`,
  name: "Consent to immediate supply",
  slug: LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT,
  type: POLAR_CUSTOM_FIELD_TYPE.CHECKBOX,
} as const

export const WITHDRAWAL_ELIGIBILITY = {
  ...REFUND_ELIGIBILITY,
  UNMATCHED: "unmatched",
} as const

export const WITHDRAWAL_ELIGIBILITIES = [
  WITHDRAWAL_ELIGIBILITY.STATUTORY_WITHDRAWAL,
  WITHDRAWAL_ELIGIBILITY.REFUNDABLE,
  WITHDRAWAL_ELIGIBILITY.USED,
  WITHDRAWAL_ELIGIBILITY.EXPIRED,
  WITHDRAWAL_ELIGIBILITY.UNMATCHED,
] as const

export type WithdrawalEligibility = (typeof WITHDRAWAL_ELIGIBILITIES)[number]

export const WITHDRAWAL_EMAIL_PURPOSE = {
  WITHDRAWAL_ACKNOWLEDGEMENT: "withdrawal-acknowledgement",
  WITHDRAWAL_NOTIFICATION: "withdrawal-notification",
} as const

export const WITHDRAWAL_MUTATION_KEYS = {
  SUBMIT: ["withdrawal", "submitWithdrawal"],
} as const

export const WITHDRAWAL_QUERY_KEYS = {
  ALL: ["withdrawal"],
  CONTRACT: ["withdrawal", "getWithdrawalContract"],
  USER: ["withdrawal", "getUserWithdrawals"],
} as const

export const WITHDRAWAL_REFERENCE_MAX_LENGTH = 128

export const WITHDRAWAL_VALIDATION_PARAMS: Record<string, Record<string, number>> = {
  emailMaxLength: { max: EMAIL_MAX_LENGTH },
  nameMaxLength: { max: NAME_MAX_LENGTH },
  referenceMaxLength: { max: WITHDRAWAL_REFERENCE_MAX_LENGTH },
}
