import { type JSX, type ReactNode, useState } from "react"

import { noop } from "@tanstack/react-query"
import { Link } from "@tanstack/react-router"
import { ArrowUpRight, Globe, Menu, X } from "lucide-react"
import { FocusScope } from "react-aria/FocusScope"
import { UNSAFE_PortalProvider as PortalProvider } from "react-aria/PortalProvider"
import { useTranslations } from "use-intl/react"

import { useHashScroll } from "~/src/hooks/use-hash-scroll"
import { useSectionLink } from "~/src/hooks/use-section-link"
import { useSiteNavigation } from "~/src/hooks/use-site-navigation"

import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { SITE_MENU_BUTTON_ID, SITE_MENU_ID } from "~/src/presentation/theme/layout"

import { cn } from "~/src/lib/cn"
import { followAttributes } from "~/src/lib/seo"

import { buttonVariants } from "~/src/presentation/components/shadcn/button"

import { ctaVariants } from "~/src/presentation/components/custom/cta-link"
import { HomeLink } from "~/src/presentation/components/custom/home-link"
import { LocaleSelect } from "~/src/presentation/components/custom/locale/locale-select"
import { SiteEntryLabel } from "~/src/presentation/components/custom/site-entry-label"

import { ROUTES } from "~/src/routes"

const MENU_BUTTON_CLASS = cn(buttonVariants({ size: "icon-lg", variant: "ghost" }), "size-11 touch-manipulation")

const menuPanel = (): HTMLElement | null => document.querySelector(`#${SITE_MENU_ID}`)

const closeMenu = (): void => {
  menuPanel()?.hidePopover()
}

const hideOutside = (panel: HTMLElement): (() => void) => {
  const hidden: Element[] = []
  let node: Element = panel
  for (let parent = node.parentElement; parent !== null && node !== document.body; node = parent, parent = parent.parentElement) {
    for (const sibling of parent.children) {
      if (sibling !== node && !sibling.hasAttribute("aria-hidden")) {
        sibling.setAttribute("aria-hidden", "true")
        hidden.push(sibling)
      }
    }
  }

  return () => {
    for (const element of hidden) {
      element.removeAttribute("aria-hidden")
    }
  }
}

const hideOutsideWhileOpen = (panel: HTMLDialogElement): (() => void) => {
  const listening = new AbortController()
  let restoreOutside: () => void = noop

  panel.addEventListener(
    "toggle",
    ({ newState }) => {
      restoreOutside()
      restoreOutside = newState === "open" ? hideOutside(panel) : noop
    },
    { signal: listening.signal },
  )

  return () => {
    listening.abort()
    restoreOutside()
  }
}

const returnFocusToMenuButton = (panel: HTMLElement): void => {
  const focused = document.activeElement
  if (focused === document.body || panel.contains(focused)) {
    document.querySelector<HTMLElement>(`#${SITE_MENU_BUTTON_ID}`)?.focus()
  }
}

export const MobileMenuButton = (): JSX.Element => {
  const t = useTranslations("components.custom.navigation")

  return (
    <button
      aria-label={t("openMenu")}
      className={cn(MENU_BUTTON_CLASS, "lg:hidden")}
      id={SITE_MENU_BUTTON_ID}
      popoverTarget={SITE_MENU_ID}
      type="button"
    >
      <Menu aria-hidden className="size-4.5" strokeWidth={1.5} />
    </button>
  )
}

const MenuPanel = ({ children }: { readonly children: ReactNode }): JSX.Element => {
  const [isOpen, setIsOpen] = useState(false)

  const t = useTranslations("components.custom.navigation")

  return (
    <dialog
      aria-label={t("menu")}
      aria-modal
      className="fixed inset-x-0 top-locale-banner bottom-0 m-0 hidden size-auto flex-col overflow-visible border-0 bg-transparent p-0 text-foreground open:flex"
      id={SITE_MENU_ID}
      onToggle={(event) => {
        const isOpening = event.newState === "open"
        setIsOpen(isOpening)
        if (!isOpening) {
          returnFocusToMenuButton(event.currentTarget)
        }
      }}
      popover="auto"
      ref={hideOutsideWhileOpen}
    >
      <FocusScope contain={isOpen}>
        <PortalProvider getContainer={menuPanel}>{children}</PortalProvider>
      </FocusScope>
    </dialog>
  )
}

const MenuContent = (): JSX.Element => {
  const t = useTranslations("components.custom.navigation")
  const { header } = useSiteNavigation()
  const hashScroll = useHashScroll()
  const startBuilding = useSectionLink({ hash: MARKETING_SECTION_IDS.PRICING, onClick: closeMenu, to: ROUTES.HOME })

  return (
    <>
      <div className="border-b border-border bg-background">
        <div className="mx-auto flex h-header-bar w-full max-w-site items-center justify-between gap-6 px-6 md:px-10">
          <HomeLink onClick={closeMenu} />
          <button
            aria-label={t("closeMenu")}
            autoFocus
            className={MENU_BUTTON_CLASS}
            popoverTarget={SITE_MENU_ID}
            popoverTargetAction="hide"
            type="button"
          >
            <X aria-hidden className="size-4.5" strokeWidth={1.5} />
          </button>
        </div>
      </div>
      <div className="min-h-0 flex-1 translate-y-0 overflow-y-auto overscroll-contain bg-background transition-[opacity,translate] duration-300 ease-exp motion-reduce:transition-none starting:-translate-y-2 starting:opacity-0">
        <div className="mx-auto w-full max-w-site px-6 pb-10 md:px-10">
          <nav aria-label={t("ariaLabel")}>
            <ul className="divide-y divide-border">
              {header.map((entry) => (
                <li key={entry.label}>
                  <Link
                    {...(entry.hash === undefined ? {} : { activeOptions: { includeHash: true }, hash: entry.hash })}
                    {...followAttributes(entry.to)}
                    {...hashScroll(entry.to)}
                    className="group flex items-center justify-between gap-6 py-4 text-lead font-medium tracking-tight text-foreground transition-colors duration-200 ease-exp hover:text-muted-foreground"
                    onClick={closeMenu}
                    to={entry.to}
                  >
                    <SiteEntryLabel entry={entry} />
                    <ArrowUpRight
                      aria-hidden
                      className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 ease-exp group-hover:translate-x-px group-hover:-translate-y-px"
                      strokeWidth={1.5}
                    />
                  </Link>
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
    </>
  )
}

export const MobileMenu = (): JSX.Element => (
  <MenuPanel>
    <MenuContent />
  </MenuPanel>
)
