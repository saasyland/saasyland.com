import { APP_GITHUB_OWNER, APP_GITHUB_REPO } from "../../presentation/branding/index.ts"

export const GITHUB_API_ORIGIN = "https://api.github.com"
export const GITHUB_API_VERSION = "2022-11-28"

export const GITHUB_API_HEADERS = {
  accept: "application/vnd.github+json",
  "user-agent": APP_GITHUB_REPO,
  "x-github-api-version": GITHUB_API_VERSION,
} as const

export const GITHUB_CHECK_CONCLUSION = {
  ACTION_REQUIRED: "action_required",
  CANCELLED: "cancelled",
  FAILURE: "failure",
  NEUTRAL: "neutral",
  SKIPPED: "skipped",
  STALE: "stale",
  SUCCESS: "success",
  TIMED_OUT: "timed_out",
} as const

export const GITHUB_CHECK_CONCLUSIONS = Object.values(GITHUB_CHECK_CONCLUSION)
export const GITHUB_CHECK_RUNS_PAGE_SIZE = 100
export const GITHUB_FILE_MODE = "100644"
export const GITHUB_HUMAN_REVIEW_LABEL = "human-review-approved"

export const GITHUB_JWT = {
  ALGORITHM: "RS256",
  BACKDATE_SECONDS: 60,
  LIFETIME_SECONDS: 540,
} as const

export const GITHUB_MAIN_BRANCH = "main"
export const GITHUB_MERGE_GROUP_REF = /^refs\/heads\/gh-readonly-queue\/main\/pr-(?<number>[1-9]\d*)-[\da-f]+$/u
export const GITHUB_ORIGIN = "https://github.com"

export const GITHUB_PASSING_CONCLUSIONS: readonly string[] = [
  GITHUB_CHECK_CONCLUSION.NEUTRAL,
  GITHUB_CHECK_CONCLUSION.SKIPPED,
  GITHUB_CHECK_CONCLUSION.SUCCESS,
]

export const GITHUB_PULL_REQUEST_REF = /^refs\/pull\/(?<number>[1-9]\d*)\/merge$/u

export const GITHUB_PULL_REQUEST_STATE = {
  CLOSED: "closed",
  OPEN: "open",
} as const

export const GITHUB_PULL_REQUEST_STATES = Object.values(GITHUB_PULL_REQUEST_STATE)
export const GITHUB_RAW_CONTENT_TYPE = "application/vnd.github.raw+json"
export const GITHUB_REPOSITORY = { NAME: APP_GITHUB_REPO, OWNER: APP_GITHUB_OWNER } as const
export const GITHUB_REPOSITORY_API_URL = `${GITHUB_API_ORIGIN}/repos/${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}`
export const GITHUB_REQUEST_TIMEOUT_MS = 10_000
export const GITHUB_SIGNING_ALGORITHM = { hash: "SHA-256", name: "RSASSA-PKCS1-v1_5" } as const
export const GITHUB_STARS_CACHE_KEY = `github:${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}:stars`
export const GITHUB_TOKEN_CACHE_KEY = `github-app:${GITHUB_REPOSITORY.OWNER}/${GITHUB_REPOSITORY.NAME}:installation-token`
export const GITHUB_TOKEN_REFRESH_MARGIN_MS = 300_000
export const NUMERIC_ID = /^\d+$/u
export const PEM_ARMOR = /-----(?:BEGIN|END) PRIVATE KEY-----|\s/gu
export const PKCS1_ARMOR = "RSA PRIVATE KEY"

export const POST_PUBLISH = {
  CONFLICT: "conflict",
  INCOMPLETE: "incomplete",
  PUBLISHED: "published",
  UNCONFIGURED: "unconfigured",
} as const

export const POST_PUBLISH_STEP = {
  DONE: "done",
  FAILED: "failed",
  RUNNING: "running",
  WAITING: "waiting",
} as const

export type PostPublishStep = (typeof POST_PUBLISH_STEP)[keyof typeof POST_PUBLISH_STEP]

export const POST_SAVE = {
  CONFLICT: "conflict",
  INVALID: "invalid",
  SAVED: "saved",
  UNCONFIGURED: "unconfigured",
} as const

export const RELEASE_TAG = /^(?<firstTag>v(?<year>\d{4})\.(?<month>\d{2})\.(?<day>\d{2}))(?:\.(?<sequence>\d+))?$/u
