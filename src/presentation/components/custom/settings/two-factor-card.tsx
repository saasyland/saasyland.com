import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { ShieldAlert } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { hasPermission } from "~/src/integrations/better-auth/auth.access"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { useHasPassword } from "~/src/hooks/use-has-password"

import { Alert, AlertDescription } from "~/src/presentation/components/shadcn/alert"
import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-styles"
import { TwoFactorActions } from "~/src/presentation/components/custom/settings/two-factor-actions"

export const TwoFactorCard = (): JSX.Element => {
  const t = useTranslations("auth.security.twoFactor")

  const user = useSuspenseQuery(getCurrentSessionQuery).data?.user
  const hasPassword = useHasPassword()

  const isEnabled = user?.twoFactorEnabled === true
  const consoleNeedsTwoFactor = !isEnabled && hasPermission({ permission: { admin: ["access"] }, role: user?.role })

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
      <TwoFactorActions />
    </Field>
  )
}
