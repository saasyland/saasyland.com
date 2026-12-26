export type LogEvent = { [Area in keyof LogEvents]: LogEvents[Area][keyof LogEvents[Area]] }[keyof LogEvents]

export const LOG_EVENT = {
  ANALYTICS: {
    QUERY: "analytics.query.failed",
    WRITE: "analytics.write.failed",
  },
  AUTH: {
    EMAIL: "auth.email.failed",
    LIBRARY: "auth.library.logged",
    OTHER_SESSIONS: "auth.other-sessions.failed",
    REQUEST: "auth.request.failed",
  },
  EMAIL: { BATCH: "email.batch.refused" },
  GITHUB: { STAR_COUNT: "github.star-count.failed" },
  LICENSE: {
    API: "license.api.failed",
    DISPUTES: "license.disputes.failed",
    GRANT_WITHOUT_ACCOUNT: "license.benefit-grant.no-account",
    MACHINES: "license.machines.failed",
    ORDER_WITHOUT_ACCOUNT: "license.order.no-account",
    UPGRADE_PRICE: "license.upgrade-price.failed",
  },
  NEWSLETTER: { OWNER_NOTIFICATION: "newsletter.owner-notification.failed" },
  ORDER: {
    DISPUTES: "order.disputes.failed",
    POLAR: "order.polar.failed",
    REFUND: "order.refund.failed",
  },
  PAGE: { RENDER: "page.render.failed" },
  POLAR: {
    CUSTOMER_EMAIL: "polar.customer-email.failed",
    DISCOUNTS: "polar.discounts.failed",
    PRICE_SNAPSHOT: "polar.price-snapshot.failed",
    PRODUCTS: "polar.products.failed",
    RATE_LIMITED: "polar.rate-limited",
  },
  R2: { DELETE: "r2.delete.failed" },
  RATE_LIMIT: {
    RECIPIENT: "rate-limit.recipient.reached",
    STORAGE: "rate-limit.storage.failed",
  },
  SECURITY: {
    ADMIN_ACTION: "security.admin-action",
    PERMISSION_REFUSED: "security.permission-refused",
    SIGN_IN: "security.sign-in",
    TWO_FACTOR: "security.two-factor",
  },
  SERVER_FUNCTION: { REQUEST: "server-function.failed" },
  VIDEO_UPLOAD: { ABORT: "video-upload.abort.failed" },
  WITHDRAWAL: {
    ACKNOWLEDGEMENT: "withdrawal.acknowledgement.failed",
    NOTIFICATION: "withdrawal.notification.failed",
  },
  WORKER: {
    FETCH: "worker.fetch.failed",
    SCHEDULED_TASK: "worker.scheduled-task.failed",
  },
} as const

type LogEvents = typeof LOG_EVENT
