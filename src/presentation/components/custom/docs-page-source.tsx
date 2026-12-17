import type { JSX, ReactNode } from "react"

import { useFormatter, useTranslations } from "use-intl/react"

import type { DocsPage } from "~/src/integrations/fumadocs/fumadocs.indexes"

import { APP_GITHUB_URL } from "~/src/presentation/branding"

const EDIT_URL = `${APP_GITHUB_URL}/edit/main/content/docs/`

export interface DocsPageSourceProps extends Pick<DocsPage, "path"> {
  readonly modified?: DocsPage["modified"] | undefined
}

export const DocsPageSource = ({ modified, path }: DocsPageSourceProps): JSX.Element => {
  const t = useTranslations("fumadocs")
  const format = useFormatter()

  return (
    <p className="mt-12 flex flex-wrap gap-x-6 gap-y-2 text-sm text-fd-muted-foreground [&_a]:underline [&_a]:decoration-fd-muted-foreground/40 [&_a]:underline-offset-4 [&_a]:transition-colors [&_a]:hover:text-fd-foreground [&_a]:hover:decoration-current [&_a]:motion-reduce:transition-none">
      {modified !== undefined && (
        <span>
          {t.rich("page.updated", {
            date: format.dateTime(new Date(modified), "calendarDate", { month: "long" }),

            time: (chunks: ReactNode) => (
              <time className="tabular-nums" dateTime={modified}>
                {chunks}
              </time>
            ),
          })}
        </span>
      )}
      <a href={`${EDIT_URL}${path}`}>{t("page.edit")}</a>
    </p>
  )
}
