export const BILLING_CYCLE_MAX_LENGTH = 32
export const PRODUCT_NAME_MAX_LENGTH = 255

export const PRODUCT_STATUS = {
  ARCHIVED: "archived",
  DRAFT: "draft",
  PUBLISHED: "published",
} as const

export const PRODUCT_STATUSES = [PRODUCT_STATUS.DRAFT, PRODUCT_STATUS.PUBLISHED, PRODUCT_STATUS.ARCHIVED] as const

export const PRODUCT_TYPE = {
  COURSE: "course",
  ONE_TIME: "one_time",
  SUBSCRIPTION: "subscription",
} as const

export const PRODUCT_TYPES = [PRODUCT_TYPE.ONE_TIME, PRODUCT_TYPE.SUBSCRIPTION, PRODUCT_TYPE.COURSE] as const
