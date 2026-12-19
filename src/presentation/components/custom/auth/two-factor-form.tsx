import { type JSX, useState } from "react"

import { useTranslations } from "use-intl/react"

import { Button } from "~/src/presentation/components/shadcn/button"

import { TwoFactorBackupCodeForm } from "~/src/presentation/components/custom/auth/two-factor-backup-code-form"
import { TwoFactorTotpForm } from "~/src/presentation/components/custom/auth/two-factor-totp-form"

export const TwoFactorForm = (): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor")
  const [usesBackupCode, setUsesBackupCode] = useState(false)

  return (
    <>
      {usesBackupCode && <TwoFactorBackupCodeForm />}
      {!usesBackupCode && <TwoFactorTotpForm />}
      <Button
        className="h-auto min-h-11 w-full gap-2 bg-transparent py-2 text-body-sm text-balance whitespace-normal text-foreground transition-[background-color,border-color,color,translate] dark:border-border dark:bg-transparent dark:hover:bg-muted"
        onPress={() => {
          setUsesBackupCode(!usesBackupCode)
        }}
        variant="outline"
      >
        {t(usesBackupCode ? "form.useAuthenticator" : "form.useBackupCode")}
      </Button>
    </>
  )
}
