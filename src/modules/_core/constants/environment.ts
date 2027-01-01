import { APP_DOMAIN, APP_PREVIEW_DOMAIN, APP_SLUG, APP_WORKERS_DEV_DOMAIN } from "../../../presentation/branding/index.ts"
import { LOCAL_SERVER } from "./local-server.ts"

const NAME = {
  DEVELOPMENT: "development",
  PREVIEW: "preview",
  PRODUCTION: "production",
  TEST: "test",
} as const

export const ENVIRONMENT = {
  DEPLOYED_HOSTS: {
    [NAME.PREVIEW]: APP_PREVIEW_DOMAIN,
    [NAME.PRODUCTION]: APP_DOMAIN,
  },
  NAME,
  PREVIEW: {
    ALIAS_HOST_PATTERN: `pr-*-${APP_SLUG}-preview.${APP_WORKERS_DEV_DOMAIN}`,
    WORKER: `${APP_SLUG}-preview`,
  },
  SITE_ORIGINS: {
    [NAME.DEVELOPMENT]: LOCAL_SERVER.DEV_ORIGIN,
    [NAME.PREVIEW]: `https://${APP_PREVIEW_DOMAIN}`,
    [NAME.PRODUCTION]: `https://${APP_DOMAIN}`,
    [NAME.TEST]: LOCAL_SERVER.ORIGIN,
  },
} as const
