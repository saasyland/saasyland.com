import { type JSX, useId } from "react"

import { Check } from "lucide-react"
import { useTranslations } from "use-intl/react"

import { useHasPassword } from "~/src/hooks/use-has-password"

import { Alert, AlertDescription } from "~/src/presentation/components/shadcn/alert"
import { LinkButton } from "~/src/presentation/components/shadcn/button"

import { STAFF_TWO_FACTOR_ACTION_CLASS } from "~/src/presentation/components/custom/auth/auth-styles"
import { StaffTwoFactorAction } from "~/src/presentation/components/custom/auth/staff-two-factor-action"
import { STAFF_TWO_FACTOR_NEEDS } from "~/src/presentation/components/custom/auth/two-factor-setup-pending"

import { ROUTES } from "~/src/routes"

export const StaffTwoFactorSetup = (): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor-setup")
  const needsId = useId()
  const hasPassword = useHasPassword()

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
        <StaffTwoFactorAction />
        <LinkButton className={STAFF_TWO_FACTOR_ACTION_CLASS} to={ROUTES.APP.INDEX} variant="outline">
          {t("workspace")}
        </LinkButton>
      </div>
    </div>
  )
}
