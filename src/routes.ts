export const ROUTES = {
  ADMIN: {
    ANALYTICS: "/admin/analytics",
    BLOG: {
      INDEX: "/admin/blog",
      POST: "/admin/blog/$slug",
    },
    COURSES: {
      COURSE: "/admin/courses/$courseId",
      CREATE: "/admin/courses/create",
      INDEX: "/admin/courses",
      LESSON: "/admin/courses/$courseId/lessons/$lessonId",
    },
    DISCOUNTS: "/admin/discounts",
    INDEX: "/admin",
    NEWSLETTER: {
      COMPOSE: "/admin/newsletter/compose",
      INDEX: "/admin/newsletter",
      ISSUES: "/admin/newsletter/issues",
    },
    ORDERS: {
      INDEX: "/admin/orders",
      ORDER: "/admin/orders/$orderId",
    },
    PRODUCTS: "/admin/products",
    SETTINGS: "/admin/settings",
    USERS: {
      ALL: "/admin/users/all",
      AUDIT_LOG: "/admin/users/audit-log",
      CUSTOMERS: "/admin/users/customers",
      INDEX: "/admin/users",
      INVITATIONS: "/admin/users/invitations",
      USER: "/admin/users/$userId",
    },
  },
  AFFILIATES: "/affiliates",
  API: {
    AUTH: {
      ADMIN_BAN_USER: "/admin/ban-user",
      ADMIN_BASE: "/admin/",
      ADMIN_CREATE_USER: "/admin/create-user",
      ADMIN_IMPERSONATE_USER: "/admin/impersonate-user",
      ADMIN_LIST_USERS: "/admin/list-users",
      ADMIN_REMOVE_USER: "/admin/remove-user",
      ADMIN_REVOKE_USER_SESSION: "/admin/revoke-user-session",
      ADMIN_REVOKE_USER_SESSIONS: "/admin/revoke-user-sessions",
      ADMIN_SET_ROLE: "/admin/set-role",
      ADMIN_SET_USER_PASSWORD: "/admin/set-user-password",
      ADMIN_STOP_IMPERSONATING: "/admin/stop-impersonating",
      ADMIN_UNBAN_USER: "/admin/unban-user",
      ADMIN_UPDATE_USER: "/admin/update-user",
      BASE: "/api/auth",
      CALLBACK: "/callback",
      CALLBACK_PROVIDER: "/callback/:id",
      CHANGE_EMAIL: "/change-email",
      CHANGE_PASSWORD: "/change-password",
      CUSTOMER_PORTAL: "/api/auth/customer/portal",
      DELETE_USER: "/delete-user",
      DELETE_USER_CALLBACK: "/delete-user/callback",
      GET_SESSION: "/get-session",
      POLAR: {
        CUSTOMER: "/customer/",
        CUSTOMER_PORTAL: "/customer/portal",
        WEBHOOKS: "/polar/webhooks",
      },
      REQUEST_PASSWORD_RESET: "/request-password-reset",
      RESET_PASSWORD: "/reset-password",
      SEND_VERIFICATION_EMAIL: "/send-verification-email",
      SET_PASSWORD: "/set-password",
      SIGN_IN_EMAIL: "/sign-in/email",
      SIGN_IN_SOCIAL: "/sign-in/social",
      SIGN_OUT: "/sign-out",
      SIGN_UP_EMAIL: "/sign-up/email",
      TWO_FACTOR: "/two-factor/",
      TWO_FACTOR_DISABLE: "/two-factor/disable",
      TWO_FACTOR_ENABLE: "/two-factor/enable",
      TWO_FACTOR_GENERATE_BACKUP_CODES: "/two-factor/generate-backup-codes",
      TWO_FACTOR_VERIFY_BACKUP_CODE: "/two-factor/verify-backup-code",
      TWO_FACTOR_VERIFY_OTP: "/two-factor/verify-otp",
      TWO_FACTOR_VERIFY_TOTP: "/two-factor/verify-totp",
      UNLINK_ACCOUNT: "/unlink-account",
      UPDATE_USER: "/update-user",
      VERIFY_EMAIL: "/api/auth/verify-email",
    },
    INDEX: "/api",
  },
  APP: {
    BILLING: "/app/billing",
    INDEX: "/app",
    LICENSE: "/app/license",
    SETTINGS: {
      DELETE_ACCOUNT: "/app/settings/delete-account",
      INDEX: "/app/settings",
    },
  },
  AUTH: {
    BASE: "/auth",
    CALLBACK: "/auth/callback",
    FORGOT_PASSWORD: "/auth/forgot-password",
    INVITE: "/auth/invite",
    RESET_PASSWORD: "/auth/reset-password",
    SIGN_IN: "/auth/sign-in",
    SIGN_UP: "/auth/sign-up",
    TWO_FACTOR: "/auth/two-factor",
    TWO_FACTOR_SETUP: "/auth/two-factor-setup",
    VERIFY_EMAIL: "/auth/verify-email",
  },
  AUTHORS: {
    AUTHOR: "/authors/$author",
    BASE: "/authors",
  },
  BLOG: {
    FEED: "/blog/rss.xml",
    INDEX: "/blog",
    PAGE: "/blog/page/$page",
    POST: "/blog/$",
  },
  COURSES: {
    COURSE: "/courses/$course",
    INDEX: "/courses",
    LESSON: "/courses/$course/$lesson",
  },
  DOCS: {
    CLI: "/docs/cli",
    FEATURES: {
      ANALYTICS: "/docs/features/analytics",
    },
    GETTING_STARTED: "/docs/getting-started",
    INDEX: "/docs",
    INTEGRATIONS: {
      GITHUB_APP: "/docs/integrations/github-app",
    },
    PAGE: "/docs/$",
    PROJECT: {
      ABOUT: "/docs/project/about",
      CHANGELOG: {
        INDEX: "/docs/project/changelog",
        PAGE: {
          BASE: "/docs/project/changelog/page",
        },
      },
      ROADMAP: "/docs/project/roadmap",
      SECURITY_POLICY: "/docs/project/security-policy",
    },
    TESTING: {
      COVERAGE: "/docs/testing/coverage",
    },
  },
  FEATURES: "/features",
  HOME: "/",
  LICENCE: "/licence",
  LLMS_FULL_TXT: "/llms-full.txt",
  LLMS_TXT: "/llms.txt",
  NEWSLETTER: {
    BASE: "/newsletter",
    CONFIRM: "/newsletter/confirm",
    UNSUBSCRIBE: "/newsletter/unsubscribe",
  },
  OPEN_SOURCE: "/open-source",
  PREVIEW: {
    BASE: "/preview",
    LANDING: "/preview/landing",
  },
  PRIVACY: "/privacy",
  REFUNDS: "/refunds",
  ROBOTS_TXT: "/robots.txt",
  SITEMAPS: {
    COURSES: "/sitemap-courses.xml",
    INDEX: "/sitemap.xml",
    PAGES: "/sitemap-pages.xml",
  },
  TANSTACK_START: "/tanstack-start",
  TERMS: "/terms",
  WELL_KNOWN: {
    SECURITY_TXT: "/.well-known/security.txt",
  },
  WITHDRAWAL: "/withdrawal",
} as const

export const ROUTE_IDS = {
  ADMIN: {
    COURSES: {
      LESSON: "/admin/courses/$courseId_/lessons/$lessonId",
    },
    INDEX: "/admin/",
  },
  APP: {
    INDEX: "/app/",
    SETTINGS: {
      DELETE_ACCOUNT: "/app/settings_/delete-account",
    },
  },
  BLOG: {
    INDEX: "/_site/_marketing/blog/",
    PAGE: "/_site/_marketing/blog/page/$page",
    POST: "/_site/_marketing/blog/$",
  },
  COURSES: {
    COURSE: "/_site/_marketing/courses/$course/",
    LESSON: "/_site/_marketing/courses/$course/$lesson",
  },
  DOCS: {
    PROJECT: {
      CHANGELOG: {
        PAGE: "/_site/docs/project/changelog/page/$page",
      },
    },
  },
  MARKETING: "/_site/_marketing",
  NEWSLETTER: {
    CONFIRM: "/_site/_marketing/newsletter/confirm",
    UNSUBSCRIBE: "/_site/_marketing/newsletter/unsubscribe",
  },
} as const

export const REQUEST_RENDERED_ROUTES: readonly string[] = [
  ROUTES.ADMIN.INDEX,
  ROUTES.API.INDEX,
  ROUTES.APP.INDEX,
  ROUTES.AUTH.BASE,
  ROUTES.COURSES.INDEX,
  ROUTES.NEWSLETTER.BASE,
  ROUTES.PREVIEW.BASE,
]

export const isRequestRenderedRoute = (pathname: string): boolean =>
  REQUEST_RENDERED_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))
