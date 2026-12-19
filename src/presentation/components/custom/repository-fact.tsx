import { type JSX, use } from "react"

import defaultMdxComponents from "@fumadocs/base-ui/mdx"
import { CI_PROVIDER, CI_PROVIDERS, CI_REPOSITORY_VARIABLE, PLATFORM } from "@saasyland/stack/api"
import { CLI_VARIABLE, CREDENTIALS_STORE, EXIT_CODE, TESTED_STACKS } from "@saasyland/stack/cli"
import { adminAc } from "better-auth/plugins/admin/access"
import type { TranslationValues } from "use-intl"
import { useFormatter, useTranslations } from "use-intl/react"

import { LIVE_SITE_CHECKS, LIVE_SITE_CHECK_RETRY_DELAYS_MS, LIVE_SITE_CHECK_RETRY_DELAY_MS } from "~/src/platform/deployment"
import type { LintException } from "~/src/platform/lint/exceptions"
import { DEV_SERVER_ORIGIN, LOCAL_HOSTS, LOCAL_SERVER_ORIGIN, TEST_SERVER_PORTS } from "~/src/platform/local-server"
import { MISSING_FILE_RECOVERY_RETRIES, MISSING_FILE_RECOVERY_RETRY_DELAY_MS } from "~/src/platform/static-files"

import { AFFONSO } from "~/src/integrations/affonso/affonso.constants"
import { APP_STATEMENTS, ROLES } from "~/src/integrations/better-auth/auth.access"
import {
  AUTH_PROVIDER,
  BACKUP_CODE_MAX_LENGTH,
  BACKUP_CODE_MIN_LENGTH,
  DECLARED_COLUMN_LENGTH,
  EMAIL_LINK_LIFETIME_HOURS,
  EMAIL_MAX_LENGTH,
  NAME_MAX_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  SESSION_COOKIE_CACHE_SECONDS,
  TWO_FACTOR_CODE_LENGTH,
} from "~/src/integrations/better-auth/auth.constants"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.roles"
import { ANALYTICS_TEXT_MAX_LENGTH } from "~/src/integrations/cloudflare/analytics-engine.constants"
import { RESEND_BATCH_LIMIT } from "~/src/integrations/resend/resend.constants"
import { QUERY_GC_TIME_MS, QUERY_STALE_TIME_MS, ROUTER_PRELOAD_STALE_TIME_MS } from "~/src/integrations/tanstack-query/query.constants"
import { DATA_GRID_DENSITIES, DATA_GRID_FILTER, DATA_GRID_TYPING_DELAY_MS } from "~/src/integrations/tanstack-table/table.features"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { CACHE_CONTROL, CACHE_CONTROL_HEADER, CONTENT_TYPE, DEPLOYED_HOSTS, ENVIRONMENT } from "~/src/modules/_core/constants/api"
import { HUMAN_REVIEW_PATHS } from "~/src/modules/_core/constants/human-review"
import {
  LOCALIZED_LIST_ITEM_MAX_LENGTH,
  LOCALIZED_LIST_MAX_ITEMS,
  LOCALIZED_TEXT_MAX_LENGTH,
} from "~/src/modules/_core/constants/localized-text"
import {
  DEFAULT_PAGE_SIZE,
  MAX_PAGE_SIZE,
  MAX_SORTED_COLUMNS,
  PAGE_SIZES,
  PREVIEW_PAGE_SIZE,
  SEARCH_MAX_LENGTH,
} from "~/src/modules/_core/constants/pagination"
import { IDLE_FALLBACK_DELAY_MS, PRELOAD_INTERACTION_EVENTS } from "~/src/modules/_core/constants/preload"
import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { REFRESH_SCHEDULE_HOURS } from "~/src/modules/_core/constants/schedule"
import { SECURITY_RESPONSE_WORKING_DAYS, SECURITY_TXT_LANGUAGES } from "~/src/modules/_core/constants/security-txt"
import { SEARCH_SNIPPET_COLUMNS, SITE_ICONS, SOCIAL_IMAGE } from "~/src/modules/_core/constants/seo"
import {
  MILLISECONDS_PER_HOUR,
  MILLISECONDS_PER_MINUTE,
  MILLISECONDS_PER_SECOND,
  SECONDS_PER_DAY,
  SECONDS_PER_HOUR,
} from "~/src/modules/_core/constants/time"
import { DEFAULT_PERIOD, MONTHS_IN_RANGE, PERIODS, TIME_RANGES } from "~/src/modules/_core/constants/time-series"
import { SLUG_MAX_LENGTH } from "~/src/modules/_core/constants/zod-fields"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"
import {
  COURSE_DOCUMENT,
  COURSE_DOCUMENT_MAX_LENGTH,
  COURSE_ICONS,
  COURSE_IMPORTS_PER_MINUTE,
  COURSE_IMPORT_PROBLEMS_MAX,
  COURSE_LEVELS,
  COURSE_SHOWCASE,
  COURSE_STALE_MS,
} from "~/src/modules/course/course.constants"
import {
  COURSE_COVER_MAX_MEGABYTES,
  COURSE_COVER_SIZE,
  COURSE_COVER_SOURCE_TYPES,
  COURSE_COVER_UPLOADS_PER_MINUTE,
  COURSE_COVER_WIDTHS,
} from "~/src/modules/course/course.cover"
import {
  LESSON_ATTACHMENT_DOWNLOAD_TTL_SECONDS,
  LESSON_ATTACHMENT_EXTENSIONS,
  LESSON_ATTACHMENT_MAX_MEGABYTES,
  LESSON_ATTACHMENT_UPLOADS_PER_MINUTE,
} from "~/src/modules/lesson-attachment/lesson-attachment.constants"
import { LESSON_PROGRESS_SAVE_INTERVAL_MS } from "~/src/modules/lesson-progress/lesson-progress.constants"
import {
  LESSON_DESCRIPTION_MAX_LENGTH,
  LESSON_FORMATS,
  LESSON_KEY_MOMENTS_MAX_ITEMS,
  LESSON_PLAYBACK_STALE_MS,
} from "~/src/modules/lesson/lesson.constants"
import {
  BUNDLE_ARCHIVE_EXTENSION,
  BUNDLE_BINDING,
  BUNDLE_CONTENT_TYPE,
  BUNDLE_METADATA,
  BUNDLE_PATH_PREFIX,
  LICENSE_ACTIVATIONS_STALE_MS,
  LICENSE_ACTIVATIONS_TIMEOUT_SECONDS,
  LICENSE_API_RETRY_AFTER_SECONDS,
  LICENSE_CHECKOUT_FIELD,
  LICENSE_KEY_WAIT_MS,
  LICENSE_POLL_MS,
  LICENSE_TIERS,
  type LicenseTier,
} from "~/src/modules/license/license.constants"
import {
  NEWSLETTER_ISSUE_BATCHES_PER_STEP,
  NEWSLETTER_ISSUE_BODY_MAX_LENGTH,
  NEWSLETTER_ISSUE_LEASE_SECONDS,
  NEWSLETTER_ISSUE_RATE_LIMIT,
  NEWSLETTER_ISSUE_SUBJECT_MAX_LENGTH,
} from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { CONFIRMATION_WINDOW_IN_HOURS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { CHECKOUT_OVERLAY_GRACE_MS, CHECKOUT_RATE_LIMIT, REVENUE_ORDER_STATUSES } from "~/src/modules/order/order.constants"
import { RATE_LIMITS, RATE_LIMIT_WINDOW_SECONDS, RECIPIENT_EMAILS_PER_HOUR } from "~/src/modules/rate-limit/rate-limit.constants"
import { SESSION_LIFETIME, SESSION_STALE_TIME_MS } from "~/src/modules/session/session.constants"
import { RESEND_COOLDOWN_SECONDS, VERIFICATION_POLL_MS } from "~/src/modules/verification/verification.constants"
import {
  VIDEO_UPLOADS_PER_MINUTE,
  VIDEO_UPLOAD_CONCURRENCY,
  VIDEO_UPLOAD_EXTENSIONS,
  VIDEO_UPLOAD_MAX_GIGABYTES,
  VIDEO_UPLOAD_PART_ATTEMPTS,
  VIDEO_UPLOAD_PART_MEGABYTES,
  VIDEO_UPLOAD_POLL_MS,
} from "~/src/modules/video-upload/video-upload.constants"
import { POSTER_SMALL_WIDTH, POSTER_WIDTH, VIDEO_LIBRARY_PAGE_SIZE } from "~/src/modules/video/video.constants"
import {
  AUDIO_BITRATE,
  AUDIO_SAMPLE_RATE,
  KEYFRAME_SECONDS,
  LOWER_RENDITION_HEIGHTS,
  MAX_RENDITION_HEIGHT,
  SEGMENT_SECONDS,
  STORYBOARD_MAX_FRAMES,
  STORYBOARD_MIN_INTERVAL_SECONDS,
  VIDEO_QUALITY_CRF,
} from "~/src/modules/video/video.encoding"
import { PLAYBACK_TTL_SECONDS } from "~/src/modules/video/video.playback"

import { ANALYTICS_RANGES, ANALYTICS_TOP_ROWS } from "~/src/data/admin-analytics"
import { AFFILIATE_PORTAL_URL, AFFILIATE_PROGRAM, AFFILIATE_TERMS } from "~/src/data/affiliates"
import { OAUTH_CLIENTS, OAUTH_PROVIDERS, SOCIAL_SIGN_IN_PATH } from "~/src/data/auth"
import {
  CLI_COMMAND,
  CLI_EXEC,
  CLI_INIT_COMMAND,
  CLI_KEY_LINES,
  CLI_PACKAGE_SPEC,
  CLI_RELEASE_CHANNEL,
  CLI_SETUP_LINES,
  PACKAGE_MANAGERS,
  SCAFFOLD_TARGET,
} from "~/src/data/cli"
import { HEAD_START_CLAIM_MAX_HOURS } from "~/src/data/head-start"
import { LANDING_LOOP_VISIBLE_PERCENT } from "~/src/data/landing-videos"
import { TIER_SUPPORT_VALUES } from "~/src/data/license"
import {
  ANGULARPROJECTS_ACCESS,
  BILLING_GENERATION,
  ILLUSTRATIVE_HOURLY_RATE,
  REACTPROJECTS_ACCESS,
  TEAM_SEATS_ACCESS,
} from "~/src/data/marketing"
import { MOVED_PAGES } from "~/src/data/moved-pages"
import { FEATURE_STATUSES, type FeatureStatus } from "~/src/data/navigation.constants"
import { NEWSLETTER_SENDING } from "~/src/data/newsletter"
import { REFUND_TERMS } from "~/src/data/refunds"
import { STAR_COUNT_FETCH_TIMEOUT_MS } from "~/src/data/repository-stars"
import { DATA_GRID_MIN_SCROLL_WIDTH } from "~/src/presentation/theme/layout"
import {
  NAVIGATION_PENDING_MIN_MS,
  NAVIGATION_PENDING_MS,
  NAVIGATION_PRELOAD_DELAY_MS,
  NAVIGATION_PROGRESS_DELAY_MS,
} from "~/src/presentation/theme/timing"

import { oauthCallbackPath } from "~/src/lib/auth"
import { cliCommand } from "~/src/lib/cli"
import { cn } from "~/src/lib/cn"
import { tierFeaturesWith } from "~/src/lib/tier-features"

import { ACTIVATION_POLL_MS, ACTIVATION_TIMEOUT_MS } from "~/src/presentation/components/custom/app/checkout-activation"
import { DATA_GRID_ACTIONS_SIZE } from "~/src/presentation/components/custom/data-grid-pending"
import { InlineCode } from "~/src/presentation/components/custom/inline-code"
import { TIER_FEATURE_VALUES } from "~/src/presentation/components/custom/pricing"

import type { FlowTables } from "~/.source/repository-facts/flows"
import type { GlossaryTables } from "~/.source/repository-facts/glossary"
import {
  checkSteps,
  cliApiTables,
  commitEmojis,
  coverageScope,
  moduleTables,
  seededAccounts,
  sonarTypeAwareRules,
  testViewports,
  toolingTables,
  workerTables,
} from "~/.source/repository-facts/tables"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { REQUEST_RENDERED_ROUTES, ROUTES } from "~/src/routes"

type Value = number | string | readonly string[]

interface Label {
  readonly label: string
  readonly values?: TranslationValues
}

interface Text {
  readonly text: string
}

type Cell = Label | Text | Value

type Row = readonly [Cell, ...Cell[]]

const OCTAL_RADIX = 8
const WORD_SEPARATOR = " "
const LINE_SEPARATOR = "\n"
const FILE_MODE_DIGITS = 4

const renditionName = (height: number): string => `${String(height)}p`

const cacheControlLine = (policy: string): string => `${CACHE_CONTROL_HEADER}: ${policy}`

const polarWebhookUrl = (host: string): string => `https://${host}${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.POLAR.WEBHOOKS}`

const statusLabel = (status: FeatureStatus): Label => ({
  label: `components.custom.pricing.status.${status}`,
})

const flowFeature = (feature: string): Label => ({ label: `flow-features.${feature}` })

const tierFeatureRows = (tier: LicenseTier) =>
  FEATURE_STATUSES.flatMap((status) =>
    tierFeaturesWith({ status, tier }).map(
      ({ id }) =>
        [
          { label: `components.custom.pricing.tiers.${tier}.name` },
          { label: `components.custom.pricing.tiers.${tier}.features.${id}`, values: TIER_FEATURE_VALUES },
          statusLabel(status),
        ] as const,
    ),
  )

const lintExceptionRow = ({ criterion, options, reason, rule, scope }: LintException) =>
  [
    { label: `lint-exceptions.criteria.${criterion}` },
    rule,
    { label: `lint-exceptions.scopes.${scope}` },
    options?.map((option) => JSON.stringify(option)).join(", ") ?? "off",
    { label: `lint-exceptions.reasons.${reason}` },
  ] as const

const lintExceptionRows = toolingTables.lintPrintedCriteria.flatMap((criterion) =>
  toolingTables.lintExceptions.filter((exception) => exception.criterion === criterion).map((exception) => lintExceptionRow(exception)),
)

const FACTS = {
  ...REPOSITORY_FACTS,
  ...TIER_SUPPORT_VALUES,
  ...testViewports,
  activationPollSeconds: ACTIVATION_POLL_MS / MILLISECONDS_PER_SECOND,
  activationTimeoutSeconds: ACTIVATION_TIMEOUT_MS / MILLISECONDS_PER_SECOND,
  adminPreviewPageSize: PREVIEW_PAGE_SIZE,
  affiliateCommissionPercent: AFFILIATE_TERMS.COMMISSION_PERCENT,
  affiliateCookieDays: AFFILIATE_TERMS.COOKIE_DAYS,
  affiliateHoldDays: AFFILIATE_TERMS.HOLD_DAYS,
  affiliateMinimumPayout: AFFILIATE_TERMS.MINIMUM_PAYOUT,
  affiliatePayoutCurrency: AFFILIATE_TERMS.PAYOUT_CURRENCY,
  affiliatePortalUrl: AFFILIATE_PORTAL_URL,
  affiliateProgram: AFFILIATE_PROGRAM,
  affonsoReferralParams: AFFONSO.REFERRAL_PARAMS,
  analyticsRanges: ANALYTICS_RANGES,
  analyticsTextMaxLength: ANALYTICS_TEXT_MAX_LENGTH,
  analyticsTopRows: ANALYTICS_TOP_ROWS,
  angularprojectsAccess: ANGULARPROJECTS_ACCESS,
  appleTouchIconSize: SITE_ICONS.APPLE_TOUCH.SIZE,
  attachmentFileTypes: LESSON_ATTACHMENT_EXTENSIONS,
  attachmentMaxMegabytes: LESSON_ATTACHMENT_MAX_MEGABYTES,
  attachmentUploadsPerMinute: LESSON_ATTACHMENT_UPLOADS_PER_MINUTE,
  audioBitrate: AUDIO_BITRATE,
  audioSampleRate: AUDIO_SAMPLE_RATE,
  auditBlockingSeverities: toolingTables.auditBlockingSeverities,
  auditExceptionMaxDays: toolingTables.auditExceptionMaxDays,
  backupCodeMaxLength: BACKUP_CODE_MAX_LENGTH,
  backupCodeMinLength: BACKUP_CODE_MIN_LENGTH,
  billingGeneration: BILLING_GENERATION,
  buyerRetentionMonths: MONTHS_IN_RANGE,
  cacheControlHourly: cacheControlLine(CACHE_CONTROL.HOURLY),
  cacheControlImmutable: cacheControlLine(CACHE_CONTROL.IMMUTABLE),
  cacheControlNoStore: cacheControlLine(CACHE_CONTROL.NO_STORE),
  cacheControlPrivate: cacheControlLine(CACHE_CONTROL.PRIVATE),
  cacheControlPrivateImmutable: cacheControlLine(CACHE_CONTROL.PRIVATE_IMMUTABLE),
  cacheControlRevalidate: cacheControlLine(CACHE_CONTROL.REVALIDATE),
  checkSteps,
  checkoutOverlayGraceSeconds: CHECKOUT_OVERLAY_GRACE_MS / MILLISECONDS_PER_SECOND,
  checkoutsPerMinute: CHECKOUT_RATE_LIMIT.max,
  cliActivate: cliCommand(CLI_COMMAND.ACTIVATE),
  cliApiRetryAfterSeconds: LICENSE_API_RETRY_AFTER_SECONDS,
  cliApiUrlVariable: CLI_VARIABLE.API_URL,
  cliBundleBinding: BUNDLE_BINDING,
  cliBundleContentType: BUNDLE_CONTENT_TYPE,
  cliBundleDigestMetadata: BUNDLE_METADATA.SHA256,
  cliBundleKey: `<version>${BUNDLE_ARCHIVE_EXTENSION}`,
  cliBundleUrlPath: `${BUNDLE_PATH_PREFIX}/<expiry>.<signature>/<version>${BUNDLE_ARCHIVE_EXTENSION}`,
  cliCiProviders: CI_PROVIDERS.filter(({ id }) => id !== CI_PROVIDER.CUSTOM).map(({ id }) => id),
  cliCiRepositoryVariable: CI_REPOSITORY_VARIABLE,
  cliCredentialsFile: CREDENTIALS_STORE.FILE,
  cliCredentialsFileMode: CREDENTIALS_STORE.FILE_MODE.toString(OCTAL_RADIX).padStart(FILE_MODE_DIGITS, "0"),
  cliCredentialsLinuxFallback: CREDENTIALS_STORE.DIRECTORY.LINUX_FALLBACK,
  cliDeactivate: cliCommand(CLI_COMMAND.DEACTIVATE),
  cliExec: CLI_EXEC,
  cliExitCancelled: EXIT_CODE.CANCELLED,
  cliExitFailure: EXIT_CODE.FAILURE,
  cliExitNoPermission: EXIT_CODE.NO_PERMISSION,
  cliExitNotAvailable: EXIT_CODE.NOT_AVAILABLE,
  cliExitProtocol: EXIT_CODE.PROTOCOL,
  cliExitSuccess: EXIT_CODE.SUCCESS,
  cliExitTemporaryFailure: EXIT_CODE.TEMPORARY_FAILURE,
  cliExitUsage: EXIT_CODE.USAGE,
  cliInit: cliCommand(CLI_COMMAND.INIT),
  cliInitCommand: CLI_INIT_COMMAND,
  cliLicenseCommands: CLI_KEY_LINES.map(({ command }) => command),
  cliLicenseKeyVariable: CLI_VARIABLE.LICENSE_KEY,
  cliLocaleVariable: CLI_VARIABLE.LOCALE,
  cliPackageSpec: CLI_PACKAGE_SPEC,
  cliReleaseChannel: CLI_RELEASE_CHANNEL,
  cliSetupCommands: CLI_SETUP_LINES.map(({ command }) => command),
  cliStatus: cliCommand(CLI_COMMAND.STATUS),
  cliTestedStacks: Object.keys(TESTED_STACKS).length,
  cliWhoami: cliCommand(CLI_COMMAND.WHOAMI),
  contactEmail: CONTACT_EMAIL,
  courseCoverHeight: COURSE_COVER_SIZE.height,
  courseCoverMaxMegabytes: COURSE_COVER_MAX_MEGABYTES,
  courseCoverSourceTypes: Object.keys(COURSE_COVER_SOURCE_TYPES),
  courseCoverUploadsPerMinute: COURSE_COVER_UPLOADS_PER_MINUTE,
  courseCoverWidth: COURSE_COVER_SIZE.width,
  courseCoverWidths: COURSE_COVER_WIDTHS.map(String),
  courseDocumentFormat: COURSE_DOCUMENT.FORMAT,
  courseDocumentMaxLength: COURSE_DOCUMENT_MAX_LENGTH,
  courseDocumentVersion: COURSE_DOCUMENT.VERSION,
  courseIcons: COURSE_ICONS,
  courseImportProblemsMax: COURSE_IMPORT_PROBLEMS_MAX,
  courseImportsPerMinute: COURSE_IMPORTS_PER_MINUTE,
  courseLevels: COURSE_LEVELS,
  courseShowcaseCourses: COURSE_SHOWCASE.COURSES,
  courseShowcaseLessons: COURSE_SHOWCASE.LESSONS,
  courseShowcasePhoneLessons: COURSE_SHOWCASE.PHONE_LESSONS,
  courseStaleMinutes: COURSE_STALE_MS / MILLISECONDS_PER_MINUTE,
  coverageExclude: coverageScope.exclude,
  coverageExclusions: coverageScope.exclude.length,
  coverageInclude: coverageScope.include,
  dashboardRanges: PERIODS,
  dataGridActionsSize: DATA_GRID_ACTIONS_SIZE,
  dataGridDatePresets: TIME_RANGES,
  dataGridDensities: DATA_GRID_DENSITIES,
  dataGridExportPageSize: MAX_PAGE_SIZE,
  dataGridFilterKinds: Object.values(DATA_GRID_FILTER),
  dataGridMaxSortedColumns: MAX_SORTED_COLUMNS,
  dataGridMinScrollWidth: DATA_GRID_MIN_SCROLL_WIDTH,
  dataGridPageSizes: PAGE_SIZES.map(String),
  dataGridSearchMaxLength: SEARCH_MAX_LENGTH,
  dataGridTypingDelayMs: DATA_GRID_TYPING_DELAY_MS,
  declaredEmailColumnLength: DECLARED_COLUMN_LENGTH.EMAIL,
  declaredNameColumnLength: DECLARED_COLUMN_LENGTH.NAME,
  defaultDashboardRange: DEFAULT_PERIOD,
  defaultPageSize: DEFAULT_PAGE_SIZE,
  devServerHost: new URL(DEV_SERVER_ORIGIN).host,
  devServerOrigin: DEV_SERVER_ORIGIN,
  editorStatements: Object.keys(ROLES[ROLE_CODES.EDITOR].statements),
  emailLinkHours: EMAIL_LINK_LIFETIME_HOURS,
  emailMaxLength: EMAIL_MAX_LENGTH,
  faviconSizes: SITE_ICONS.FAVICON.SIZES.map(String),
  googleCallbackUrl: `https://<host>${oauthCallbackPath(AUTH_PROVIDER.GOOGLE)}`,
  headStartClaimMaxHours: HEAD_START_CLAIM_MAX_HOURS,
  headingElements: toolingTables.headingElements,
  headingStyles: toolingTables.headingStyles,
  htmlContentType: withUtf8Charset(CONTENT_TYPE.HTML),
  humanReviewPaths: HUMAN_REVIEW_PATHS,
  idleFallbackDelayMs: IDLE_FALLBACK_DELAY_MS,
  illustrativeHourlyRate: ILLUSTRATIVE_HOURLY_RATE,
  labelElements: toolingTables.controlElements,
  labelStyle: toolingTables.labelStyle,
  landingLoopVisiblePercent: LANDING_LOOP_VISIBLE_PERCENT,
  lessonDescriptionMaxLength: LESSON_DESCRIPTION_MAX_LENGTH,
  lessonFormats: LESSON_FORMATS,
  lessonKeyMomentsMaxItems: LESSON_KEY_MOMENTS_MAX_ITEMS,
  lessonPlaybackStaleHours: LESSON_PLAYBACK_STALE_MS / MILLISECONDS_PER_HOUR,
  lessonProgressSaveSeconds: LESSON_PROGRESS_SAVE_INTERVAL_MS / MILLISECONDS_PER_SECOND,
  licenseActivationsStaleMinutes: LICENSE_ACTIVATIONS_STALE_MS / MILLISECONDS_PER_MINUTE,
  licenseActivationsTimeoutSeconds: LICENSE_ACTIVATIONS_TIMEOUT_SECONDS,
  licenseKeyPollSeconds: LICENSE_POLL_MS.KEY / MILLISECONDS_PER_SECOND,
  licenseKeyWaitSeconds: LICENSE_KEY_WAIT_MS / MILLISECONDS_PER_SECOND,
  licenseSetupPollSeconds: LICENSE_POLL_MS.SETUP / MILLISECONDS_PER_SECOND,
  licenseWithdrawalConsentField: LICENSE_CHECKOUT_FIELD.WITHDRAWAL_CONSENT,
  lintExceptionCount: toolingTables.lintExceptions.filter(({ criterion }) =>
    toolingTables.lintExceptionCriteria.some((included) => included === criterion),
  ).length,
  liveSiteCheckPaths: [...new Set(LIVE_SITE_CHECKS.filter(({ status }) => status === undefined).map(({ path }) => path))],
  liveSiteCheckRetries: LIVE_SITE_CHECK_RETRY_DELAYS_MS.length,
  liveSiteCheckRetrySeconds: LIVE_SITE_CHECK_RETRY_DELAY_MS / MILLISECONDS_PER_SECOND,
  liveSiteMissingFilePaths: LIVE_SITE_CHECKS.filter(({ status }) => status !== undefined).map(({ path }) => path),
  localHosts: LOCAL_HOSTS,
  localServerHost: new URL(LOCAL_SERVER_ORIGIN).host,
  localServerOrigin: LOCAL_SERVER_ORIGIN,
  localizedListItemMaxLength: LOCALIZED_LIST_ITEM_MAX_LENGTH,
  localizedListMaxItems: LOCALIZED_LIST_MAX_ITEMS,
  localizedTextMaxLength: LOCALIZED_TEXT_MAX_LENGTH,
  manifestIconSizes: SITE_ICONS.MANIFEST.map(({ SIZE }) => String(SIZE)),
  missingFileRecoveryRetries: MISSING_FILE_RECOVERY_RETRIES,
  missingFileRecoverySeconds: MISSING_FILE_RECOVERY_RETRY_DELAY_MS / MILLISECONDS_PER_SECOND,
  modules: moduleTables.modules.map(([module]) => module),
  nameMaxLength: NAME_MAX_LENGTH,
  navigationPendingMinMs: NAVIGATION_PENDING_MIN_MS,
  navigationPendingMs: NAVIGATION_PENDING_MS,
  navigationPreloadDelayMs: NAVIGATION_PRELOAD_DELAY_MS,
  navigationProgressDelayMs: NAVIGATION_PROGRESS_DELAY_MS,
  newsletterBatchSize: RESEND_BATCH_LIMIT,
  newsletterBatchesPerStep: NEWSLETTER_ISSUE_BATCHES_PER_STEP,
  newsletterBodyMaxLength: NEWSLETTER_ISSUE_BODY_MAX_LENGTH,
  newsletterConfirmationHours: CONFIRMATION_WINDOW_IN_HOURS,
  newsletterLeaseSeconds: NEWSLETTER_ISSUE_LEASE_SECONDS,
  newsletterRateLimit: NEWSLETTER_ISSUE_RATE_LIMIT.max,
  newsletterSending: NEWSLETTER_SENDING,
  newsletterStepRecipients: NEWSLETTER_ISSUE_BATCHES_PER_STEP * RESEND_BATCH_LIMIT,
  newsletterSubjectMaxLength: NEWSLETTER_ISSUE_SUBJECT_MAX_LENGTH,
  oauthCallbackPath: oauthCallbackPath("<provider>"),
  oauthCallbackPaths: OAUTH_PROVIDERS.map(({ id }) => oauthCallbackPath(id)),
  oauthCallbackUrls: OAUTH_PROVIDERS.map(({ id }) => `https://<host>${oauthCallbackPath(id)}`),
  oauthClientIdVariables: OAUTH_PROVIDERS.map(({ id }) => OAUTH_CLIENTS[id].clientIdVariable),
  oauthProviderIds: OAUTH_PROVIDERS.map(({ id }) => id),
  passwordMaxLength: PASSWORD_MAX_LENGTH,
  passwordMinLength: PASSWORD_MIN_LENGTH,
  plainUseCases: moduleTables.plainUseCases,
  polarWebhookUrl: polarWebhookUrl("<host>"),
  posterSmallWidth: POSTER_SMALL_WIDTH,
  posterWidth: POSTER_WIDTH,
  preloadInteractionEvents: PRELOAD_INTERACTION_EVENTS,
  previewHost: DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW],
  previewPolarWebhookUrl: polarWebhookUrl(DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]),
  productionHost: DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION],
  productionPolarWebhookUrl: polarWebhookUrl(DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]),
  publicUseCases: moduleTables.publicUseCases,
  queryGcTimeMinutes: QUERY_GC_TIME_MS / MILLISECONDS_PER_MINUTE,
  queryStaleTimeMinutes: QUERY_STALE_TIME_MS / MILLISECONDS_PER_MINUTE,
  rateLimitWindowSeconds: RATE_LIMIT_WINDOW_SECONDS,
  reactprojectsAccess: REACTPROJECTS_ACCESS,
  recipientEmailsPerHour: RECIPIENT_EMAILS_PER_HOUR,
  refreshScheduleHours: REFRESH_SCHEDULE_HOURS,
  refundReimbursementDays: REFUND_TERMS.REIMBURSEMENT_DAYS,
  refundWithdrawalDays: REFUND_TERMS.WITHDRAWAL_DAYS,
  requestRenderedRoutes: REQUEST_RENDERED_ROUTES,
  resendCooldownSeconds: RESEND_COOLDOWN_SECONDS,
  revenueOrderStatuses: REVENUE_ORDER_STATUSES,
  routerPreloadStaleTimeMs: ROUTER_PRELOAD_STALE_TIME_MS,
  scaffoldTarget: SCAFFOLD_TARGET,
  searchDescriptionColumns: SEARCH_SNIPPET_COLUMNS.DESCRIPTION,
  searchDescriptionMinColumns: SEARCH_SNIPPET_COLUMNS.MIN_DESCRIPTION,
  searchTitleColumns: SEARCH_SNIPPET_COLUMNS.TITLE,
  searchTitleMinColumns: SEARCH_SNIPPET_COLUMNS.MIN_TITLE,
  secretPlaceholderBrackets: toolingTables.secretPlaceholderBrackets.map(([open, close]) => `${open}…${close}`),
  secretPlaceholderWords: toolingTables.secretPlaceholderWords,
  securityAcknowledgeWorkingDays: SECURITY_RESPONSE_WORKING_DAYS.ACKNOWLEDGE,
  securityAssessWorkingDays: SECURITY_RESPONSE_WORKING_DAYS.ASSESS,
  securityTxtLanguages: SECURITY_TXT_LANGUAGES,
  securityTxtPath: ROUTES.WELL_KNOWN.SECURITY_TXT,
  sensitiveRateLimit: RATE_LIMITS.SENSITIVE.max,
  sessionAbsoluteDays: SESSION_LIFETIME.ABSOLUTE_SECONDS / SECONDS_PER_DAY,
  sessionCookieCacheSeconds: SESSION_COOKIE_CACHE_SECONDS,
  sessionFreshHours: SESSION_LIFETIME.FRESH_SECONDS / SECONDS_PER_HOUR,
  sessionIdleDays: SESSION_LIFETIME.IDLE_SECONDS / SECONDS_PER_DAY,
  sessionRefreshHours: SESSION_LIFETIME.REFRESH_SECONDS / SECONDS_PER_HOUR,
  sessionStaleTimeMinutes: SESSION_STALE_TIME_MS / MILLISECONDS_PER_MINUTE,
  signedDownloadHours: LESSON_ATTACHMENT_DOWNLOAD_TTL_SECONDS / SECONDS_PER_HOUR,
  signedMediaHours: PLAYBACK_TTL_SECONDS / SECONDS_PER_HOUR,
  slugMaxLength: SLUG_MAX_LENGTH,
  socialImageHeight: SOCIAL_IMAGE.HEIGHT,
  socialImageWidth: SOCIAL_IMAGE.WIDTH,
  socialSignInPath: SOCIAL_SIGN_IN_PATH,
  starCountFetchTimeoutSeconds: STAR_COUNT_FETCH_TIMEOUT_MS / MILLISECONDS_PER_SECOND,
  storyboardIntervalSeconds: STORYBOARD_MIN_INTERVAL_SECONDS,
  storyboardMaxTiles: STORYBOARD_MAX_FRAMES,
  supportedLocales: I18N.SUPPORTED_LOCALES,
  systemDirectories: toolingTables.systemDirectories,
  teamSeatsAccess: TEAM_SEATS_ACCESS,
  testServerFirstPort: String(TEST_SERVER_PORTS.FIRST),
  testServerLastPort: String(TEST_SERVER_PORTS.LAST),
  tokenRateLimit: RATE_LIMITS.TOKEN.max,
  twoFactorCodeLength: TWO_FACTOR_CODE_LENGTH,
  uncheckedStatements: Object.entries(APP_STATEMENTS).flatMap(([resource, actions]) =>
    actions
      .filter((action) => !moduleTables.checkedPermissions.some((permission) => permission === `${resource}.${action}`))
      .map((action) => `${resource}: ["${action}"]`),
  ),
  valueElement: toolingTables.valueElement,
  verificationPollSeconds: VERIFICATION_POLL_MS / MILLISECONDS_PER_SECOND,
  videoKeyframeSeconds: KEYFRAME_SECONDS,
  videoLibraryPageSize: VIDEO_LIBRARY_PAGE_SIZE,
  videoLowerRenditions: LOWER_RENDITION_HEIGHTS.map((height) => renditionName(height)),
  videoQualityCrf: VIDEO_QUALITY_CRF,
  videoSegmentSeconds: SEGMENT_SECONDS,
  videoTopRendition: renditionName(MAX_RENDITION_HEIGHT),
  videoUploadConcurrency: VIDEO_UPLOAD_CONCURRENCY,
  videoUploadFileTypes: VIDEO_UPLOAD_EXTENSIONS,
  videoUploadMaxGigabytes: VIDEO_UPLOAD_MAX_GIGABYTES,
  videoUploadPartAttempts: VIDEO_UPLOAD_PART_ATTEMPTS,
  videoUploadPartMegabytes: VIDEO_UPLOAD_PART_MEGABYTES,
  videoUploadPollSeconds: VIDEO_UPLOAD_POLL_MS / MILLISECONDS_PER_SECOND,
  videoUploadsPerMinute: VIDEO_UPLOADS_PER_MINUTE,
  vitestProjects: coverageScope.projects,
} satisfies Record<string, Value>

const TABLES = {
  adminStatements: Object.entries(adminAc.statements),
  appStatements: Object.entries(APP_STATEMENTS),
  cliApiEndpoints: cliApiTables.endpoints,
  cliApiErrors: cliApiTables.errors,
  cliBundleBuckets: cliApiTables.bundleBuckets,
  cliCredentialDirectories: [
    [PLATFORM.LINUX, CREDENTIALS_STORE.DIRECTORY.LINUX],
    [PLATFORM.MACOS, CREDENTIALS_STORE.DIRECTORY.MACOS],
    [PLATFORM.WINDOWS, CREDENTIALS_STORE.DIRECTORY.WINDOWS],
  ],
  cliRunners: PACKAGE_MANAGERS.map(({ exec, id }) => [id, `${exec} ${CLI_PACKAGE_SPEC} ${CLI_COMMAND.ACTIVATE}`] as const),
  commitTypes: Object.entries(commitEmojis),
  formsOfAddress: I18N.SUPPORTED_LOCALES.filter((locale) => locale !== I18N.DEFAULT_LOCALE).map((locale) => {
    const { clauseOpeners, form, never, neverEndingSentence, neverInsideSentence, neverStartingClause } =
      toolingTables.formsOfAddress[locale]

    return [locale, form, never, neverInsideSentence, neverEndingSentence, neverStartingClause, clauseOpeners] as const
  }),
  lintExceptions: lintExceptionRows,
  moduleUseCases: moduleTables.modules,
  movedPages: MOVED_PAGES.map(({ from, hash, to }) => [from, hash === undefined ? to : `${to}#${hash}`] as const),
  noBreakSpaces: I18N.SUPPORTED_LOCALES.map((locale) => {
    const { after, before } = toolingTables.noBreakSpaces[locale]

    return [locale, before, after] as const
  }),
  permissionChecks: moduleTables.permissions,
  seededAccounts,
  sentenceEndings: toolingTables.sentenceEndings.map(
    ({ endings, locales }) =>
      [
        I18N.SUPPORTED_LOCALES.filter((locale) => locales.some((included) => included === locale)),
        endings.statement,
        endings.question,
        endings.exclamation,
      ] as const,
  ),
  skillSources: toolingTables.skillSources,
  sonarTypeAwareRules,
  tierFeatures: LICENSE_TIERS.flatMap((tier) => tierFeatureRows(tier)),
  versionConnectors: I18N.SUPPORTED_LOCALES.map((locale) => [locale, toolingTables.versionConnectors[locale]] as const),
  workerBindings: workerTables.bindings,
  workerVariables: workerTables.variables,
} satisfies Record<string, readonly Row[]>

const flowRows =
  <TRow extends Row>(rows: (tables: FlowTables) => readonly TRow[]) =>
  async (): Promise<readonly TRow[]> => {
    const { flowTables } = await import("~/.source/repository-facts/flows")

    return rows(flowTables)
  }

const glossaryRows = (table: keyof GlossaryTables) => async (): Promise<readonly Row[]> => {
  const { glossaryTables } = await import("~/.source/repository-facts/glossary")

  return glossaryTables[table]
}

const LAZY_TABLES = {
  coveredFlowTable: flowRows(({ covered }) =>
    covered.map(
      ([id, feature, outcome, tests]) => [flowFeature(feature), id, { text: outcome }, { text: tests.join(LINE_SEPARATOR) }] as const,
    ),
  ),
  flowFeatureTable: flowRows(({ features }) =>
    features.map(([feature, flows, covered, missing, toBuild]) => [flowFeature(feature), flows, covered, missing, toBuild] as const),
  ),
  germanNames: glossaryRows("germanNames"),
  germanPhrases: glossaryRows("germanPhrases"),
  germanTerms: glossaryRows("germanTerms"),
  missingFlowGaps: flowRows(({ missing }) =>
    missing.map(([, feature, outcome, reason]) => [flowFeature(feature), { text: outcome }, { text: reason }] as const),
  ),
  missingFlowTable: flowRows(({ missing }) =>
    missing.map(
      ([id, feature, outcome, reason, tests]) =>
        [flowFeature(feature), id, { text: outcome }, { text: reason }, { text: tests.join(LINE_SEPARATOR) }] as const,
    ),
  ),
  polishNames: glossaryRows("polishNames"),
  polishPhrases: glossaryRows("polishPhrases"),
  polishTerms: glossaryRows("polishTerms"),
  toBuildFlowGaps: flowRows(({ toBuild }) =>
    toBuild.map(([, feature, outcome, reason]) => [flowFeature(feature), { text: outcome }, { text: reason }] as const),
  ),
  toBuildFlowTable: flowRows(({ toBuild }) =>
    toBuild.map(([id, feature, outcome, reason]) => [flowFeature(feature), id, { text: outcome }, { text: reason }] as const),
  ),
} satisfies Record<string, () => Promise<readonly Row[]>>

const LAZY_FACTS = {
  polishContextTerms: async (): Promise<Value> => {
    const { polishContextTerms } = await import("~/.source/repository-facts/glossary")

    return polishContextTerms
  },
} satisfies Record<string, () => Promise<Value>>

type TableName = keyof typeof TABLES | keyof typeof LAZY_TABLES

type FactName = keyof typeof FACTS | keyof typeof LAZY_FACTS

const loadedFacts = new Map<string, Promise<Value>>()

const loadedTables = new Map<string, Promise<readonly Row[]>>()

const loadOnce = <TValue,>({
  cache,
  load,
  name,
}: {
  cache: Map<string, Promise<TValue>>
  load: () => Promise<TValue>
  name: string
}): Promise<TValue> => {
  const pending = cache.get(name) ?? load()
  cache.set(name, pending)

  return pending
}

const isLazyFact = (name: FactName): name is keyof typeof LAZY_FACTS => Object.hasOwn(LAZY_FACTS, name)

const isLazyTable = (name: TableName): name is keyof typeof LAZY_TABLES => Object.hasOwn(LAZY_TABLES, name)

const useFact = (name: FactName): Value =>
  isLazyFact(name) ? use(loadOnce({ cache: loadedFacts, load: LAZY_FACTS[name], name })) : FACTS[name]

const useTableRows = (name: TableName): readonly Row[] =>
  isLazyTable(name) ? use(loadOnce({ cache: loadedTables, load: LAZY_TABLES[name], name })) : TABLES[name]

const UNIT_FORMATS = {
  count: {},
  currency: CURRENCY_FORMAT,
  day: { style: "unit", unit: "day", unitDisplay: "long" },
  hour: { style: "unit", unit: "hour", unitDisplay: "long" },
  millisecond: { style: "unit", unit: "millisecond", unitDisplay: "short" },
  minute: { style: "unit", unit: "minute", unitDisplay: "long" },
  payout: { currency: AFFILIATE_TERMS.PAYOUT_CURRENCY, style: "currency", trailingZeroDisplay: "stripIfInteger" },
  percent: { style: "unit", unit: "percent" },
  second: { style: "unit", unit: "second", unitDisplay: "long" },
} as const satisfies Record<string, Intl.NumberFormatOptions>

interface FactValueProps {
  readonly unit?: keyof typeof UNIT_FORMATS | undefined
  readonly value: Value
}

const FactValue = ({ unit = "count", value }: FactValueProps): JSX.Element => {
  const format = useFormatter()

  if (typeof value === "number") {
    return <span className="whitespace-nowrap">{format.number(value, UNIT_FORMATS[unit])}</span>
  }

  if (typeof value === "string") {
    return <InlineCode>{value}</InlineCode>
  }

  return <>{format.list(value.map((item) => <InlineCode key={item}>{item}</InlineCode>))}</>
}

const CellCode = ({ value }: { readonly value: string }): JSX.Element => (
  <InlineCode className={cn({ "whitespace-nowrap": !value.includes(WORD_SEPARATOR) })}>{value}</InlineCode>
)

const LabelValue = ({ label, values }: Label): JSX.Element => {
  const t = useTranslations()

  return <>{t.rich(label, { ...values, code: (chunks) => <code>{chunks}</code> })}</>
}

const CellValue = ({ value }: { readonly value: Cell }): JSX.Element => {
  const format = useFormatter()

  if (typeof value === "object" && "label" in value) {
    return <LabelValue {...value} />
  }

  if (typeof value === "object" && "text" in value) {
    return <span className="whitespace-pre-line">{value.text}</span>
  }

  if (typeof value === "number") {
    return <FactValue value={value} />
  }

  if (typeof value === "string") {
    return <CellCode value={value} />
  }

  return <>{format.list(value.map((item) => <CellCode key={item} value={item} />))}</>
}

const groupRows = (rows: readonly Row[]): readonly { readonly heading: Cell; readonly rows: readonly (readonly Cell[])[] }[] => {
  const groups = new Map<string, { readonly heading: Cell; readonly rows: (readonly Cell[])[] }>()

  for (const [heading, ...cells] of rows) {
    const key = JSON.stringify(heading)
    const group = groups.get(key) ?? { heading, rows: [] }
    group.rows.push(cells)
    groups.set(key, group)
  }

  return [...groups.values()]
}

const TableHead = ({ columns }: { readonly columns: readonly string[] }): JSX.Element => (
  <thead>
    <tr>
      {columns.map((column) => (
        <th key={column}>{column}</th>
      ))}
    </tr>
  </thead>
)

const TableBody = ({
  columns,
  rows,
}: {
  readonly columns: readonly string[]
  readonly rows: readonly (readonly Cell[])[]
}): JSX.Element => (
  <tbody>
    {rows.map((row) => (
      <tr key={JSON.stringify(row)}>
        {row.map((value, index) => (
          <td key={columns[index]}>
            <CellValue value={value} />
          </td>
        ))}
      </tr>
    ))}
  </tbody>
)

export const RepositoryFact = ({ name, unit }: { readonly name: FactName; readonly unit?: keyof typeof UNIT_FORMATS }): JSX.Element => (
  <FactValue unit={unit} value={useFact(name)} />
)

export const RepositoryTable = ({
  columns,
  grouped = false,
  name,
}: {
  readonly columns: readonly string[]
  readonly grouped?: boolean
  readonly name: TableName
}): JSX.Element => {
  const rows = useTableRows(name)

  if (grouped) {
    return (
      <>
        {groupRows(rows).map(({ heading, rows: groupedRows }) => (
          <defaultMdxComponents.table key={JSON.stringify(heading)}>
            <caption className="caption-top pb-2 text-left font-medium text-fd-foreground">
              <CellValue value={heading} />
            </caption>
            <TableHead columns={columns} />
            <TableBody columns={columns} rows={groupedRows} />
          </defaultMdxComponents.table>
        ))}
      </>
    )
  }

  return (
    <defaultMdxComponents.table>
      <TableHead columns={columns} />
      <TableBody columns={columns} rows={rows} />
    </defaultMdxComponents.table>
  )
}
