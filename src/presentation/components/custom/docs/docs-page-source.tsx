import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { useFormat } from "~/src/hooks/intl/use-format"

import { docsTimeTags } from "~/src/presentation/components/custom/docs/docs-time-tags"

import { APP_GITHUB_URL } from "~/src/presentation/branding"

const EDIT_URL = `${APP_GITHUB_URL}/edit/main/content/docs/`

interface DocsPageSourceProps {
  readonly page: Pick<Fumadocs["docsPage"], "modified" | "path">
}

export const DocsPageSource = ({ page: { modified, path } }: DocsPageSourceProps): JSX.Element => {
  const t = useTranslations("fumadocs")
  const format = useFormat()

  return (
    <p className="mt-12 flex flex-wrap gap-x-6 gap-y-2 text-sm text-fd-muted-foreground [&_a]:underline [&_a]:decoration-fd-muted-foreground/40 [&_a]:underline-offset-4 [&_a]:transition-colors [&_a]:hover:text-fd-foreground [&_a]:hover:decoration-current [&_a]:motion-reduce:transition-none">
      {modified && (
        <span>
          {t.rich("page.updated", {
            date: format.date({ format: I18N.FORMATS.dateTime.calendarDateLong, value: modified }),
            ...docsTimeTags(modified),
          })}
        </span>
      )}
      <a href={`${EDIT_URL}${path}`}>{t("page.edit")}</a>
    </p>
  )
}
