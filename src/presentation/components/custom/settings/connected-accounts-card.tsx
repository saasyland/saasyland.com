import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useLocation } from "@tanstack/react-router"
import { CircleAlert } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { authErrorKeyFromSearch } from "~/src/integrations/better-auth/auth.errors"
import { settingsSearchSchema } from "~/src/integrations/better-auth/auth.zod"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"

import { OAUTH_PROVIDERS } from "~/src/data/auth"

import { Alert, AlertDescription } from "~/src/presentation/components/shadcn/alert"

import { ConnectedAccountRow } from "~/src/presentation/components/custom/settings/connected-account-row"

export const ConnectedAccountsCard = (): JSX.Element => {
  const t = useTranslations("auth")

  const accounts = useSuspenseQuery(listAccountsQuery).data
  const linkError = useLocation({ select: (location) => settingsSearchSchema.parse(location.search).error })

  const errorKey = authErrorKeyFromSearch(linkError)
  const isLastMethod = accounts.length === 1

  return (
    <>
      {errorKey !== undefined && (
        <div className="px-(--card-spacing) py-4">
          <Alert variant="destructive">
            <CircleAlert aria-hidden />
            <AlertDescription>{t(`errors.${errorKey}`)}</AlertDescription>
          </Alert>
        </div>
      )}
      <ul className="divide-y divide-border">
        {OAUTH_PROVIDERS.map((provider) => (
          <ConnectedAccountRow key={provider.id} provider={provider} />
        ))}
      </ul>
      {isLastMethod && accounts.some(({ providerId }) => providerId !== AUTH_PROVIDER.CREDENTIAL) && (
        <p className="px-(--card-spacing) py-4 text-sm text-pretty text-muted-foreground">{t("security.accounts.lastMethod")}</p>
      )}
    </>
  )
}
