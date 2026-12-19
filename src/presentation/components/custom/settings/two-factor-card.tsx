import { type JSX, useState } from "react"

import { useIsMutating, useSuspenseQuery } from "@tanstack/react-query"
import { ShieldAlert } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { lacksStaffTwoFactor } from "~/src/integrations/better-auth/auth.access"
import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { TWO_FACTOR_INTENT, TWO_FACTOR_MUTATION_KEYS, type TwoFactorIntent } from "~/src/modules/two-factor/two-factor.constants"

import { Alert, AlertDescription } from "~/src/presentation/components/shadcn/alert"
import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { SETTINGS_ACTIONS_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-section"
import { TwoFactorDialog } from "~/src/presentation/components/custom/settings/two-factor-dialog"

export const TwoFactorCard = (): JSX.Element => {
  const t = useTranslations("auth.security.twoFactor")

  const [intent, setIntent] = useState<TwoFactorIntent>(TWO_FACTOR_INTENT.ENABLE)
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  const user = useSuspenseQuery(getCurrentSessionQuery).data?.user
  const hasPassword = useSuspenseQuery(listAccountsQuery).data.some(({ providerId }) => providerId === AUTH_PROVIDER.CREDENTIAL)
  const isPending = useIsMutating({ mutationKey: TWO_FACTOR_MUTATION_KEYS.ALL }) > 0

  const openDialog = (nextIntent: TwoFactorIntent): void => {
    setIntent(nextIntent)
    setIsDialogOpen(true)
  }

  const isEnabled = user?.twoFactorEnabled === true
  const consoleNeedsTwoFactor = lacksStaffTwoFactor({ role: user?.role, twoFactorEnabled: user?.twoFactorEnabled })

  return (
    <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
      <FieldContent>
        <FieldTitle className="flex-wrap">
          <h3>{t("title")}</h3>
          <Badge variant={isEnabled ? "accent" : "neutral"}>{isEnabled ? t("on") : t("off")}</Badge>
        </FieldTitle>
        <FieldDescription>{t("description")}</FieldDescription>
        {consoleNeedsTwoFactor && (
          <Alert className="mt-2">
            <ShieldAlert aria-hidden />
            <AlertDescription>{t("staffRequired")}</AlertDescription>
          </Alert>
        )}
        {!hasPassword && <p className="mt-2 text-sm text-pretty text-muted-foreground">{t("needsPassword")}</p>}
      </FieldContent>
      {hasPassword && (
        <div className={SETTINGS_ACTIONS_CLASS}>
          {isEnabled && (
            <Button
              isDisabled={isPending}
              onPress={() => {
                openDialog(TWO_FACTOR_INTENT.REGENERATE)
              }}
              size="sm"
              variant="outline"
            >
              {t("regenerate")}
            </Button>
          )}
          {isEnabled && (
            <Button
              isDisabled={isPending}
              onPress={() => {
                openDialog(TWO_FACTOR_INTENT.DISABLE)
              }}
              size="sm"
              variant="outline"
            >
              {t("disable")}
            </Button>
          )}
          {!isEnabled && (
            <Button
              isDisabled={isPending}
              onPress={() => {
                openDialog(TWO_FACTOR_INTENT.ENABLE)
              }}
              size="sm"
            >
              {t("enable")}
            </Button>
          )}
        </div>
      )}
      <TwoFactorDialog
        intent={intent}
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false)
        }}
      />
    </Field>
  )
}
