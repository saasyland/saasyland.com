import { RULE_TYPE } from "~/src/platform/commit-checks"

import { GITHUB_CHECK_CONCLUSION } from "~/src/integrations/github/github.constants"

export const REQUIRED_CHECK = {
  E2E: "Build and E2E / Build and E2E (chromium)",
  UPLOAD: "Worker upload / Upload preview",
  VERIFY: "Format, lint, types, i18n, tests",
} as const

export const REQUIRED_CHECKS = [REQUIRED_CHECK.VERIFY, REQUIRED_CHECK.E2E, REQUIRED_CHECK.UPLOAD]

export const BRANCH_RULES = [
  { type: "deletion" },
  { parameters: { merge_method: "SQUASH" }, type: "merge_queue" },
  {
    parameters: {
      required_status_checks: REQUIRED_CHECKS.map((context) => ({ context, integration_id: 15_368 })),
      strict_required_status_checks_policy: false,
    },
    type: RULE_TYPE.REQUIRED_STATUS_CHECKS,
  },
]

export const PASSED_CHECK_RUNS = REQUIRED_CHECKS.map((name) => ({ conclusion: GITHUB_CHECK_CONCLUSION.SUCCESS, name }))
