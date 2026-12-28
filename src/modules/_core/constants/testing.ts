import { POLAR } from "~/src/integrations/polar/polar.constants"

import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

export const TESTING = {
  APP_URL: "http://localhost:3000",
  CURRENCY: {
    EURO: "EUR",
    POUND: "GBP",
    YEN: "JPY",
  },
  D1_WAIT: "D1",
  DISPLAYED_KEY_CHARACTERS: 6,
  ENTRY_SCRIPT_PATH: `${STATIC_FILES.PATH_PREFIX.BUILD}index-D6V8qOfL.js`,
  FAILED_TABLE_HEADER: "x-test-failed-table",
  FAILING_TABLE_HEADER: "x-test-failing-table",
  GITHUB_APP_SECRETS: { GITHUB_APP_ID: "1000001", GITHUB_APP_INSTALLATION_ID: "2000002" },
  PARTIAL_CLONE_FILTER: { BLOBS: "blob:none", TREES: "tree:0" },
  POLAR_API_VERSION: "2026-10",
  POLAR_CURRENCY: {
    EURO: "eur",
    POUND: "gbp",
  },
  POLAR_CUSTOMER_PORTAL_PATH: `/${POLAR.ORGANIZATION_SLUG}/portal`,
  SLOW_REQUEST_MS: 2000,
  WAIT_DETAIL_CHARACTERS: 120,
} as const
