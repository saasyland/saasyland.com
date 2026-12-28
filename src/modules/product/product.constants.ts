import { POLAR } from "~/src/integrations/polar/polar.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { fromMinorUnits } from "~/src/modules/_core/utils/currency"

const STATUS = {
  ARCHIVED: "archived",
  DRAFT: "draft",
  PUBLISHED: "published",
} as const

const TYPE = {
  COURSE: "course",
  ONE_TIME: "one_time",
  SUBSCRIPTION: "subscription",
} as const

export const PRODUCT = {
  BILLING_CYCLE_MAX_LENGTH: 32,
  NAME_MAX_LENGTH: 255,
  POLAR_MINIMUM_PRICE: fromMinorUnits({
    currency: DEFAULT_CURRENCY.CODE,
    minorUnits: POLAR.PRICE.MINIMUM_AMOUNT,
  }),
  STATUS,
  STATUSES: [STATUS.DRAFT, STATUS.PUBLISHED, STATUS.ARCHIVED],
  TYPE,
  TYPES: [TYPE.ONE_TIME, TYPE.SUBSCRIPTION, TYPE.COURSE],
} as const
