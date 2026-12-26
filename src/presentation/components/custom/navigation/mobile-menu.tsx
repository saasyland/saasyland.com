import type { JSX } from "react"

import { Globe, X } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { cn } from "~/src/integrations/tailwindcss/tailwindcss.utils"

import { useSectionLink } from "~/src/hooks/use-section-link"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { closeMobileMenu } from "~/src/lib/navigation/mobile-menu"

import { LocaleSelect } from "~/src/presentation/components/custom/locale/locale-select"
import { ctaVariants } from "~/src/presentation/components/custom/navigation/cta-link"
import { HomeLink } from "~/src/presentation/components/custom/navigation/home-link"
import { MobileMenuButton } from "~/src/presentation/components/custom/navigation/mobile-menu-button"
import { MobileMenuLinks } from "~/src/presentation/components/custom/navigation/mobile-menu-links"
import { MobileMenuPanel } from "~/src/presentation/components/custom/navigation/mobile-menu-panel"

import { ROUTES } from "~/src/routes"

export const MobileMenu = (): JSX.Element => {
  const t = useTranslations("components.custom.navigation")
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
          <MobileMenuLinks />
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
