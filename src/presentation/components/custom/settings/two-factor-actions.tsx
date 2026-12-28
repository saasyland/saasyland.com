import { type JSX, useState } from "react"

import { useIsMutating, useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"
import type { TwoFactor } from "~/src/modules/two-factor/two-factor.types"

import { useHasPassword } from "~/src/hooks/auth/use-has-password"

import { Button } from "~/src/presentation/components/shadcn/button"

import { TwoFactorDialog } from "~/src/presentation/components/custom/settings/two-factor-dialog"

import { SETTINGS_ACTIONS_CLASS } from "~/src/presentation/styles/classes/settings"

export const TwoFactorActions = (): JSX.Element | undefined => {
  const t = useTranslations("auth.security.twoFactor")

  const [intent, setIntent] = useState<TwoFactor["intent"]>(TWO_FACTOR.INTENT.ENABLE)
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  const isEnabled = useSuspenseQuery(getCurrentSessionQuery).data?.user.twoFactorEnabled === true
  const isPending = useIsMutating({ mutationKey: TWO_FACTOR.MUTATION_KEYS.ALL }) > 0
  const hasPassword = useHasPassword()

  if (hasPassword) {
    const offered = isEnabled ? [TWO_FACTOR.INTENT.REGENERATE, TWO_FACTOR.INTENT.DISABLE] : [TWO_FACTOR.INTENT.ENABLE]

    return (
      <>
        <div className={SETTINGS_ACTIONS_CLASS}>
          {offered.map((action) => (
            <Button
              isDisabled={isPending}
              key={action}
              onPress={() => {
                setIntent(action)
                setIsDialogOpen(true)
              }}
              size="sm"
              variant={isEnabled ? "outline" : "default"}
            >
              {t(action)}
            </Button>
          ))}
        </div>
        <TwoFactorDialog
          intent={intent}
          isOpen={isDialogOpen}
          onClose={() => {
            setIsDialogOpen(false)
          }}
        />
      </>
    )
  }
}
