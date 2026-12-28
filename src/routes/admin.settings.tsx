import type { JSX } from "react"

import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { businessProfileQuery } from "~/src/modules/business-profile/use-cases/get-business-profile"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"

import { usePermission } from "~/src/hooks/auth/use-permission"

import { onlyDeclaredSearch } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/page-head"

import { AdminSettingsPending } from "~/src/presentation/components/custom/admin/settings/admin-settings-pending"
import { BusinessLogoCard } from "~/src/presentation/components/custom/admin/settings/business-logo-card"
import { BusinessProfileCard } from "~/src/presentation/components/custom/admin/settings/business-profile-card"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"
import { AccountSummary } from "~/src/presentation/components/custom/settings/account-summary"
import { ConnectedAccountsCard } from "~/src/presentation/components/custom/settings/connected-accounts-card"
import { EmailCard } from "~/src/presentation/components/custom/settings/email-card"
import { NameCard } from "~/src/presentation/components/custom/settings/name-card"
import { PasswordCard } from "~/src/presentation/components/custom/settings/password-card"
import { PreferencesCard } from "~/src/presentation/components/custom/settings/preferences-card"
import { SessionsCard } from "~/src/presentation/components/custom/settings/sessions-card"
import { SettingsSection } from "~/src/presentation/components/custom/settings/settings-section"
import { SettingsTabs } from "~/src/presentation/components/custom/settings/settings-tabs"
import { TwoFactorCard } from "~/src/presentation/components/custom/settings/two-factor-card"

import { ROUTES } from "~/src/routes"

const SettingsPage = (): JSX.Element => {
  const t = useTranslations()
  const can = usePermission()
  const canManageBusiness = can({ settings: ["manage"] })

  const { tab } = Route.useSearch()

  return (
    <div className="flex w-full animate-in flex-col gap-8 pb-8 duration-500 fade-in-50">
      <PageHeader description={t("pages.admin.settings.description")} title={t("pages.admin.settings.title")} />
      <SettingsTabs selectedKey={tab} to={ROUTES.ADMIN.SETTINGS}>
        <SettingsSection id={SETTINGS.TAB.PROFILE}>
          <NameCard />
          <EmailCard />
        </SettingsSection>
        <SettingsSection id={SETTINGS.TAB.PREFERENCES}>
          <PreferencesCard />
        </SettingsSection>
        <SettingsSection id={SETTINGS.TAB.SECURITY}>
          <PasswordCard />
          <TwoFactorCard />
        </SettingsSection>
        <SettingsSection id={SETTINGS.TAB.SESSIONS}>
          <SessionsCard />
        </SettingsSection>
        <SettingsSection id={SETTINGS.TAB.CONNECTED_ACCOUNTS}>
          <ConnectedAccountsCard />
        </SettingsSection>
        {canManageBusiness && (
          <SettingsSection id={SETTINGS.TAB.BUSINESS}>
            <BusinessLogoCard />
            <BusinessProfileCard />
          </SettingsSection>
        )}
        <SettingsSection id={SETTINGS.TAB.ACCOUNT}>
          <AccountSummary to={ROUTES.ADMIN.SETTINGS} />
        </SettingsSection>
      </SettingsTabs>
    </div>
  )
}

export const Route = createFileRoute("/admin/settings")({
  validateSearch: authZodSchemas.settingsSearch,
  search: { middlewares: [onlyDeclaredSearch(authZodSchemas.settingsSearch), stripSearchParams({ tab: SETTINGS.TAB.PROFILE })] },
  component: SettingsPage,

  loader: async ({ context }) => {
    await Promise.all([
      hasPermission({ permission: { settings: ["manage"] }, role: context.session.user.role }) &&
        context.queryClient.query({ ...businessProfileQuery, staleTime: "static" }),
      context.queryClient.query({ ...getActiveSessionsQuery, staleTime: "static" }),
      context.queryClient.query({ ...listAccountsQuery, staleTime: "static" }),
    ])
  },

  head: pageHead,
  pendingComponent: AdminSettingsPending,
  staticData: { namespace: NAMESPACES.PAGES.ADMIN.SETTINGS },
})
