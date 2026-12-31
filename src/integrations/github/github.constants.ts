import { APP_GITHUB_OWNER, APP_GITHUB_REPO } from "../../presentation/branding/index.ts"

const CHECK_CONCLUSION = {
  ACTION_REQUIRED: "action_required",
  CANCELLED: "cancelled",
  FAILURE: "failure",
  NEUTRAL: "neutral",
  SKIPPED: "skipped",
  STALE: "stale",
  SUCCESS: "success",
  TIMED_OUT: "timed_out",
} as const

export const GITHUB = {
  ADVISORY: { ECOSYSTEM: "npm", TYPE: "reviewed" },
  API: {
    HEADERS: {
      accept: "application/vnd.github+json",
      "user-agent": APP_GITHUB_REPO,
      "x-github-api-version": "2022-11-28",
    },
    ORIGIN: "https://api.github.com",
    REPOSITORY_PATH: `/repos/${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}`,
  },
  CHECK: {
    CONCLUSION: CHECK_CONCLUSION,
    PASSING_CONCLUSIONS: [CHECK_CONCLUSION.NEUTRAL, CHECK_CONCLUSION.SKIPPED, CHECK_CONCLUSION.SUCCESS],
    RUNS_PAGE_SIZE: 100,
  },
  FILE_MODE: "100644",
  HUMAN_REVIEW_LABEL: "human-review-approved",
  JWT: {
    ALGORITHM: "RS256",
    BACKDATE_SECONDS: 60,
    LIFETIME_SECONDS: 540,
  },
  MAIN_BRANCH: "main",
  MERGE_GROUP_REF: /^refs\/heads\/gh-readonly-queue\/main\/pr-(?<number>[1-9]\d*)-[\da-f]+$/u,
  NUMERIC_ID: /^\d+$/u,
  ORIGIN: "https://github.com",
  PEM_ARMOR: /-----(?:BEGIN|END) PRIVATE KEY-----|\s/gu,
  PKCS1_ARMOR: "RSA PRIVATE KEY",
  POST_PUBLISH: {
    CONFLICT: "conflict",
    INCOMPLETE: "incomplete",
    PUBLISHED: "published",
    UNCONFIGURED: "unconfigured",
  },
  POST_PUBLISH_STEP: {
    DONE: "done",
    FAILED: "failed",
    RUNNING: "running",
    WAITING: "waiting",
  },
  POST_SAVE: {
    CONFLICT: "conflict",
    INVALID: "invalid",
    SAVED: "saved",
    UNCONFIGURED: "unconfigured",
  },
  PULL_REQUEST: {
    REF: /^refs\/pull\/(?<number>[1-9]\d*)\/merge$/u,
    STATE: { CLOSED: "closed", OPEN: "open" },
  },
  RAW_CONTENT_TYPE: "application/vnd.github.raw+json",
  RELEASE_TAG: /^(?<firstTag>v(?<year>\d{4})\.(?<month>\d{2})\.(?<day>\d{2}))(?:\.(?<sequence>\d+))?$/u,
  REPOSITORY: { NAME: APP_GITHUB_REPO, OWNER: APP_GITHUB_OWNER },
  REQUEST_TIMEOUT_MS: 10_000,
  RULE_TYPE: { REQUIRED_STATUS_CHECKS: "required_status_checks" },
  SIGNING_ALGORITHM: { hash: "SHA-256", name: "RSASSA-PKCS1-v1_5" },
  TOKEN: {
    CACHE_KEY: `github-app:${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}:installation-token`,
    REFRESH_MARGIN_MS: 300_000,
  },
  WORKFLOW_EVENT: { MANUAL: "workflow_dispatch", SCHEDULE: "schedule" },
} as const
