import { useTranslations } from "use-intl/react"

export function PreviewBadge() {
  const t = useTranslations("components.custom.lesson-meta.access")

  return (
    <span className="ml-2.5 rounded-[3px] border border-ring/45 bg-ring/16 px-1.5 py-0.5 font-mono text-[9px] tracking-[0.09em] text-ring uppercase">
      {t("preview")}
    </span>
  )
}
