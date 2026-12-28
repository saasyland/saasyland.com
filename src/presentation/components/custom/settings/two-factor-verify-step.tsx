import { type JSX, useId } from "react"

import { useForm } from "@tanstack/react-form"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { useTranslations } from "use-intl/react"

import { validateOnBlur } from "~/src/integrations/tanstack-form/form.fields"
import { submitForm } from "~/src/integrations/tanstack-form/form.submit"

import { SESSION } from "~/src/modules/session/session.constants"
import type { TwoFactor } from "~/src/modules/two-factor/two-factor.types"
import { extractTotpSecret, totpKeyBlocks } from "~/src/modules/two-factor/two-factor.utils"
import { twoFactorZodSchemas } from "~/src/modules/two-factor/two-factor.zod"
import { verifyTotpMutation } from "~/src/modules/two-factor/use-cases/verify-totp"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { Button } from "~/src/presentation/components/shadcn/button"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { CopyButton } from "~/src/presentation/components/custom/copy-button/copy-button"
import { TwoFactorCodeField } from "~/src/presentation/components/custom/settings/two-factor-code-field"
import { TwoFactorQrCode } from "~/src/presentation/components/custom/settings/two-factor-qr-code"
import { TwoFactorStepNumber } from "~/src/presentation/components/custom/settings/two-factor-step-number"

const SCAN_STEP = 1

const CODE_STEP = 2

interface TwoFactorVerifyStepProps extends Pick<TwoFactor["setup"], "totpURI"> {
  readonly onVerified: () => void
}

export const TwoFactorVerifyStep = ({ onVerified, totpURI }: TwoFactorVerifyStepProps): JSX.Element => {
  const t = useTranslations("auth.security.twoFactor")
  const keyId = useId()

  const queryClient = useQueryClient()
  const errorMessage = useErrorMessage()

  const verifyTotp = useMutation({
    ...verifyTotpMutation,

    onSuccess: () => queryClient.invalidateQueries({ queryKey: SESSION.QUERY_KEYS.ALL }),
  })

  const form = useForm({
    defaultValues: { code: "" },
    listeners: { onBlur: validateOnBlur },

    onSubmit: ({ value }) => {
      verifyTotp.mutate(value, {
        onSuccess: onVerified,
      })
    },

    validators: { onChange: twoFactorZodSchemas.verifyTotp },
  })

  const setupKey = extractTotpSecret(totpURI)

  return (
    <form
      method="post"
      noValidate
      onSubmit={(event) => {
        void submitForm({ event, form })
      }}
    >
      <ol className="flex flex-col gap-6">
        <li className="flex gap-3">
          <TwoFactorStepNumber>{SCAN_STEP}</TwoFactorStepNumber>
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <p className="text-sm text-pretty text-foreground">{t("scan")}</p>
            <TwoFactorQrCode aria-label={t("qrCode")} value={totpURI} />
            <div className="flex flex-col gap-1.5">
              <p className="text-sm text-muted-foreground" id={keyId}>
                {t("manualKey")}
              </p>
              <div className="flex items-start gap-2 rounded-md border border-border bg-muted/40 py-1.5 pr-1.5 pl-3">
                <code
                  aria-labelledby={keyId}
                  className="min-w-0 flex-1 py-1 font-mono text-sm leading-relaxed tracking-wide text-foreground"
                >
                  {totpKeyBlocks(setupKey)}
                </code>
                <CopyButton copiedLabel={t("keyCopied")} copyLabel={t("copyKey")} value={setupKey} />
              </div>
            </div>
          </div>
        </li>
        <li className="flex gap-3">
          <TwoFactorStepNumber>{CODE_STEP}</TwoFactorStepNumber>
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <form.Field name="code">{(field) => <TwoFactorCodeField autoFocus field={field} />}</form.Field>
            {verifyTotp.error && <AuthError message={errorMessage(verifyTotp.error)} />}
            <Button className="h-10 w-full" isPending={verifyTotp.isPending} type="submit">
              {t("verify")}
            </Button>
          </div>
        </li>
      </ol>
    </form>
  )
}
