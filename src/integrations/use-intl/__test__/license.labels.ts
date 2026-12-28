import { LICENSE } from "~/src/modules/license/license.constants"
import { WITHDRAWAL } from "~/src/modules/withdrawal/withdrawal.constants"

const TIER_LABELS = ["cta", "name", "period", "tagline", "whoFor"] as const

export const LICENSE_LABELS = [
  { keys: LICENSE.TIERS.flatMap((tier) => TIER_LABELS.map((label) => `${tier}.${label}`)), labels: "components.custom.pricing.tiers" },
  { keys: Object.values(LICENSE.STATUS), labels: "pages.license.statusCard" },
  { keys: Object.values(LICENSE.STATUS), labels: "pages.admin.users.license.status" },
  { keys: Object.values(LICENSE.REFUND_ELIGIBILITY), labels: "pages.admin.users.license.refund" },
  { keys: LICENSE.USER_DETAILS, labels: "pages.admin.users.license.details" },
  { keys: Object.values(LICENSE.REFUND_ELIGIBILITY), labels: "pages.withdrawal.card.terms" },
  { keys: WITHDRAWAL.CHANNELS, labels: "pages.admin.users.license.withdrawals.channel" },
  { keys: WITHDRAWAL.ELIGIBILITIES, labels: "pages.admin.users.license.withdrawals.eligibility" },
  { keys: WITHDRAWAL.CHANNELS, labels: "emails.withdrawal-notification-email.channel" },
  { keys: WITHDRAWAL.ELIGIBILITIES, labels: "emails.withdrawal-notification-email.eligibility" },
]
