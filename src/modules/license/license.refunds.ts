import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { TIME } from "~/src/modules/_core/constants/time"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

export const refundDeadline = (purchaseCreatedAt: Date): Date =>
  new Date(purchaseCreatedAt.getTime() + REFUND_TERMS.WITHDRAWAL_DAYS * TIME.MILLISECONDS_PER_DAY)

const firstUse = ({ deliveredAt, lessonOpenedAt }: Pick<License["select"], "deliveredAt" | "lessonOpenedAt">) => {
  const uses = [
    ...(deliveredAt ? [{ usedAt: deliveredAt, via: LICENSE.FIRST_USE.TEMPLATES }] : []),
    ...(lessonOpenedAt ? [{ usedAt: lessonOpenedAt, via: LICENSE.FIRST_USE.LESSON }] : []),
  ]
  const [earliest] = uses.toSorted((first, second) => first.usedAt.getTime() - second.usedAt.getTime())

  return earliest
}

export const refundEligibility = ({
  now,
  purchaseCreatedAt,
  withdrawalConsentAt,
  ...records
}: Pick<License["select"], "deliveredAt" | "lessonOpenedAt" | "purchaseCreatedAt" | "withdrawalConsentAt"> & { readonly now: Date }) => {
  const until = refundDeadline(purchaseCreatedAt)

  if (now >= until) {
    return { endedAt: until, kind: LICENSE.REFUND_ELIGIBILITY.EXPIRED }
  }

  if (!withdrawalConsentAt) {
    return { kind: LICENSE.REFUND_ELIGIBILITY.STATUTORY_WITHDRAWAL, until }
  }

  const use = firstUse(records)

  if (use) {
    return { ...use, kind: LICENSE.REFUND_ELIGIBILITY.USED }
  }

  return { kind: LICENSE.REFUND_ELIGIBILITY.REFUNDABLE, until }
}

export const refundEligibilityValues = (refund: ReturnType<typeof refundEligibility>) => {
  if (refund.kind === LICENSE.REFUND_ELIGIBILITY.EXPIRED) {
    return { date: refund.endedAt }
  }

  if (refund.kind === LICENSE.REFUND_ELIGIBILITY.USED) {
    return { date: refund.usedAt, via: refund.via }
  }

  return { date: refund.until }
}
