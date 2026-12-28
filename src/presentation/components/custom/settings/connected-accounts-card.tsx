import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useSearch } from "@tanstack/react-router"
import { CircleAlert } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"

import { Alert, AlertDescription } from "~/src/presentation/components/shadcn/alert"

import { ConnectedAccountRow } from "~/src/presentation/components/custom/settings/connected-account-row"

export const ConnectedAccountsCard = (): JSX.Element => {
  const t = useTranslations("auth")

  const accounts = useSuspenseQuery(listAccountsQuery).data
  const { error } = useSearch({ strict: false })

  const isLastMethod = accounts.length === 1

  return (
    <>
      {error && (
        <div className="px-(--card-spacing) py-4">
          <Alert variant="destructive">
            <CircleAlert aria-hidden />
            <AlertDescription>{t(`errors.${authErrorKey({ code: error })}`)}</AlertDescription>
          </Alert>
        </div>
      )}
      <ul className="divide-y divide-border">
        {AUTH.OAUTH.PROVIDERS.map((provider) => (
          <ConnectedAccountRow key={provider.id} provider={provider} />
        ))}
      </ul>
      {isLastMethod && accounts.some(({ providerId }) => providerId !== AUTH.PROVIDER.CREDENTIAL) && (
        <p className="px-(--card-spacing) py-4 text-sm text-pretty text-muted-foreground">{t("security.accounts.lastMethod")}</p>
      )}
    </>
  )
}
