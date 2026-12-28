import { type JSX, useId } from "react"

import { ArrowUpRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import type { License } from "~/src/modules/license/license.types"

export const UpgradeUnavailable = ({ tier }: { readonly tier: License["select"]["tier"] }): JSX.Element => {
  const tTier = useTranslations("components.custom.pricing")
  const t = useTranslations("pages.license.upgrade")
  const headingId = useId()

  return (
    <section aria-labelledby={headingId} className="rounded-lg border border-border bg-card p-6 md:p-8">
      <h2 className="flex items-center gap-2 text-title text-balance text-foreground" id={headingId}>
        <ArrowUpRight aria-hidden className="size-5 shrink-0 text-ring" strokeWidth={2} />
        {t("title", { tier: tTier(`tiers.${tier}.name`) })}
      </h2>
      <output className="mt-2 block max-w-[60ch] text-body-sm text-pretty text-muted-foreground">{t("unavailable")}</output>
    </section>
  )
}
