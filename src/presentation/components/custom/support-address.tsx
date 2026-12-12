import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { cn } from "~/src/lib/cn"

import { CopyButton } from "~/src/presentation/components/custom/copy-button"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

export const SupportAddress = ({ className }: { readonly className?: string }): JSX.Element => {
  const t = useTranslations("components.custom.support-address")

  return (
    <p className={cn("flex min-w-0 items-center gap-1 text-spec text-muted-foreground", className)}>
      <span className="wrap-anywhere select-all">{CONTACT_EMAIL}</span>
      <CopyButton copiedLabel={t("copied")} copyLabel={t("copy")} value={CONTACT_EMAIL} />
    </p>
  )
}
