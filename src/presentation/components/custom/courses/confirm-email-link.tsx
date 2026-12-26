import type { JSX } from "react"

import { useLocation } from "@tanstack/react-router"
import { MailWarning } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { CtaLink } from "~/src/presentation/components/custom/navigation/cta-link"

import { ROUTES } from "~/src/routes"

export const ConfirmEmailLink = (): JSX.Element => {
  const t = useTranslations("pages.courses.lesson.locked.confirm")
  const redirect = useLocation({ select: (location) => location.publicHref })

  return (
    <CtaLink variant="primary" search={{ redirect }} to={ROUTES.AUTH.VERIFY_EMAIL}>
      <MailWarning aria-hidden className="size-3.5" strokeWidth={2.25} />
      {t("title")}
    </CtaLink>
  )
}
