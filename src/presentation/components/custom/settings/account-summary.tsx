import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useFormatter, useTranslations } from "use-intl/react"

import { ROLES } from "~/src/integrations/better-auth/auth.access"
import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { DEFAULT_ROLE_CODE, isRole } from "~/src/integrations/better-auth/auth.roles"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { OAUTH_PROVIDERS, SETTINGS_TAB } from "~/src/data/auth"

import { Badge } from "~/src/presentation/components/shadcn/badge"
import { LinkButton } from "~/src/presentation/components/shadcn/button"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-section"

import type { ROUTES } from "~/src/routes"

const VALUE_CLASS =
  "flex min-w-0 flex-col items-start gap-1 text-sm text-foreground @md/field-group:basis-64 @md/field-group:items-end @md/field-group:text-right"

const TOKEN_CLASS = "rounded-sm bg-muted px-1.5 py-0.5 font-mono text-spec text-foreground"

interface SummaryRowProps {
  readonly children?: JSX.Element
  readonly description: string
  readonly title: string
  readonly value?: JSX.Element
}

const SummaryRow = ({ children, description, title, value }: SummaryRowProps): JSX.Element => (
  <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
    <FieldContent>
      <FieldTitle>
        <h3>{title}</h3>
      </FieldTitle>
      <FieldDescription>{description}</FieldDescription>
      {children}
    </FieldContent>
    {value}
  </Field>
)

export const AccountSummary = ({
  to,
}: {
  readonly to: typeof ROUTES.ADMIN.SETTINGS | typeof ROUTES.APP.SETTINGS.INDEX
}): JSX.Element | undefined => {
  const t = useTranslations()
  const format = useFormatter()

  const user = useSuspenseQuery(getCurrentSessionQuery).data?.user
  const accounts = useSuspenseQuery(listAccountsQuery).data

  if (!user) {
    return
  }

  const role = isRole(user.role) ? user.role : DEFAULT_ROLE_CODE
  const permissions = Object.entries(ROLES[role].statements)
  const methods = [{ id: AUTH_PROVIDER.CREDENTIAL, name: t("components.custom.settings.account.methods.credential") }, ...OAUTH_PROVIDERS]
    .filter(({ id }) => accounts.some(({ providerId }) => providerId === id))
    .map(({ name }) => name)

  return (
    <>
      <SummaryRow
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
      <SummaryRow
        description={t("components.custom.settings.account.role.description")}
        title={t("components.custom.settings.account.role.title")}
        value={
          <div className="flex flex-wrap items-center gap-2 @md/field-group:justify-end">
            <Badge>{t(`components.custom.settings.account.roles.${role}`)}</Badge>
            <code className={TOKEN_CLASS}>{role}</code>
          </div>
        }
      />
      <SummaryRow
        description={t("components.custom.settings.account.permissions.description")}
        title={t("components.custom.settings.account.permissions.title")}
      >
        <>
          {permissions.length === 0 && (
            <p className="mt-2 text-sm text-pretty text-foreground">{t("components.custom.settings.account.permissions.none")}</p>
          )}
          {permissions.length > 0 && (
            <ul className="mt-2 flex flex-col gap-2">
              {permissions.map(([resource, actions]) => (
                <li className="grid grid-cols-[6rem_minmax(0,1fr)] items-start gap-x-1.5" key={resource}>
                  <code className="py-0.5 font-mono text-spec font-medium text-foreground">{resource}</code>
                  <div className="flex flex-wrap gap-1.5">
                    {actions.map((action) => (
                      <code className={TOKEN_CLASS} key={action}>
                        {action}
                      </code>
                    ))}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      </SummaryRow>
      <SummaryRow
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
      <SummaryRow
        description={t("components.custom.settings.account.created.description")}
        title={t("components.custom.settings.account.created.title")}
        value={
          <div className={VALUE_CLASS}>
            <time dateTime={user.createdAt.toISOString()}>{t("auth.dates.dateTime", { value: user.createdAt })}</time>
          </div>
        }
      />
    </>
  )
}
