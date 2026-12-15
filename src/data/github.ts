import { APP_GITHUB_OWNER, APP_GITHUB_REPO } from "../presentation/branding/index.ts"

export const GITHUB_API_ORIGIN = "https://api.github.com"

export const GITHUB_API_VERSION = "2022-11-28"

export const GITHUB_API_HEADERS = {
  accept: "application/vnd.github+json",
  "user-agent": APP_GITHUB_REPO,
  "x-github-api-version": GITHUB_API_VERSION,
} as const

export const GITHUB_REPOSITORY_API_URL = `${GITHUB_API_ORIGIN}/repos/${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}`

export const GITHUB_MAIN_BRANCH = "main"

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
