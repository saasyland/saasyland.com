import type { JSX } from "react"

import { Outlet, createFileRoute } from "@tanstack/react-router"

import { SessionTimeZoneProvider } from "~/src/providers/session-time-zone-provider"

import { requireSignedIn } from "~/src/integrations/better-auth/auth.routes"
import { preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { useWorkspacePreload } from "~/src/hooks/use-workspace-preload"

import { WORKSPACE_CONTENT_CLASS, WORKSPACE_SCROLLER_CLASS, WORKSPACE_SCROLL_RESTORATION_ID } from "~/src/presentation/theme/layout"

import { SidebarInset, SidebarProvider } from "~/src/presentation/components/shadcn/sidebar"

import { AppPending } from "~/src/presentation/components/custom/app/app-pending"
import { AppSidebar } from "~/src/presentation/components/custom/app/app-sidebar"
import { AppBottomNavigation } from "~/src/presentation/components/custom/app/bottom-navigation"
import { EmailVerificationBanner } from "~/src/presentation/components/custom/app/email-verification-banner"
import { AppHeader } from "~/src/presentation/components/custom/app/header"
import { ImpersonationBanner } from "~/src/presentation/components/custom/app/impersonation-banner"
import { Background } from "~/src/presentation/components/custom/background"
import { WithdrawalLink } from "~/src/presentation/components/custom/withdrawal-link"

import { ROUTES } from "~/src/routes"

const AppLayout = (): JSX.Element => {
  useWorkspacePreload(ROUTES.APP.INDEX)

  return (
    <SessionTimeZoneProvider>
      <SidebarProvider className="h-svh overflow-hidden">
        <AppSidebar />
        <SidebarInset className="relative min-h-0 min-w-0 overflow-hidden">
          <Background className="z-[-1]" glow={false} />
          <ImpersonationBanner />
          <AppHeader />
          <div className={WORKSPACE_SCROLLER_CLASS} data-page-scroller data-scroll-restoration-id={WORKSPACE_SCROLL_RESTORATION_ID}>
            <div className={WORKSPACE_CONTENT_CLASS}>
              <EmailVerificationBanner />
              <Outlet />
            </div>
            <WithdrawalLink className="mt-auto w-full max-w-7xl pt-10" />
          </div>
          <AppBottomNavigation />
        </SidebarInset>
      </SidebarProvider>
    </SessionTimeZoneProvider>
  )
}

const NAMESPACES = [
  "auth.dates",
  "auth.errors",
  "auth.form",
  "auth.layout",
  "auth.security",
  "auth.session",
  "auth.validations",
  "components.custom.command-palette",
  "components.custom.continue-learning",
  "components.custom.course-commands",
  "components.custom.keyboard-shortcuts",
  "components.custom.license-key-command",
  "components.custom.recent-orders",
  "countries",
  "pages.app.sidebar",
  "pages.billing",
  "pages.license",
  "pages.withdrawal",
  "timezones",
  "withdrawal.validations",
] as const

export const Route = createFileRoute("/app")({
  beforeLoad: requireSignedIn,
  component: AppLayout,
  loader: ({ context }) => preloadNamespaces({ locale: getCurrentLocale(), namespaces: NAMESPACES, queryClient: context.queryClient }),
  pendingComponent: AppPending,
  staticData: { namespaces: NAMESPACES },
})
