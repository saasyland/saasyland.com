import type { JSX } from "react"

import { ArrowUpRight, Globe, X } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useSectionLink } from "~/src/hooks/use-section-link"
import { useSiteNavigation } from "~/src/hooks/use-site-navigation"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { cn } from "~/src/lib/cn"
import { closeMobileMenu } from "~/src/lib/mobile-menu"

import { ctaVariants } from "~/src/presentation/components/custom/cta-link"
import { LocaleSelect } from "~/src/presentation/components/custom/locale/locale-select"
import { HomeLink } from "~/src/presentation/components/custom/navigation/home-link"
import { MobileMenuButton } from "~/src/presentation/components/custom/navigation/mobile-menu-button"
import { MobileMenuPanel } from "~/src/presentation/components/custom/navigation/mobile-menu-panel"
import { SiteEntryLabel } from "~/src/presentation/components/custom/navigation/site-entry-label"
import { SiteEntryLink } from "~/src/presentation/components/custom/navigation/site-entry-link"

import { ROUTES } from "~/src/routes"

export const MobileMenu = (): JSX.Element => {
  const t = useTranslations("components.custom.navigation")
  const { header } = useSiteNavigation()
  const startBuilding = useSectionLink({ hash: MARKETING_SECTION_IDS.PRICING, onClick: closeMobileMenu, to: ROUTES.HOME })

  return (
    <MobileMenuPanel>
      <div className="border-b border-border bg-background">
        <div className="mx-auto flex h-header-bar w-full max-w-site items-center justify-between gap-6 px-6 md:px-10">
          <HomeLink onClick={closeMobileMenu} />
          <MobileMenuButton aria-label={t("closeMenu")} autoFocus popoverTargetAction="hide">
            <X aria-hidden className="size-4.5" strokeWidth={1.5} />
          </MobileMenuButton>
        </div>
      </div>
      <div className="min-h-0 flex-1 translate-y-0 overflow-y-auto overscroll-contain bg-background transition-[opacity,translate] duration-300 ease-exp motion-reduce:transition-none starting:-translate-y-2 starting:opacity-0">
        <div className="mx-auto w-full max-w-site px-6 pb-10 md:px-10">
          <nav aria-label={t("ariaLabel")}>
            <ul className="divide-y divide-border">
              {header.map((entry) => (
                <li key={entry.label}>
                  <SiteEntryLink
                    className="group flex items-center justify-between gap-6 py-4 text-lead font-medium tracking-tight text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground"
                    entry={entry}
                    onClick={closeMobileMenu}
                  >
                    <SiteEntryLabel entry={entry} />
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
          <a {...startBuilding} className={cn("mt-6 w-full", ctaVariants({ variant: "primary" }))}>
            {t("getStarted")}
          </a>
          <div className="mt-6 flex items-center gap-3">
            <Globe aria-hidden className="size-4 shrink-0 text-muted-foreground" strokeWidth={1.5} />
            <LocaleSelect />
          </div>
        </div>
      </div>
    </MobileMenuPanel>
  )
}
