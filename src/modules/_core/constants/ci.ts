import { APP_SLUG } from "~/src/presentation/branding"

export const CI = {
  JOURNEY: {
    ALL_CHECKS: "Journey (all)",
    SUMMARY_TITLE: "## Journey on preview",
  },
  PREVIEW_LINK: {
    END: `<!-- /${APP_SLUG}:preview -->`,
    NOT_CONFIGURED: "Previews are not configured: this repository has no Cloudflare credentials.",
    START: `<!-- ${APP_SLUG}:preview -->`,
  },
  PULL_REQUEST_ACTION: { LABELED: "labeled", SYNCHRONIZE: "synchronize" },
  REFERENCE_KIND: { ISSUE: "issue", PULL_REQUEST: "pull-request", UNREADABLE: "unreadable" },
} as const
