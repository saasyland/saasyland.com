import { join } from "node:path"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME } from "~/src/modules/_core/constants/time"

const FIRST_PULL_REQUEST = 101
const FIRST_COMMIT_AT = "2026-12-01T12:00:00Z"
const CHANGELOG_ENTRY = "- An entry\n"

export const changelogDays = (): { readonly committedAt: string; readonly key: string }[] =>
  Array.from({ length: FUMADOCS.CHANGELOG.DAYS_PER_PAGE + 1 }, (_, day) => ({
    committedAt: new Date(Date.parse(FIRST_COMMIT_AT) + day * TIME.MILLISECONDS_PER_DAY).toISOString(),
    key: String(FIRST_PULL_REQUEST + day),
  }))

export const changelogFiles = (): Record<string, string> =>
  Object.fromEntries(
    changelogDays().map(({ key }) => [join(FUMADOCS.CHANGELOG.DIRECTORY, `${key}.${I18N.DEFAULT_LOCALE}.mdx`), CHANGELOG_ENTRY]),
  )
