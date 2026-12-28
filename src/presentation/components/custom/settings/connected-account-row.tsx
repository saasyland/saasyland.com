import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import type { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"

import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { ProviderIcon } from "~/src/presentation/components/custom/auth/provider-icon"
import { ConnectedAccountActions } from "~/src/presentation/components/custom/settings/connected-account-actions"

import { SETTINGS_ROW_CLASS } from "~/src/presentation/styles/classes/settings"

interface ConnectedAccountRowProps {
  readonly provider: (typeof AUTH.OAUTH.PROVIDERS)[number]
}

export const ConnectedAccountRow = ({ provider }: ConnectedAccountRowProps): JSX.Element => {
  const t = useTranslations("auth.security.accounts")

  const account = useSuspenseQuery(listAccountsQuery).data.find(({ providerId }) => providerId === provider.id)

  return (
    <li>
      <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <div className="flex size-9 shrink-0 items-center justify-center rounded-md border border-border bg-secondary text-foreground">
            <ProviderIcon className="size-4" provider={provider.id} />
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
