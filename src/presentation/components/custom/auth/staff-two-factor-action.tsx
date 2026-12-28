import { type JSX, useState } from "react"

import { useTranslations } from "use-intl/react"

import { SETTINGS } from "~/src/modules/_core/constants/settings"
import { TWO_FACTOR } from "~/src/modules/two-factor/two-factor.constants"

import { useHasPassword } from "~/src/hooks/auth/use-has-password"

import { Button } from "~/src/presentation/components/shadcn/button"
import { LinkButton } from "~/src/presentation/components/shadcn/button/link-button"

import { TwoFactorDialog } from "~/src/presentation/components/custom/settings/two-factor-dialog"

import { STAFF_TWO_FACTOR_ACTION_CLASS } from "~/src/presentation/styles/classes/auth"

import { ROUTES } from "~/src/routes"

export const StaffTwoFactorAction = (): JSX.Element => {
  const t = useTranslations("pages.auth.two-factor-setup")

  const [isDialogOpen, setIsDialogOpen] = useState(false)

  const hasPassword = useHasPassword()

  if (hasPassword) {
    return (
      <>
        <Button
          className={STAFF_TWO_FACTOR_ACTION_CLASS}
          onPress={() => {
            setIsDialogOpen(true)
          }}
        >
          {t("start")}
        </Button>
        <TwoFactorDialog
          intent={TWO_FACTOR.INTENT.ENABLE}
          isOpen={isDialogOpen}
          onClose={() => {
            setIsDialogOpen(false)
          }}
        />
      </>
    )
  }

  return (
    <LinkButton className={STAFF_TWO_FACTOR_ACTION_CLASS} search={{ tab: SETTINGS.TAB.SECURITY }} to={ROUTES.APP.SETTINGS.INDEX}>
      {t("setPassword")}
    </LinkButton>
  )
}
