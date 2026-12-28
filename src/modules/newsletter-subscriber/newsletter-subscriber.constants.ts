const SOURCE = {
  APP: "app",
  BLOG: "blog",
  FOOTER: "footer",
} as const

const STATUS = {
  PENDING: "pending",
  SUBSCRIBED: "subscribed",
  UNSUBSCRIBED: "unsubscribed",
} as const

export const NEWSLETTER_SUBSCRIBER = {
  CONFIRMATION_STATUS: {
    CONFIRMED: "confirmed",
    ERROR: "error",
    EXPIRED: "expired",
  },
  CONFIRMATION_WINDOW_IN_HOURS: 24,
  EMAIL_PURPOSE: {
    NEWSLETTER_CONFIRMATION: "newsletter-confirmation",
    NEWSLETTER_NOTIFICATION: "newsletter-notification",
  },
  MUTATION_KEYS: {
    CONFIRM: ["newsletter-subscriber", "confirmNewsletterSubscription"],
    SET_SUBSCRIPTION: ["newsletter-subscriber", "setNewsletterSubscription"],
    SUBSCRIBE: ["newsletter-subscriber", "subscribeToNewsletter"],
    UNSUBSCRIBE: ["newsletter-subscriber", "unsubscribeFromNewsletter"],
  },
  QUERY_KEYS: {
    ALL: ["newsletter-subscriber"],
    LIST: ["newsletter-subscriber", "listNewsletterSubscribers"],
    NEW_SUBSCRIBERS: ["newsletter-subscriber", "getNewSubscribers"],
    SUBSCRIBERS: ["newsletter-subscriber", "getNewsletterSubscribers"],
    SUBSCRIPTION: ["newsletter-subscriber", "getNewsletterSubscription"],
  },
  SORT_COLUMNS: ["email", "createdAt", "subscribedAt", "status", "locale"],
  SOURCE,
  SOURCES: [SOURCE.FOOTER, SOURCE.BLOG, SOURCE.APP],
  STATUS,
  STATUSES: [STATUS.SUBSCRIBED, STATUS.UNSUBSCRIBED, STATUS.PENDING],
  SUBSCRIPTION_RESULT: {
    ALREADY_SUBSCRIBED: "alreadySubscribed",
    CONFIRMATION_SENT: "confirmationSent",
  },
  TOKEN_LENGTH: 64,
  UNSUBSCRIBE_STATUS: {
    ERROR: "error",
    SUCCESS: "success",
  },
} as const
