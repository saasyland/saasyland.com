import type { JSX } from "react"

import { Outlet, createFileRoute } from "@tanstack/react-router"

import { SessionTimeZoneProvider } from "~/src/providers/session-time-zone-provider"

import { requireSignedIn } from "~/src/integrations/better-auth/auth.routes"
import { SIGNED_IN_NAMESPACES, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { WORKSPACE_SCROLL_RESTORATION_ID } from "~/src/modules/_core/constants/element-ids"

import { useWorkspacePreload } from "~/src/hooks/use-workspace-preload"

import { SidebarInset, SidebarProvider } from "~/src/presentation/components/shadcn/sidebar"

import { AppPending } from "~/src/presentation/components/custom/app/app-pending"
import { AppSidebar } from "~/src/presentation/components/custom/app/app-sidebar"
import { AppBottomNavigation } from "~/src/presentation/components/custom/app/bottom-navigation"
import { EmailVerificationBanner } from "~/src/presentation/components/custom/app/email-verification-banner"
import { AppHeader } from "~/src/presentation/components/custom/app/header"
import { ImpersonationBanner } from "~/src/presentation/components/custom/app/impersonation-banner"
import { Background } from "~/src/presentation/components/custom/background"
import { WithdrawalLink } from "~/src/presentation/components/custom/withdrawal/withdrawal-link"
import { WORKSPACE_CONTENT_CLASS, WORKSPACE_SCROLLER_CLASS } from "~/src/presentation/components/custom/workspace-styles"

import { ROUTES } from "~/src/routes"

const AppLayout = (): JSX.Element => {
  useWorkspacePreload(ROUTES.APP.INDEX)

  return (
    <SessionTimeZoneProvider>
      <SidebarProvider className="h-svh overflow-hidden">
        <AppSidebar />
        <SidebarInset className="relative min-h-0 min-w-0 overflow-hidden">
          <Background className="z-[-1]" />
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
  "auth.errors",
  "auth.form",
  "auth.layout",
  "auth.security",
  "auth.session",
  "auth.validations",
  ...SIGNED_IN_NAMESPACES,
  "countries",
  "dates",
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
