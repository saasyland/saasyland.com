import { type JSX, useState } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { Badge } from "~/src/presentation/components/shadcn/badge"
import { Button } from "~/src/presentation/components/shadcn/button"
import { Field, FieldContent, FieldDescription, FieldTitle } from "~/src/presentation/components/shadcn/field"

import { ChangeEmailForm } from "~/src/presentation/components/custom/auth/change-email-form"
import { SETTINGS_CONTROL_CLASS, SETTINGS_ROW_CLASS } from "~/src/presentation/components/custom/settings/settings-section"

export const EmailCard = (): JSX.Element => {
  const t = useTranslations("auth.security.email")

  const [isChanging, setIsChanging] = useState(false)

  const user = useSuspenseQuery(getCurrentSessionQuery).data?.user
  const isVerified = user?.emailVerified === true

  return (
    <Field className={SETTINGS_ROW_CLASS} orientation="responsive">
      <FieldContent>
        <FieldTitle className="flex-wrap">
          <h3>{t("title")}</h3>
          <Badge variant={isVerified ? "accent" : "warning"}>{isVerified ? t("verified") : t("unverified")}</Badge>
        </FieldTitle>
        <FieldDescription>{t("description")}</FieldDescription>
      </FieldContent>
      <div className={SETTINGS_CONTROL_CLASS}>
        <p className="text-sm font-medium break-all text-foreground">{user?.email}</p>
        {isChanging && (
          <ChangeEmailForm
            onDone={() => {
              setIsChanging(false)
            }}
          />
        )}
        {!isChanging && (
          <Button
            className="self-end"
            onPress={() => {
              setIsChanging(true)
            }}
            size="sm"
            variant="outline"
          >
            {t("change")}
          </Button>
        )}
      </div>
    </Field>
  )
}
