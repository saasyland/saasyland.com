import type { JSX } from "react"

import { createFileRoute, stripSearchParams } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { settingsSearchSchema } from "~/src/integrations/better-auth/auth.zod"
import { loadPageMetadata, preloadNamespaces } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { getNewsletterSubscriptionQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscription"
import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"

import { SETTINGS_TAB } from "~/src/data/auth"

import { onlyDeclaredSearch } from "~/src/lib/http/search-params"
import { pageHead } from "~/src/lib/seo/seo"

import { AppSettingsPending } from "~/src/presentation/components/custom/app/app-settings-pending"
import { NewsletterCard } from "~/src/presentation/components/custom/newsletter/newsletter-card"
import { PageHeader } from "~/src/presentation/components/custom/page/page-header"
import { ACCOUNT_DELETION_NOTICES } from "~/src/presentation/components/custom/settings/account-deletion-consequences"
import { AccountSummary } from "~/src/presentation/components/custom/settings/account-summary"
import { ConnectedAccountsCard } from "~/src/presentation/components/custom/settings/connected-accounts-card"
import { DeleteAccountCard } from "~/src/presentation/components/custom/settings/delete-account-card"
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

  const { tab } = Route.useSearch()

  return (
    <div className="flex w-full flex-col gap-8 pb-8">
      <PageHeader description={t("pages.app.settings.metadata.description")} title={t("pages.app.settings.metadata.title")} />
      <SettingsTabs selectedKey={tab} to={ROUTES.APP.SETTINGS.INDEX}>
        <SettingsSection id={SETTINGS_TAB.PROFILE}>
          <NameCard />
          <EmailCard />
        </SettingsSection>
        <SettingsSection id={SETTINGS_TAB.PREFERENCES}>
          <PreferencesCard />
          <NewsletterCard />
        </SettingsSection>
        <SettingsSection id={SETTINGS_TAB.SECURITY}>
          <PasswordCard />
          <TwoFactorCard />
        </SettingsSection>
        <SettingsSection id={SETTINGS_TAB.SESSIONS}>
          <SessionsCard />
        </SettingsSection>
        <SettingsSection id={SETTINGS_TAB.CONNECTED_ACCOUNTS}>
          <ConnectedAccountsCard />
        </SettingsSection>
        <SettingsSection id={SETTINGS_TAB.ACCOUNT}>
          <AccountSummary to={ROUTES.APP.SETTINGS.INDEX} />
          <DeleteAccountCard />
        </SettingsSection>
      </SettingsTabs>
    </div>
  )
}

const NAMESPACE = "pages.app.settings"

export const Route = createFileRoute("/app/settings")({
  validateSearch: settingsSearchSchema,
  search: { middlewares: [onlyDeclaredSearch(settingsSearchSchema), stripSearchParams({ tab: SETTINGS_TAB.PROFILE })] },
  component: SettingsPage,

  loader: async ({ context }) => {
    const locale = getCurrentLocale()
    const [metadata] = await Promise.all([
      loadPageMetadata({ locale, namespace: NAMESPACE }),
      preloadNamespaces({ locale, namespaces: [NAMESPACE], queryClient: context.queryClient }),
      context.queryClient.query({ ...getActiveSessionsQuery, staleTime: "static" }),
      context.queryClient.query({ ...listAccountsQuery, staleTime: "static" }),
      context.queryClient.query({ ...getNewsletterSubscriptionQuery, staleTime: "static" }),
      ...ACCOUNT_DELETION_NOTICES.map(({ load }) => load({ queryClient: context.queryClient })),
    ])

    return { locale, metadata }
  },

  head: pageHead(ROUTES.APP.SETTINGS.INDEX),
  pendingComponent: AppSettingsPending,
  staticData: { namespaces: [NAMESPACE] },
})
