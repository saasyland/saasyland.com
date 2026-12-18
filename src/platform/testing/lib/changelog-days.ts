import { join } from "node:path"

import { CHANGELOG_DIRECTORY } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { MILLISECONDS_PER_DAY } from "~/src/modules/_core/constants/time"

import { CHANGELOG_DAYS_PER_PAGE } from "~/src/data/changelog"

const FIRST_PULL_REQUEST = 101
const FIRST_COMMIT_AT = "2026-12-01T12:00:00Z"
const CHANGELOG_ENTRY = "- An entry\n"

export const CHANGELOG_DAYS = Array.from({ length: CHANGELOG_DAYS_PER_PAGE + 1 }, (_, day) => ({
  committedAt: new Date(Date.parse(FIRST_COMMIT_AT) + day * MILLISECONDS_PER_DAY).toISOString(),
  key: String(FIRST_PULL_REQUEST + day),
}))

export const changelogFiles = (): Record<string, string> =>
  Object.fromEntries(CHANGELOG_DAYS.map(({ key }) => [join(CHANGELOG_DIRECTORY, `${key}.${I18N.DEFAULT_LOCALE}.mdx`), CHANGELOG_ENTRY]))
