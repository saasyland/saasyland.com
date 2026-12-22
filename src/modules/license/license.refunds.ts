import { MILLISECONDS_PER_DAY } from "~/src/modules/_core/constants/time"
import { FIRST_USE, type FirstUse, REFUND_ELIGIBILITY } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { REFUND_TERMS } from "~/src/data/refunds"

type UseRecords = Pick<License["select"], "deliveredAt" | "lessonOpenedAt">

interface RefundEligibilityInput extends UseRecords, Pick<License["select"], "purchaseCreatedAt" | "withdrawalConsentAt"> {
  readonly now: Date
}

interface Use {
  readonly usedAt: Date
  readonly via: FirstUse
}

type RefundEligibility =
  | { readonly endedAt: Date; readonly kind: typeof REFUND_ELIGIBILITY.EXPIRED }
  | { readonly kind: typeof REFUND_ELIGIBILITY.REFUNDABLE; readonly until: Date }
  | { readonly kind: typeof REFUND_ELIGIBILITY.STATUTORY_WITHDRAWAL; readonly until: Date }
  | (Use & { readonly kind: typeof REFUND_ELIGIBILITY.USED })

export const refundDeadline = (purchaseCreatedAt: Date): Date =>
  new Date(purchaseCreatedAt.getTime() + REFUND_TERMS.WITHDRAWAL_DAYS * MILLISECONDS_PER_DAY)

const usesOf = ({ deliveredAt, lessonOpenedAt }: UseRecords): Use[] => [
  ...(deliveredAt ? [{ usedAt: deliveredAt, via: FIRST_USE.TEMPLATES }] : []),
  ...(lessonOpenedAt ? [{ usedAt: lessonOpenedAt, via: FIRST_USE.LESSON }] : []),
]

const firstUse = (records: UseRecords): Use | undefined => {
  const [earliestUse] = usesOf(records).toSorted((first, second) => first.usedAt.getTime() - second.usedAt.getTime())

  return earliestUse
}

export const refundEligibility = ({
  now,
  purchaseCreatedAt,
  withdrawalConsentAt,
  ...records
}: RefundEligibilityInput): RefundEligibility => {
  const until = refundDeadline(purchaseCreatedAt)

  if (now >= until) {
    return { endedAt: until, kind: REFUND_ELIGIBILITY.EXPIRED }
  }

  if (!withdrawalConsentAt) {
    return { kind: REFUND_ELIGIBILITY.STATUTORY_WITHDRAWAL, until }
  }

  const use = firstUse(records)

  if (!use) {
    return { kind: REFUND_ELIGIBILITY.REFUNDABLE, until }
  }

  return { ...use, kind: REFUND_ELIGIBILITY.USED }
}

type RefundEligibilityValues = { readonly date: Date } | { readonly date: Date; readonly via: FirstUse }

export const refundEligibilityValues = (refund: RefundEligibility): RefundEligibilityValues => {
  if (refund.kind === REFUND_ELIGIBILITY.EXPIRED) {
    return { date: refund.endedAt }
  }

  if (refund.kind === REFUND_ELIGIBILITY.USED) {
    return { date: refund.usedAt, via: refund.via }
  }

  return { date: refund.until }
}
