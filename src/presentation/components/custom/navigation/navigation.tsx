import type { JSX } from "react"

import { useMatches } from "@tanstack/react-router"
import { Menu } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { SITE_CONTENT_ID, SITE_HEADER_ID, SITE_MENU_BUTTON_ID } from "~/src/modules/_core/constants/element-ids"

import { useHeaderPreload } from "~/src/hooks/use-header-preload"
import { useSectionLink } from "~/src/hooks/use-section-link"
import { useSiteNavigation } from "~/src/hooks/use-site-navigation"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"

import { observeScrollProgress } from "~/src/lib/browser/scroll-progress"

import { Separator } from "~/src/presentation/components/shadcn/separator"

import { LocaleGlobe } from "~/src/presentation/components/custom/locale/locale-globe"
import { LocaleSuggestion } from "~/src/presentation/components/custom/locale/locale-suggestion"
import { HeaderLink } from "~/src/presentation/components/custom/navigation/header-link"
import { HomeLink } from "~/src/presentation/components/custom/navigation/home-link"
import { MobileMenu } from "~/src/presentation/components/custom/navigation/mobile-menu"
import { MobileMenuButton } from "~/src/presentation/components/custom/navigation/mobile-menu-button"

import { ROUTES } from "~/src/routes"

const DIVIDER_CLASS = "mx-2 h-4 aria-[orientation=vertical]:self-center"

export const Navigation = (): JSX.Element => {
  const t = useTranslations()
  const { header } = useSiteNavigation()
  const startBuilding = useSectionLink({ hash: MARKETING_SECTION_IDS.PRICING, to: ROUTES.HOME })
  const contentId = useMatches({
    select: (matches) => matches.map(({ staticData }) => staticData.contentId).findLast(Boolean) ?? SITE_CONTENT_ID,
  })
  useHeaderPreload(header)

  return (
    <>
      <a
        className="sr-only rounded-md bg-background text-body-sm font-medium text-foreground focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-3 focus:py-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        href={`#${contentId}`}
      >
        {t("components.custom.navigation.skipToContent")}
      </a>
      <LocaleSuggestion />
      <header
        className="fixed inset-x-0 top-locale-banner z-40 border-b border-border bg-background/72 backdrop-blur-xl"
        id={SITE_HEADER_ID}
      >
        <nav
          aria-label={t("components.custom.navigation.ariaLabel")}
          className="mx-auto flex h-header-bar w-full max-w-site items-center justify-between gap-6 px-6 md:px-10"
        >
          <HomeLink />

          <div className="flex items-center gap-2 lg:gap-4">
            <div className="hidden items-center gap-1 lg:flex">
              {header
                .filter(({ signedIn }) => !signedIn)
                .map((entry) => (
                  <HeaderLink entry={entry} key={entry.label} />
                ))}
              <Separator className={DIVIDER_CLASS} orientation="vertical" />
              <LocaleGlobe />
              <Separator className={DIVIDER_CLASS} orientation="vertical" />
              {header
                .filter(({ signedIn }) => signedIn)
                .map((entry) => (
                  <HeaderLink entry={entry} key={entry.label} />
                ))}
            </div>
            <a
              {...startBuilding}
              className="hidden h-9 shrink-0 items-center rounded-md border border-border bg-card/60 px-3.5 text-body-sm font-medium whitespace-nowrap text-foreground transition-[color,border-color,background-color] duration-200 ease-exp hover:border-border hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:translate-y-px sm:inline-flex"
            >
              {t("components.custom.navigation.getStarted")}
            </a>
            <MobileMenuButton aria-label={t("components.custom.navigation.openMenu")} className="lg:hidden" id={SITE_MENU_BUTTON_ID}>
              <Menu aria-hidden className="size-4.5" strokeWidth={1.5} />
            </MobileMenuButton>
          </div>
        </nav>

        <div
          aria-hidden
          className="scroll-progress pointer-events-none absolute inset-x-0 -bottom-px h-px origin-left bg-ring"
          ref={observeScrollProgress}
        />
      </header>
      <MobileMenu />
    </>
  )
}
