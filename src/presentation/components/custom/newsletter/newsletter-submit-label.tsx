import type { JSX } from "react"

import { ArrowRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { Spinner } from "~/src/presentation/components/shadcn/spinner"

export const NewsletterSubmitLabel = ({ isPending }: { readonly isPending: boolean }): JSX.Element => {
  const t = useTranslations("components.custom.newsletter-form")

  if (isPending) {
    return (
      <>
        <Spinner />
        {t("submitting")}
      </>
    )
  }

  return (
    <>
      {t("button")}
      <ArrowRight
        aria-hidden
        className="size-4 transition-transform duration-200 ease-exp group-hover/cta:translate-x-0.5"
        strokeWidth={1.5}
      />
    </>
  )
}
