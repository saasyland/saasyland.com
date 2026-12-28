import type { JSX } from "react"

import { ArrowUpRight } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useSiteNavigation } from "~/src/hooks/site/use-site-navigation"

import { closeMobileMenu } from "~/src/lib/navigation/mobile-menu"

import { SiteEntryLink } from "~/src/presentation/components/custom/navigation/site-entry-link"

export const MobileMenuLinks = (): JSX.Element => {
  const t = useTranslations("components.custom.navigation")
  const { header } = useSiteNavigation()

  return (
    <nav aria-label={t("ariaLabel")}>
      <ul className="divide-y divide-border">
        {header.map((entry) => (
          <li key={entry.label}>
            <SiteEntryLink
              className="group flex items-center justify-between gap-6 py-4 text-lead font-medium tracking-tight text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground"
              entry={entry}
              onClick={closeMobileMenu}
            >
              <ArrowUpRight
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-px group-hover:-translate-y-px"
                strokeWidth={1.5}
              />
            </SiteEntryLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
