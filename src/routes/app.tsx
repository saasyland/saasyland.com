import type { JSX } from "react"

import { Outlet, createFileRoute } from "@tanstack/react-router"

import { requireSignedIn } from "~/src/integrations/better-auth/auth.routes"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"

import { useWorkspacePreload } from "~/src/hooks/site/use-workspace-preload"

import { SidebarInset, SidebarProvider } from "~/src/presentation/components/shadcn/sidebar"

import { AppPending } from "~/src/presentation/components/custom/app/app-pending"
import { AppSidebar } from "~/src/presentation/components/custom/app/app-sidebar"
import { AppBottomNavigation } from "~/src/presentation/components/custom/app/bottom-navigation"
import { EmailVerificationBanner } from "~/src/presentation/components/custom/app/email-verification-banner"
import { AppHeader } from "~/src/presentation/components/custom/app/header"
import { ImpersonationBanner } from "~/src/presentation/components/custom/app/impersonation-banner"
import { Background } from "~/src/presentation/components/custom/page/background"
import { WithdrawalLink } from "~/src/presentation/components/custom/withdrawal/withdrawal-link"

import { WORKSPACE_CONTENT_CLASS, WORKSPACE_SCROLLER_CLASS } from "~/src/presentation/styles/classes/page"

import { ROUTES } from "~/src/routes"

const AppLayout = (): JSX.Element => {
  useWorkspacePreload(ROUTES.APP.INDEX)

  return (
    <SidebarProvider className="h-svh overflow-hidden">
      <AppSidebar />
      <SidebarInset className="relative min-h-0 min-w-0 overflow-hidden">
        <Background className="z-[-1]" />
        <ImpersonationBanner />
        <AppHeader />
        <div className={WORKSPACE_SCROLLER_CLASS} data-page-scroller data-scroll-restoration-id={ELEMENT_IDS.WORKSPACE_SCROLL_RESTORATION}>
          <div className={WORKSPACE_CONTENT_CLASS}>
            <EmailVerificationBanner />
            <Outlet />
          </div>
          <WithdrawalLink className="mt-auto w-full max-w-7xl pt-10" />
        </div>
        <AppBottomNavigation />
      </SidebarInset>
    </SidebarProvider>
  )
}

export const Route = createFileRoute("/app")({
  validateSearch: authZodSchemas.authSearch,
  beforeLoad: requireSignedIn,
  component: AppLayout,
  pendingComponent: AppPending,
  staticData: {
    sharedNamespaces: [
      NAMESPACES.AUTH.ERRORS,
      NAMESPACES.AUTH.FORM,
      NAMESPACES.AUTH.LAYOUT,
      NAMESPACES.AUTH.SECURITY,
      NAMESPACES.AUTH.SESSION,
      NAMESPACES.AUTH.VALIDATIONS,
      ...I18N.SIGNED_IN_NAMESPACES,
      NAMESPACES.COUNTRIES,
      NAMESPACES.PAGES.APP.SIDEBAR,
      NAMESPACES.PAGES.BILLING,
      NAMESPACES.PAGES.LICENSE,
      NAMESPACES.PAGES.WITHDRAWAL,
      NAMESPACES.TIMEZONES,
      NAMESPACES.WITHDRAWAL.VALIDATIONS,
    ],
  },
})
