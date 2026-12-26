import { type JSX, useState } from "react"

import { useTranslations } from "use-intl/react"

import { TWO_FACTOR_INTENT } from "~/src/modules/two-factor/two-factor.constants"

import { useHasPassword } from "~/src/hooks/use-has-password"

import { SETTINGS_TAB } from "~/src/data/auth"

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
          intent={TWO_FACTOR_INTENT.ENABLE}
          isOpen={isDialogOpen}
          onClose={() => {
            setIsDialogOpen(false)
          }}
        />
      </>
    )
  }

  return (
    <LinkButton className={STAFF_TWO_FACTOR_ACTION_CLASS} search={{ tab: SETTINGS_TAB.SECURITY }} to={ROUTES.APP.SETTINGS.INDEX}>
      {t("setPassword")}
    </LinkButton>
  )
}
