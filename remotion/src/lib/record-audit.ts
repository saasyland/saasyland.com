import type { LandingVideos } from "../../../src/modules/_core/types/landing-videos"
import { I18N } from "../../../src/integrations/use-intl/i18n.constants"

const LOCALES_PATH = "src/integrations/use-intl/i18n.constants.ts"
const LISTED_LOCALES = 3

const listedLocales = I18N.SUPPORTED_LOCALES.slice(0, LISTED_LOCALES)
  .map((locale) => JSON.stringify(locale))
  .join(", ")

export const auditsOf = (values: LandingVideos["values"]) =>
  [
    { id: "coverage", line: `"lines": { "pct": ${String(values.coverageThreshold)} }`, path: values.coverageSummaryPath },
    { id: "gate", line: `run: ${values.coverageCommand}`, path: values.ciWorkflowPath },
    { id: "locales", line: `${listedLocales}, …`, path: LOCALES_PATH },
  ] as const
