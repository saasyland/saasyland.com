import { useTranslations } from "use-intl/react"

export function Header() {
  const t = useTranslations()

  return (
    <div className="flex h-21 shrink-0 items-center justify-between border-b border-hairline px-7 text-muted-foreground">
      <div className="flex items-center gap-2.5 text-[16px]">
        <span>{t("pages.admin.components.breadcrumbs.home")}</span>
        <span className="opacity-40">/</span>
        <span className="font-medium text-foreground">{t("landing-videos.page-designer.crumb")}</span>
      </div>
      <div className="flex h-9.5 items-center gap-2.5 rounded-[9px] border border-hairline px-3 text-[15px]">
        {t("components.custom.command-palette.admin.title")}
        <span className="font-mono text-[13px] opacity-70">⌘K</span>
      </div>
    </div>
  )
}
