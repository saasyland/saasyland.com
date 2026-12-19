import { type JSX, useId, useState } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"
import { Check } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"

import { listAccountsQuery } from "~/src/modules/account/use-cases/list-accounts"
import { TWO_FACTOR_INTENT } from "~/src/modules/two-factor/two-factor.constants"

import { SETTINGS_TAB } from "~/src/data/auth"

import { Alert, AlertDescription } from "~/src/presentation/components/shadcn/alert"
import { Button, LinkButton } from "~/src/presentation/components/shadcn/button"

import { STAFF_TWO_FACTOR_NEEDS } from "~/src/presentation/components/custom/auth/auth-pending"
import { TwoFactorDialog } from "~/src/presentation/components/custom/settings/two-factor-dialog"

import { ROUTES } from "~/src/routes"

const ACTION_CLASS = "h-auto min-h-11 w-full gap-2 px-5 py-2 text-body-sm font-semibold whitespace-normal text-balance"

export const StaffTwoFactorSetup = (): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor-setup")
  const needsId = useId()
  const [isDialogOpen, setIsDialogOpen] = useState(false)

  const hasPassword = useSuspenseQuery(listAccountsQuery).data.some(({ providerId }) => providerId === AUTH_PROVIDER.CREDENTIAL)

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby={needsId} className="rounded-lg border border-border bg-card p-5">
        <h2 className="text-body-sm font-medium text-foreground" id={needsId}>
          {t("needs.title")}
        </h2>
        <ul className="mt-3 flex flex-col gap-2.5">
          {STAFF_TWO_FACTOR_NEEDS.map((need) => (
            <li className="flex items-start gap-2.5 text-body-sm text-pretty text-muted-foreground" key={need}>
              <span aria-hidden className="flex h-lh shrink-0 items-center">
                <Check className="size-3.5 text-ring" strokeWidth={2.5} />
              </span>
              {t(`needs.${need}`)}
            </li>
          ))}
        </ul>
      </section>
      {!hasPassword && (
        <Alert role="note">
          <AlertDescription className="text-body-sm text-pretty text-foreground">{t("needsPassword")}</AlertDescription>
        </Alert>
      )}
      <div className="flex flex-col gap-3">
        {hasPassword && (
          <Button
            className={ACTION_CLASS}
            onPress={() => {
              setIsDialogOpen(true)
            }}
          >
            {t("start")}
          </Button>
        )}
        {!hasPassword && (
          <LinkButton className={ACTION_CLASS} search={{ tab: SETTINGS_TAB.SECURITY }} to={ROUTES.APP.SETTINGS.INDEX}>
            {t("setPassword")}
          </LinkButton>
        )}
        <LinkButton className={ACTION_CLASS} to={ROUTES.APP.INDEX} variant="outline">
          {t("workspace")}
        </LinkButton>
      </div>
      <TwoFactorDialog
        intent={TWO_FACTOR_INTENT.ENABLE}
        isOpen={isDialogOpen}
        onClose={() => {
          setIsDialogOpen(false)
        }}
      />
    </div>
  )
}
