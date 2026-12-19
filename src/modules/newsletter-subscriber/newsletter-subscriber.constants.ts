export const CONFIRMATION_WINDOW_IN_HOURS = 24

export const NEWSLETTER_TOKEN_LENGTH = 64

export const NEWSLETTER_SOURCE = {
  APP: "app",
  BLOG: "blog",
  FOOTER: "footer",
} as const

export const NEWSLETTER_SOURCES = [NEWSLETTER_SOURCE.FOOTER, NEWSLETTER_SOURCE.BLOG, NEWSLETTER_SOURCE.APP] as const

export const NEWSLETTER_STATUS = {
  PENDING: "pending",
  SUBSCRIBED: "subscribed",
  UNSUBSCRIBED: "unsubscribed",
} as const

export const NEWSLETTER_STATUSES = [NEWSLETTER_STATUS.SUBSCRIBED, NEWSLETTER_STATUS.UNSUBSCRIBED, NEWSLETTER_STATUS.PENDING] as const

export const NEWSLETTER_SUBSCRIBER_SORT_COLUMNS = ["email", "createdAt", "subscribedAt", "status", "locale"] as const

export const CONFIRMATION_STATUS = {
  CONFIRMED: "confirmed",
  ERROR: "error",
  EXPIRED: "expired",
} as const

export type ConfirmationStatus = (typeof CONFIRMATION_STATUS)[keyof typeof CONFIRMATION_STATUS]

export const UNSUBSCRIBE_STATUS = {
  ERROR: "error",
  SUCCESS: "success",
} as const

export type UnsubscribeStatus = (typeof UNSUBSCRIBE_STATUS)[keyof typeof UNSUBSCRIBE_STATUS]

export const SUBSCRIPTION_RESULT = {
  ALREADY_SUBSCRIBED: "alreadySubscribed",
  CONFIRMATION_SENT: "confirmationSent",
} as const

export const NEWSLETTER_SUBSCRIBER_QUERY_KEYS = {
  ALL: ["newsletter-subscriber"],
  LIST: ["newsletter-subscriber", "listNewsletterSubscribers"],
  NEW_SUBSCRIBERS: ["newsletter-subscriber", "getNewSubscribers"],
  SUBSCRIBERS: ["newsletter-subscriber", "getNewsletterSubscribers"],
  SUBSCRIPTION: ["newsletter-subscriber", "getNewsletterSubscription"],
} as const

export const NEWSLETTER_SUBSCRIBER_MUTATION_KEYS = {
  CONFIRM: ["newsletter-subscriber", "confirmNewsletterSubscription"],
  SET_SUBSCRIPTION: ["newsletter-subscriber", "setNewsletterSubscription"],
  SUBSCRIBE: ["newsletter-subscriber", "subscribeToNewsletter"],
  UNSUBSCRIBE: ["newsletter-subscriber", "unsubscribeFromNewsletter"],
} as const

export const NEWSLETTER_EMAIL_PURPOSE = {
  NEWSLETTER_CONFIRMATION: "newsletter-confirmation",
  NEWSLETTER_NOTIFICATION: "newsletter-notification",
} as const
