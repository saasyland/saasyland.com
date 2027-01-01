import type { JSX } from "react"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { ANALYTICS_ENGINE } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import { R2 } from "~/src/integrations/cloudflare-r2/r2.constants"
import { appHostsForMode } from "~/src/integrations/cloudflare-workers/workers.hosts"
import { RESEND } from "~/src/integrations/resend/resend.constants"
import { QUERY } from "~/src/integrations/tanstack-query/query.constants"
import { TABLE } from "~/src/integrations/tanstack-table/table.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ACCOUNT_FACTS } from "~/src/modules/_core/constants/account-facts"
import { ANALYTICS } from "~/src/modules/_core/constants/analytics"
import { BLOG } from "~/src/modules/_core/constants/blog"
import { CLI_FACTS } from "~/src/modules/_core/constants/cli-facts"
import { COURSE_FACTS } from "~/src/modules/_core/constants/course-facts"
import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { HEAD_START } from "~/src/modules/_core/constants/head-start"
import { HTTP } from "~/src/modules/_core/constants/http"
import { HUMAN_REVIEW } from "~/src/modules/_core/constants/human-review"
import { LANDING_VIDEOS } from "~/src/modules/_core/constants/landing-videos"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"
import { LOCALIZED_TEXT } from "~/src/modules/_core/constants/localized-text"
import { PAGE_TRANSITIONS } from "~/src/modules/_core/constants/page-transitions"
import { PAGINATION } from "~/src/modules/_core/constants/pagination"
import { PRELOAD } from "~/src/modules/_core/constants/preload"
import { PRICING } from "~/src/modules/_core/constants/pricing"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { SCHEDULE } from "~/src/modules/_core/constants/schedule"
import { SECURITY_TXT } from "~/src/modules/_core/constants/security-txt"
import { SEO } from "~/src/modules/_core/constants/seo"
import { SITE_ICONS } from "~/src/modules/_core/constants/site-icons"
import { STAR_COUNT } from "~/src/modules/_core/constants/star-count"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { TIME } from "~/src/modules/_core/constants/time"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"
import { WEB_MANIFEST } from "~/src/modules/_core/constants/web-manifest"
import { ZOD_FIELDS } from "~/src/modules/_core/constants/zod-fields"
import type { RepositoryFacts } from "~/src/modules/_core/types/repository-facts"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"
import { LICENSE } from "~/src/modules/license/license.constants"
import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { ORDER } from "~/src/modules/order/order.constants"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"

import { useFormat } from "~/src/hooks/intl/use-format"
import { useLoadedEntry } from "~/src/hooks/site/use-loaded-entry"

import { cacheControlLine, polarWebhookUrl } from "~/src/lib/docs/repository-facts"

import { InlineCode } from "~/src/presentation/components/custom/mdx/inline-code"

import { checkSteps, coverageScope, moduleTables, testViewports, toolingTables } from "~/.source/repository-facts/tables"
import { APP_DOMAIN, APP_PREVIEW_DOMAIN, CONTACT_EMAIL } from "~/src/presentation/branding"
import { REQUEST_RENDERED_ROUTES, ROUTES } from "~/src/routes"

const FACTS = {
  ...ACCOUNT_FACTS,
  ...CLI_FACTS,
  ...COURSE_FACTS,
  ...PRICING.TIER_SUPPORT_VALUES,
  ...REPOSITORY_FACTS,
  ...testViewports,
  activationPollSeconds: LICENSE.POLL_MS.ACTIVATION / TIME.MILLISECONDS_PER_SECOND,
  activationTimeoutSeconds: LICENSE.ACTIVATION_TIMEOUT_MS / TIME.MILLISECONDS_PER_SECOND,
  adminPreviewPageSize: PAGINATION.PAGE_SIZE.PREVIEW,
  affiliateCommissionPercent: AFFONSO.TERMS.COMMISSION_PERCENT,
  affiliateCookieDays: AFFONSO.TERMS.COOKIE_DAYS,
  affiliateHoldDays: AFFONSO.TERMS.HOLD_DAYS,
  affiliateMinimumPayout: AFFONSO.TERMS.MINIMUM_PAYOUT,
  affiliatePayoutCurrency: AFFONSO.TERMS.PAYOUT_CURRENCY,
  affiliatePortalUrl: AFFONSO.PORTAL_URL,
  affiliateProgram: AFFONSO.PROGRAM,
  affonsoReferralParams: AFFONSO.REFERRAL_PARAMS,
  analyticsRanges: ANALYTICS.RANGES,
  analyticsTextMaxLength: ANALYTICS_ENGINE.TEXT_MAX_LENGTH,
  analyticsTopRows: ANALYTICS.TOP_ROWS,
  appleTouchIconSize: SITE_ICONS.APPLE_TOUCH.SIZE,
  betterAuthUseCases: moduleTables.betterAuthUseCases,
  billingRateLimit: RATE_LIMIT.LIMITS.BILLING.max,
  blogCoverCopyWidths: BLOG.COVER.COPY_WIDTHS.map(String),
  buyerRetentionMonths: TIME_SERIES.RANGE_BUCKETS[TIME_SERIES.RANGE.LAST_12_MONTHS].count,
  cacheControlHourly: cacheControlLine(HTTP.CACHE_CONTROL.HOURLY),
  cacheControlImmutable: cacheControlLine(HTTP.CACHE_CONTROL.IMMUTABLE),
  cacheControlNoStore: cacheControlLine(HTTP.CACHE_CONTROL.NO_STORE),
  cacheControlPrivate: cacheControlLine(HTTP.CACHE_CONTROL.PRIVATE),
  cacheControlPrivateImmutable: cacheControlLine(HTTP.CACHE_CONTROL.PRIVATE_IMMUTABLE),
  cacheControlRevalidate: cacheControlLine(HTTP.CACHE_CONTROL.REVALIDATE),
  checkSteps,
  checkoutOverlayGraceSeconds: ORDER.CHECKOUT.OVERLAY_GRACE_MS / TIME.MILLISECONDS_PER_SECOND,
  checkoutsPerMinute: ORDER.CHECKOUT.RATE_LIMIT.max,
  contactEmail: CONTACT_EMAIL,
  coverageExclude: coverageScope.exclude,
  coverageExclusions: coverageScope.exclude.length,
  coverageInclude: coverageScope.include,
  dashboardRanges: TIME_SERIES.PERIODS,
  dataGridActionsSize: TABLE.ACTIONS_SIZE,
  dataGridDatePresets: TIME_SERIES.RANGES,
  dataGridDensities: TABLE.DENSITIES,
  dataGridExportPageSize: PAGINATION.PAGE_SIZE.MAX,
  dataGridFilterKinds: Object.values(TABLE.FILTER),
  dataGridMaxSortedColumns: PAGINATION.MAX_SORTED_COLUMNS,
  dataGridMinScrollWidth: TABLE.MIN_SCROLL_WIDTH,
  dataGridPageSizes: PAGINATION.PAGE_SIZES.map(String),
  dataGridSearchMaxLength: PAGINATION.SEARCH_MAX_LENGTH,
  dataGridTypingDelayMs: TABLE.TYPING_DELAY_MS,
  defaultDashboardRange: TIME_SERIES.DEFAULT_PERIOD,
  defaultPageSize: PAGINATION.PAGE_SIZE.DEFAULT,
  devServerHost: new URL(LOCAL_SERVER.DEV_ORIGIN).host,
  devServerOrigin: LOCAL_SERVER.DEV_ORIGIN,
  faviconSizes: Object.values(SITE_ICONS.FAVICON.SIZE).map(String),
  headStartClaimMaxHours: HEAD_START.CLAIM_MAX_HOURS,
  headingElements: toolingTables.headingElements,
  headingStyles: toolingTables.headingStyles,
  htmlContentType: withUtf8Charset(HTTP.CONTENT_TYPE.HTML),
  humanReviewPaths: HUMAN_REVIEW.PATHS,
  idleFallbackDelayMs: PRELOAD.IDLE_FALLBACK_DELAY_MS,
  illustrativeHourlyRate: LICENSE.ILLUSTRATIVE_HOURLY_RATE,
  labelElements: toolingTables.controlElements,
  labelStyle: toolingTables.labelStyle,
  landingLoopVisiblePercent: LANDING_VIDEOS.LOOP_VISIBLE_PERCENT,
  licenseActivationsStaleMinutes: LICENSE.ACTIVATIONS_STALE_MS / TIME.MILLISECONDS_PER_MINUTE,
  licenseActivationsTimeoutSeconds: LICENSE.ACTIVATIONS_TIMEOUT_SECONDS,
  licenseKeyPollSeconds: LICENSE.POLL_MS.KEY / TIME.MILLISECONDS_PER_SECOND,
  licenseKeyWaitSeconds: LICENSE.KEY.WAIT_MS / TIME.MILLISECONDS_PER_SECOND,
  licenseSetupPollSeconds: LICENSE.POLL_MS.SETUP / TIME.MILLISECONDS_PER_SECOND,
  licenseWithdrawalConsentField: LICENSE.CHECKOUT_FIELD.WITHDRAWAL_CONSENT,
  liveSiteCheckPaths: toolingTables.liveSiteCheckPaths,
  liveSiteCheckRetries: toolingTables.liveSiteCheckRetries,
  liveSiteCheckRetrySeconds: toolingTables.liveSiteCheckRetrySeconds,
  liveSiteMissingFilePaths: toolingTables.liveSiteMissingFilePaths,
  localHosts: appHostsForMode(ENVIRONMENT.NAME.DEVELOPMENT),
  localServerHost: new URL(LOCAL_SERVER.ORIGIN).host,
  localServerOrigin: LOCAL_SERVER.ORIGIN,
  localizedListItemMaxLength: LOCALIZED_TEXT.LIST_ITEM_MAX_LENGTH,
  localizedListMaxItems: LOCALIZED_TEXT.LIST_MAX_ITEMS,
  localizedTextMaxLength: LOCALIZED_TEXT.MAX_LENGTH,
  manifestIconSizes: WEB_MANIFEST.ICONS.map(({ SIZE }) => String(SIZE)),
  missingFileRecoveryRetries: STATIC_FILES.MISSING_FILE_RECOVERY.retries,
  missingFileRecoverySeconds: STATIC_FILES.MISSING_FILE_RECOVERY.retryDelay / TIME.MILLISECONDS_PER_SECOND,
  modules: moduleTables.modules.map(([module]) => module),
  navigationPendingMinMs: PAGE_TRANSITIONS.PENDING_MIN_MS,
  navigationPendingMs: PAGE_TRANSITIONS.PENDING_MS,
  navigationPreloadDelayMs: PAGE_TRANSITIONS.PRELOAD_DELAY_MS,
  navigationProgressDelayMs: PAGE_TRANSITIONS.PROGRESS_DELAY_MS,
  newsletterBatchSize: RESEND.BATCH_LIMIT,
  newsletterBatchesPerStep: NEWSLETTER_ISSUE.BATCHES_PER_STEP,
  newsletterBodyMaxLength: NEWSLETTER_ISSUE.LIMITS.bodyMaxLength,
  newsletterConfirmationHours: NEWSLETTER_SUBSCRIBER.CONFIRMATION_WINDOW_IN_HOURS,
  newsletterLeaseSeconds: NEWSLETTER_ISSUE.LEASE_SECONDS,
  newsletterRateLimit: NEWSLETTER_ISSUE.RATE_LIMIT.max,
  newsletterSending: NEWSLETTER_ISSUE.SENDING,
  newsletterStepRecipients: NEWSLETTER_ISSUE.BATCHES_PER_STEP * RESEND.BATCH_LIMIT,
  newsletterSubjectMaxLength: NEWSLETTER_ISSUE.LIMITS.subjectMaxLength,
  plainUseCases: moduleTables.plainUseCases,
  polarWebhookUrl: polarWebhookUrl("<host>"),

  polishContextTerms: async () => {
    const { polishContextTerms } = await import("~/.source/repository-facts/glossary")

    return polishContextTerms
  },

  preloadInteractionEvents: PRELOAD.INTERACTION_EVENTS,
  previewHost: APP_PREVIEW_DOMAIN,
  previewOrigin: ENVIRONMENT.SITE_ORIGINS[ENVIRONMENT.NAME.PREVIEW],
  previewPolarWebhookUrl: polarWebhookUrl(APP_PREVIEW_DOMAIN),
  productionHost: APP_DOMAIN,
  productionOrigin: ENVIRONMENT.SITE_ORIGINS[ENVIRONMENT.NAME.PRODUCTION],
  productionPolarWebhookUrl: polarWebhookUrl(APP_DOMAIN),
  publicUseCases: moduleTables.publicUseCases,
  queryGcTimeMinutes: QUERY.GC_TIME_MS / TIME.MILLISECONDS_PER_MINUTE,
  queryStaleTimeMinutes: QUERY.STALE_TIME_MS / TIME.MILLISECONDS_PER_MINUTE,
  r2DeleteKeysMax: R2.DELETE_KEYS_MAX,
  rateLimitWindowSeconds: RATE_LIMIT.LIMITS.SENSITIVE.window,
  recipientEmailsPerHour: RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max,
  refreshScheduleHours: SCHEDULE.REFRESH.HOURS,
  refundReimbursementDays: REFUND_TERMS.REIMBURSEMENT_DAYS,
  refundWithdrawalDays: REFUND_TERMS.WITHDRAWAL_DAYS,
  requestRenderedRoutes: REQUEST_RENDERED_ROUTES,
  revenueOrderStatuses: ORDER.REVENUE_STATUSES,
  routerPreloadStaleTimeMs: QUERY.ROUTER_PRELOAD_STALE_TIME_MS,
  searchDescriptionColumns: SEO.SEARCH_SNIPPET_COLUMNS.DESCRIPTION,
  searchDescriptionMinColumns: SEO.SEARCH_SNIPPET_COLUMNS.MIN_DESCRIPTION,
  searchTitleColumns: SEO.SEARCH_SNIPPET_COLUMNS.TITLE,
  searchTitleMinColumns: SEO.SEARCH_SNIPPET_COLUMNS.MIN_TITLE,
  secretPlaceholderBrackets: toolingTables.secretPlaceholderBrackets.map(([open, close]) => `${open}…${close}`),
  secretPlaceholderWords: toolingTables.secretPlaceholderWords,
  securityAcknowledgeWorkingDays: SECURITY_TXT.RESPONSE_WORKING_DAYS.ACKNOWLEDGE,
  securityAssessWorkingDays: SECURITY_TXT.RESPONSE_WORKING_DAYS.ASSESS,
  securityTxtLanguages: SECURITY_TXT.LANGUAGES,
  securityTxtPath: ROUTES.WELL_KNOWN.SECURITY_TXT,
  sensitiveRateLimit: RATE_LIMIT.LIMITS.SENSITIVE.max,
  slugMaxLength: ZOD_FIELDS.SLUG_MAX_LENGTH,
  socialImageHeight: SEO.SOCIAL_IMAGE.HEIGHT,
  socialImageWidth: SEO.SOCIAL_IMAGE.WIDTH,
  starCountFetchTimeoutSeconds: STAR_COUNT.FETCH_TIMEOUT_MS / TIME.MILLISECONDS_PER_SECOND,
  supportedLocales: I18N.SUPPORTED_LOCALES,
  systemDirectories: toolingTables.systemDirectories,
  testServerFirstPort: String(LOCAL_SERVER.TEST_PORTS.FIRST),
  testServerLastPort: String(LOCAL_SERVER.TEST_PORTS.LAST),
  tokenRateLimit: RATE_LIMIT.LIMITS.TOKEN.max,
  valueElement: toolingTables.valueElement,
  vitestProjects: coverageScope.projects,
} satisfies Record<string, RepositoryFacts["fact"] | (() => Promise<RepositoryFacts["fact"]>)>

const UNIT_FORMATS = {
  currency: I18N.FORMATS.number.price,
  day: I18N.FORMATS.number.days,
  hour: I18N.FORMATS.number.hours,
  millisecond: I18N.FORMATS.number.milliseconds,
  minute: I18N.FORMATS.number.minutes,
  payout: I18N.FORMATS.number.price,
  percent: I18N.FORMATS.number.percentPoints,
  second: I18N.FORMATS.number.seconds,
} as const

const loadedFacts = new Map<string, Promise<RepositoryFacts["fact"]>>()

interface RepositoryFactProps {
  readonly name: keyof typeof FACTS
  readonly unit?: keyof typeof UNIT_FORMATS
}

export const RepositoryFact = ({ name, unit }: RepositoryFactProps): JSX.Element => {
  const format = useFormat()
  const fact = useLoadedEntry<RepositoryFacts["fact"]>({ cache: loadedFacts, entry: FACTS[name], name })

  if (typeof fact === "number") {
    return <span className="whitespace-nowrap">{format.number(fact, unit && UNIT_FORMATS[unit])}</span>
  }

  if (typeof fact === "string") {
    return <InlineCode>{fact}</InlineCode>
  }

  return <>{format.list(fact.map((item) => <InlineCode key={item}>{item}</InlineCode>))}</>
}
