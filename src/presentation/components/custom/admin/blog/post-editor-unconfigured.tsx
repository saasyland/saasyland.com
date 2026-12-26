import type { JSX } from "react"

import { BookOpen } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AnchorButton } from "~/src/presentation/components/shadcn/button/anchor-button"

import { ROUTES } from "~/src/routes"

export const PostEditorUnconfigured = (): JSX.Element => {
  const t = useTranslations("pages.admin.blog.editor.unconfigured")

  return (
    <output className="flex flex-col items-start gap-3 rounded-lg border border-amber-500/25 bg-amber-500/10 p-4 text-sm">
      <span className="font-medium text-foreground">{t("title")}</span>
      <span className="text-muted-foreground">{t("description")}</span>
      <AnchorButton className="h-9 gap-2" href={ROUTES.DOCS.INTEGRATIONS.GITHUB_APP} size="sm" variant="outline">
        <BookOpen aria-hidden className="size-4" />
        {t("docs")}
      </AnchorButton>
    </output>
  )
}
