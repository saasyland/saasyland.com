import { type JSX, useEffect } from "react"

import { noop } from "@tanstack/react-query"
import { Link, useMatches, useRouter, useRouterState } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { useHashScroll } from "~/src/hooks/use-hash-scroll"
import { useSectionLink } from "~/src/hooks/use-section-link"
import { useSiteNavigation } from "~/src/hooks/use-site-navigation"

import { HEADER_NAVIGATION } from "~/src/data/navigation"
import { MARKETING_SECTION_IDS, type SiteEntry } from "~/src/data/navigation.constants"
import { SITE_CONTENT_ID, SITE_HEADER_ID } from "~/src/presentation/theme/layout"

import { preloadAfterInteraction } from "~/src/lib/interaction-preload"
import { followAttributes } from "~/src/lib/seo"

import { Separator } from "~/src/presentation/components/shadcn/separator"

import { HomeLink } from "~/src/presentation/components/custom/home-link"
import { LocaleGlobe } from "~/src/presentation/components/custom/locale/locale-globe"
import { LocaleSuggestion } from "~/src/presentation/components/custom/locale/locale-suggestion"
import { MobileMenu, MobileMenuButton } from "~/src/presentation/components/custom/mobile-menu"
import { SiteEntryLabel } from "~/src/presentation/components/custom/site-entry-label"

import { ROUTES } from "~/src/routes"

const DIVIDER_CLASS = "mx-2 h-4 aria-[orientation=vertical]:self-center"

const observeProgress = (element: HTMLDivElement | null): (() => void) | undefined => {
  if (!element || CSS.supports("animation-timeline: scroll(root)")) {
    return
  }

  let contentHeight = 0

  const updateProgress = (): void => {
    const scrollableHeight = contentHeight - globalThis.innerHeight
    const progress = scrollableHeight > 0 ? Math.max(0, Math.min(1, globalThis.scrollY / scrollableHeight)) : 0
    element.style.transform = `scaleX(${progress})`
  }

  const observer = new ResizeObserver(([entry]) => {
    if (entry) {
      contentHeight = entry.contentRect.height
      updateProgress()
    }
  })
  observer.observe(document.body)
  globalThis.addEventListener("scroll", updateProgress, { passive: true })
  globalThis.addEventListener("resize", updateProgress)

  return () => {
    observer.disconnect()
    globalThis.removeEventListener("scroll", updateProgress)
    globalThis.removeEventListener("resize", updateProgress)
  }
}

const preloadEntry = ({
  router,
  siteEntry: { to },
}: {
  readonly router: ReturnType<typeof useRouter>
  readonly siteEntry: SiteEntry
}): Promise<unknown> => {
  if (HEADER_NAVIGATION.some((entry) => entry.to === to)) {
    return router.preloadRoute({ to })
  }

  const [routes] = router.getMatchedRoutes(to)

  return Promise.all(
    routes.map(async (route) => {
      await router.loadRouteChunk(route)
    }),
  )
}

const HeaderLink = ({ entry }: { readonly entry: SiteEntry }): JSX.Element => {
  const hashScroll = useHashScroll()

  return (
    <Link
      {...(entry.hash === undefined ? {} : { activeOptions: { includeHash: true }, hash: entry.hash })}
      {...followAttributes(entry.to)}
      {...hashScroll(entry.to)}
      className="relative rounded-md px-2 py-1.5 text-body-sm whitespace-nowrap text-muted-foreground transition-colors duration-200 ease-exp hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-[status=active]:text-foreground"
      to={entry.to}
    >
      {({ isActive }) => (
        <>
          <SiteEntryLabel entry={entry} />
          {isActive && <span aria-hidden className="absolute inset-x-0 -bottom-0.5 mx-auto size-0.75 rounded-full bg-ring" />}
        </>
      )}
    </Link>
  )
}

export const Navigation = (): JSX.Element => {
  const t = useTranslations()
  const { header } = useSiteNavigation()
  const startBuilding = useSectionLink({ hash: MARKETING_SECTION_IDS.PRICING, to: ROUTES.HOME })
  const contentId = useMatches({
    select: (matches) => matches.map(({ staticData }) => staticData.contentId).findLast((id) => id !== undefined) ?? SITE_CONTENT_ID,
  })
  const router = useRouter()
  const shownPath = useRouterState({ select: ({ resolvedLocation }) => resolvedLocation?.pathname })

  useEffect(
    () =>
      preloadAfterInteraction(() => {
        for (const entry of header.filter(({ to }) => to !== shownPath)) {
          void preloadEntry({ router, siteEntry: entry }).catch(noop)
        }
      }),
    [header, router, shownPath],
  )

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
                .filter(({ signedIn }) => signedIn === undefined)
                .map((entry) => (
                  <HeaderLink entry={entry} key={entry.label} />
                ))}
              <Separator className={DIVIDER_CLASS} orientation="vertical" />
              <LocaleGlobe />
              <Separator className={DIVIDER_CLASS} orientation="vertical" />
              {header
                .filter(({ signedIn }) => signedIn !== undefined)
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
            <MobileMenuButton />
          </div>
        </nav>

        <div
          aria-hidden
          className="scroll-progress pointer-events-none absolute inset-x-0 -bottom-px h-px origin-left bg-ring"
          ref={observeProgress}
        />
      </header>
      <MobileMenu />
    </>
  )
}
