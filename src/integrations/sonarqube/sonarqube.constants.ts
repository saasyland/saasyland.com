import { APP_GITHUB_OWNER, APP_GITHUB_REPO } from "~/src/presentation/branding"

export const SONARQUBE_API_URL = "https://sonarcloud.io/api"

export const SONARQUBE_PROJECT_KEY = `${APP_GITHUB_OWNER}_${APP_GITHUB_REPO}`

export const SONARQUBE_PAGE_SIZE = 500

export const SONARQUBE_OPEN_ISSUES = "OPEN,CONFIRMED"

export const SONARQUBE_OPEN_HOTSPOTS = "TO_REVIEW"

export const SONARQUBE_FAILED_GATE = "ERROR"

export const SONARQUBE_WAIT = { ATTEMPTS: 40, INTERVAL_MS: 15_000 } as const
