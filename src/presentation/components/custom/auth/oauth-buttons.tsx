import type { JSX } from "react"

import { Loader2 } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"

import { useLastLoginMethod } from "~/src/hooks/use-last-login-method"
import { useSocialSignIn } from "~/src/hooks/use-social-sign-in"

import { OAUTH_PROVIDERS } from "~/src/data/auth"

import { Button } from "~/src/presentation/components/shadcn/button"

import { LastUsedBadge } from "~/src/presentation/components/custom/auth/last-used-badge"
import { Github } from "~/src/presentation/components/custom/icons/github"
import { Google } from "~/src/presentation/components/custom/icons/google"

const ICONS = { [AUTH_PROVIDER.GITHUB]: Github, [AUTH_PROVIDER.GOOGLE]: Google } as const

export const OAuthButtons = ({ returnsToPage = false }: { readonly returnsToPage?: boolean }): JSX.Element => {
  const t = useTranslations("auth")
  const signInWithProvider = useSocialSignIn({ returnsToPage })

  const { isLastUsed } = useLastLoginMethod()

  return (
    <div className="flex flex-col gap-3">
      {OAUTH_PROVIDERS.map(({ id, name }) => {
        const Icon = ICONS[id]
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
            {isPending ? <Loader2 aria-hidden className="size-4 animate-spin" strokeWidth={1.5} /> : <Icon className="size-4" />}
            {t("oauth.continueWith", { provider: name })}
            {isLastUsed(id) && <LastUsedBadge />}
          </Button>
        )
      })}
    </div>
  )
}
