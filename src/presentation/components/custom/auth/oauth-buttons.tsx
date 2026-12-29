import type { JSX } from "react"

import { Loader2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import { useLastLoginMethod } from "~/src/hooks/auth/use-last-login-method"
import { useSocialSignIn } from "~/src/hooks/auth/use-social-sign-in"

import { Button } from "~/src/presentation/components/shadcn/button"

import { LastUsedBadge } from "~/src/presentation/components/custom/auth/last-used-badge"
import { ProviderIcon } from "~/src/presentation/components/custom/auth/provider-icon"

export const OAuthButtons = ({ search }: { readonly search?: Auth["authSearch"] }): JSX.Element => {
  const t = useTranslations("auth")
  const signInWithProvider = useSocialSignIn(search)

  const isLastUsed = useLastLoginMethod()

  return (
    <div className="flex flex-col gap-3">
      {AUTH.OAUTH.PROVIDERS.map(({ id, name }) => {
        const isPending = signInWithProvider.isPending && signInWithProvider.variables === id

        return (
          <Button
            className="h-11 w-full justify-start gap-2 bg-transparent px-4 text-body-sm text-foreground transition-[background-color,border-color,color,translate] dark:border-border dark:bg-transparent dark:hover:bg-muted"
            isPending={isPending}
            key={id}
            onPress={() => {
              signInWithProvider.mutate(id)
            }}
            variant="outline"
          >
            {isPending ? <Loader2 className="size-4 animate-spin" strokeWidth={1.5} /> : <ProviderIcon className="size-4" provider={id} />}
            {t("oauth.continueWith", { provider: name })}
            {isLastUsed(id) && <LastUsedBadge />}
          </Button>
        )
      })}
    </div>
  )
}
