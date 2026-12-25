import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "use-intl/react"

import { DEFAULT_ROLE_CODE, isRole } from "~/src/integrations/better-auth/auth.access"
import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { OAUTH_PROVIDERS, SETTINGS_TAB } from "~/src/data/auth"

import { Badge } from "~/src/presentation/components/shadcn/badge"
import { LinkButton } from "~/src/presentation/components/shadcn/button"

import { AccountPermissions } from "~/src/presentation/components/custom/settings/account-permissions"
import { AccountSummaryRow } from "~/src/presentation/components/custom/settings/account-summary-row"
import { SETTINGS_TOKEN_CLASS } from "~/src/presentation/components/custom/settings/settings-styles"

import type { ROUTES } from "~/src/routes"

const VALUE_CLASS =
  "flex min-w-0 flex-col items-start gap-1 text-sm text-foreground @md/field-group:basis-64 @md/field-group:items-end @md/field-group:text-right"

export const AccountSummary = ({
  to,
}: {
  readonly to: typeof ROUTES.ADMIN.SETTINGS | typeof ROUTES.APP.SETTINGS.INDEX
}): JSX.Element | undefined => {
  const t = useTranslations()
  const format = useFormatter()

  const user = useSuspenseQuery(getCurrentSessionQuery).data?.user
  const accounts = useSuspenseQuery(listAccountsQuery).data

  if (user) {
    const role = isRole(user.role) ? user.role : DEFAULT_ROLE_CODE
    const methods = [{ id: AUTH_PROVIDER.CREDENTIAL, name: t("components.custom.settings.account.methods.credential") }, ...OAUTH_PROVIDERS]
      .filter(({ id }) => accounts.some(({ providerId }) => providerId === id))
      .map(({ name }) => name)

    return (
      <>
        <AccountSummaryRow
          description={t("components.custom.settings.account.holder.description")}
          title={t("components.custom.settings.account.holder.title")}
          value={
            <div className={VALUE_CLASS}>
              <p className="font-medium break-all">{user.name}</p>
              <p className="break-all text-muted-foreground">{user.email}</p>
              <Badge variant={user.emailVerified ? "accent" : "warning"}>
                {user.emailVerified ? t("auth.security.email.verified") : t("auth.security.email.unverified")}
              </Badge>
              <LinkButton className="mt-2" search={{ tab: SETTINGS_TAB.PROFILE }} size="sm" to={to} variant="outline">
                {t("components.custom.settings.account.holder.edit")}
              </LinkButton>
            </div>
          }
        />
        <AccountSummaryRow
          description={t("components.custom.settings.account.role.description")}
          title={t("components.custom.settings.account.role.title")}
          value={
            <div className="flex flex-wrap items-center gap-2 @md/field-group:justify-end">
              <Badge>{t(`components.custom.settings.account.roles.${role}`)}</Badge>
              <code className={SETTINGS_TOKEN_CLASS}>{role}</code>
            </div>
          }
        />
        <AccountSummaryRow
          description={t("components.custom.settings.account.permissions.description")}
          title={t("components.custom.settings.account.permissions.title")}
        >
          <AccountPermissions role={role} />
        </AccountSummaryRow>
        <AccountSummaryRow
          description={t("components.custom.settings.account.methods.description")}
          title={t("components.custom.settings.account.methods.title")}
          value={
            <div className={VALUE_CLASS}>
              <p>{format.list(methods)}</p>
              <LinkButton className="mt-2" search={{ tab: SETTINGS_TAB.CONNECTED_ACCOUNTS }} size="sm" to={to} variant="outline">
                {t("components.custom.settings.account.methods.manage")}
              </LinkButton>
            </div>
          }
        />
        <AccountSummaryRow
          description={t("components.custom.settings.account.created.description")}
          title={t("components.custom.settings.account.created.title")}
          value={
            <div className={VALUE_CLASS}>
              <time dateTime={user.createdAt.toISOString()}>{t("dates.dateTime", { value: user.createdAt })}</time>
            </div>
          }
        />
      </>
    )
  }
}
