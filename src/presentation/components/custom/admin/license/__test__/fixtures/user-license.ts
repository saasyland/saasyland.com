import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

export const PURCHASED_AT = new Date("2026-11-10T09:30:00.000Z")

export const REFUNDABLE_UNTIL = new Date("2026-11-24T09:30:00.000Z")

export const userLicense = (overrides: Partial<NonNullable<License["userLicense"]>> = {}): NonNullable<License["userLicense"]> => ({
  activatedAt: null,
  deliveredAt: null,
  lessonOpenedAt: null,
  openedLessonId: null,
  purchaseCreatedAt: PURCHASED_AT,
  refund: { kind: LICENSE.REFUND_ELIGIBILITY.REFUNDABLE, until: REFUNDABLE_UNTIL },
  status: LICENSE.STATUS.ACTIVE,
  tier: LICENSE.TIER.COMPLETE,
  withdrawalConsentAt: PURCHASED_AT,
  ...overrides,
})
