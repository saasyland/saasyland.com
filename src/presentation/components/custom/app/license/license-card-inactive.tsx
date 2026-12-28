import type { JSX } from "react"

import { useTranslations } from "use-intl/react"

import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import type { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { AnchorButton } from "~/src/presentation/components/shadcn/button"

import { SupportAddress } from "~/src/presentation/components/custom/app/support-address"

import { CONTACT_EMAIL } from "~/src/presentation/branding"

interface LicenseCardInactiveProps {
  readonly status: Exclude<License["select"]["status"], typeof LICENSE.STATUS.ACTIVE>
}

export const LicenseCardInactive = ({ status }: LicenseCardInactiveProps): JSX.Element => {
  const t = useTranslations("pages.license")

  return (
    <div className="flex flex-col items-start gap-4">
      <p className="text-sm text-destructive">{t(status)}</p>
      <div className="flex flex-wrap items-center gap-3">
        <AnchorButton href={`#${ELEMENT_IDS.LICENSE_OFFER}`} size="sm">
          {t("inactive.buyAgain")}
        </AnchorButton>
        <AnchorButton href={`mailto:${CONTACT_EMAIL}`} size="sm" variant="outline">
          {t("inactive.support")}
        </AnchorButton>
        <SupportAddress />
      </div>
    </div>
  )
}
