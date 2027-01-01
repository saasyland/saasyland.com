import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { ShieldAlert } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { needsTwoFactor } from "~/src/modules/two-factor/two-factor.utils"

import { useHasPassword } from "~/src/hooks/auth/use-has-password"

import { Alert, AlertDescription } from "~/src/presentation/components/shadcn/alert"
import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { TwoFactorActions } from "~/src/presentation/components/custom/settings/two-factor-actions"

import { SETTINGS_ROW_CLASS } from "~/src/presentation/styles/classes/settings"

export const TwoFactorCard = (): JSX.Element => {
  const t = useTranslations("auth.security.twoFactor")

  const user = useSuspenseQuery(currentSessionQuery).data?.user
  const hasPassword = useHasPassword()

  const isEnabled = Boolean(user?.twoFactorEnabled)

  return (
    <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
      <FieldContent>
        <FieldTitle className="flex-wrap">
          <h3>{t("title")}</h3>
          <Badge variant={isEnabled ? "accent" : "neutral"}>{isEnabled ? t("on") : t("off")}</Badge>
        </FieldTitle>
        <FieldDescription>{t("description")}</FieldDescription>
        {user && needsTwoFactor(user) && (
          <Alert className="mt-2">
            <ShieldAlert aria-hidden />
            <AlertDescription>{t("staffRequired")}</AlertDescription>
          </Alert>
        )}
        {!hasPassword && <p className="mt-2 text-sm text-pretty text-muted-foreground">{t("needsPassword")}</p>}
      </FieldContent>
      <TwoFactorActions />
    </Field>
  )
}
