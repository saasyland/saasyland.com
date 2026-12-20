import { type JSX, useState } from "react"

import { useTranslations } from "use-intl/react"

import { Button } from "~/src/presentation/components/shadcn/button"

import { ChangeEmailForm } from "~/src/presentation/components/custom/auth/change-email-form"

export const EmailChange = (): JSX.Element => {
  const t = useTranslations("auth.security.email")

  const [isChanging, setIsChanging] = useState(false)

  if (isChanging) {
    return (
      <ChangeEmailForm
        onDone={() => {
          setIsChanging(false)
        }}
      />
    )
  }

  return (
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
  )
}
