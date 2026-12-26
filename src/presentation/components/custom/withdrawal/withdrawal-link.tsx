import type { ComponentProps, JSX } from "react"

import { Link } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { ROUTES } from "~/src/routes"

export const WithdrawalLink = ({ className, ...props }: ComponentProps<"footer">): JSX.Element => {
  const t = useTranslations("navigation.license.footer")

  return (
    <footer className={cn("text-spec text-muted-foreground", className)} {...props}>
      <Link
        className="inline-block rounded-sm py-1.5 transition-colors duration-200 ease-exp hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        to={ROUTES.WITHDRAWAL}
      >
        {t("withdrawal")}
      </Link>
    </footer>
  )
}
