import { type JSX, useState } from "react"

import { toast } from "sonner"
import { useTranslations } from "use-intl/react"

import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"
import type { TwoFactor } from "~/src/modules/two-factor/two-factor.types"

import { useAuthRedirect } from "~/src/hooks/auth/use-auth-redirect"
import { usePermission } from "~/src/hooks/auth/use-permission"

import { Dialog, DialogDescription, DialogHeader, DialogTitle } from "~/src/presentation/components/shadcn/dialog"

import { BackupCodes } from "~/src/presentation/components/custom/settings/backup-codes"
import { TwoFactorPasswordStep } from "~/src/presentation/components/custom/settings/two-factor-password-step"
import { TwoFactorVerifyStep } from "~/src/presentation/components/custom/settings/two-factor-verify-step"

import { APP_NAME } from "~/src/presentation/branding"

const TWO_FACTOR_STEP = {
  CODES: "codes",
  PASSWORD: "password",
  VERIFY: "verify",
} as const

interface TwoFactorDialogProps {
  readonly intent: TwoFactor["intent"]
  readonly isOpen: boolean
  readonly onClose: () => void
}

export const TwoFactorDialog = ({ intent, isOpen, onClose }: TwoFactorDialogProps): JSX.Element => {
  const t = useTranslations("auth.security.twoFactor")

  const [dialog, setDialog] = useState<
    | { readonly step: typeof TWO_FACTOR_STEP.PASSWORD }
    | (TwoFactor["setup"] & { readonly step: typeof TWO_FACTOR_STEP.VERIFY })
    | (Pick<TwoFactor["setup"], "backupCodes"> & { readonly step: typeof TWO_FACTOR_STEP.CODES })
  >({ step: TWO_FACTOR_STEP.PASSWORD })

  const { finishSignIn } = useAuthRedirect()
  const can = usePermission()
  const opensConsole = intent === TWO_FACTOR.INTENT.ENABLE && can({ admin: ["access"] })

  const close = (): void => {
    setDialog({ step: TWO_FACTOR_STEP.PASSWORD })
    onClose()
  }

  const finish = (): void => {
    close()
    if (opensConsole) {
      toast.success(t("consoleOpen"))
      void finishSignIn()
    }
  }

  const isPasswordStep = dialog.step === TWO_FACTOR_STEP.PASSWORD

  return (
    <Dialog className="sm:max-w-md" isDismissable={dialog.step !== TWO_FACTOR_STEP.CODES} isOpen={isOpen} onOpenChange={close}>
      <DialogHeader>
        <DialogTitle>{dialog.step === TWO_FACTOR_STEP.CODES ? t("backupCodesTitle") : t(`titles.${intent}`)}</DialogTitle>
        <DialogDescription>
          {isPasswordStep && t(`descriptions.${intent}`, { appName: APP_NAME })}
          {dialog.step === TWO_FACTOR_STEP.VERIFY && t("descriptions.verify", { appName: APP_NAME })}
          {dialog.step === TWO_FACTOR_STEP.CODES && t("backupCodesDescription")}
        </DialogDescription>
      </DialogHeader>

      {isPasswordStep && isOpen && (
        <TwoFactorPasswordStep
          intent={intent}
          onBackupCodes={({ backupCodes }) => {
            setDialog({ backupCodes, step: TWO_FACTOR_STEP.CODES })
          }}
          onDisabled={close}
          onEnabled={(setup) => {
            setDialog({ ...setup, step: TWO_FACTOR_STEP.VERIFY })
          }}
        />
      )}
      {dialog.step === TWO_FACTOR_STEP.VERIFY && (
        <TwoFactorVerifyStep
          onVerified={() => {
            if (!opensConsole) {
              toast.success(t("enabled"))
            }

            setDialog({ backupCodes: dialog.backupCodes, step: TWO_FACTOR_STEP.CODES })
          }}
          totpURI={dialog.totpURI}
        />
      )}
      {dialog.step === TWO_FACTOR_STEP.CODES && <BackupCodes backupCodes={dialog.backupCodes} onDone={finish} />}
    </Dialog>
  )
}
