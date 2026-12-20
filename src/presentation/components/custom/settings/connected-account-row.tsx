import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"

import type { OAUTH_PROVIDERS } from "~/src/data/auth"
import { SETTINGS_ROW_CLASS } from "~/src/presentation/theme/settings"

import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { Github } from "~/src/presentation/components/custom/icons/github"
import { Google } from "~/src/presentation/components/custom/icons/google"
import { ConnectedAccountActions } from "~/src/presentation/components/custom/settings/connected-account-actions"

const ICONS = { [AUTH_PROVIDER.GITHUB]: Github, [AUTH_PROVIDER.GOOGLE]: Google } as const

interface ConnectedAccountRowProps {
  readonly provider: (typeof OAUTH_PROVIDERS)[number]
}

export const ConnectedAccountRow = ({ provider }: ConnectedAccountRowProps): JSX.Element => {
  const t = useTranslations("auth.security.accounts")

  const account = useSuspenseQuery(listAccountsQuery).data.find(({ providerId }) => providerId === provider.id)

  const Icon = ICONS[provider.id]

  return (
    <li>
      <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-foreground">
            <Icon className="size-4" />
          </div>
          <FieldContent className="min-w-0">
            <FieldTitle>{provider.name}</FieldTitle>
            <FieldDescription className="text-spec">
              {account ? t("connected", { date: account.createdAt }) : t("notConnected")}
            </FieldDescription>
          </FieldContent>
        </div>
        <ConnectedAccountActions provider={provider} />
      </Field>
    </li>
  )
}
